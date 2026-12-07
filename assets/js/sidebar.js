import { supabase, configured } from "./supabase.js";
import { applyWorkspaceTheme } from "./theme.js";
import { normalizeDriveUrl, bindDriveImageFallbacks } from "./drive-url.js";
import { slugifyStoreName, syncWorkspaceSlug } from "./slug.js";

const mount = document.querySelector("#app-sidebar");

let currentWorkspace = null;
let currentUser = null;
let workspaceSettings = null;
let cachedCategories = [];
let cachedWorkspaces = [];
let escapeListenerBound = false;

const escapeHTML = (value = "") => {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
};

function initials(value = "") {
  return (
    String(value)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "IL"
  );
}

function getCurrentPage() {
  const page = location.pathname.split("/").pop();

  if (page === "categories.html") return "categories";
  if (page === "products.html") return "products";
  if (page === "about.html") return "about";
  if (page === "settings.html") return "settings";

  return "home";
}

// Membuat link navigasi dengan ikon Lucide
function navLink(href, icon, label, active, key) {
  return `
    <a
      class="new-sidebar-link ${active === key ? "is-active" : ""}"
      href="${href}"
      title="${escapeHTML(label)}"
      ${active === key ? 'aria-current="page"' : ""}
    >
      <span class="new-sidebar-icon">
        <i data-lucide="${icon}"></i>
      </span>
      <span>${escapeHTML(label)}</span>
    </a>
  `;
}

// Render semua ikon Lucide setelah HTML dibuat
function renderLucideIcons() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  } else {
    console.warn("Lucide belum dimuat. Periksa script Lucide pada file HTML.");
  }
}

function renderSidebar(categories = [], workspaces = []) {
  if (!mount) return;

  const page = getCurrentPage();
  const searchParams = new URLSearchParams(location.search);
  const hasSelectedCategory = searchParams.has("category");
  const selectedCategoryId = searchParams.get("category");
  const activePage = hasSelectedCategory ? "category" : page;

  const brandName =
    workspaceSettings?.brand_name?.trim() ||
    currentWorkspace?.name ||
    "Toko Digital";

  const brandDescription =
    workspaceSettings?.brand_description?.trim() || "Digital Product Library";

  const rawLogoUrl =
    workspaceSettings?.logo_url ||
    workspaceSettings?.profile_image_url ||
    currentWorkspace?.logo_url ||
    "";
  const logoUrl = normalizeDriveUrl(rawLogoUrl);

  const userName =
    currentUser?.user_metadata?.full_name ||
    currentUser?.email?.split("@")[0] ||
    "Pengguna";

  const userEmail = currentUser?.email || "";

  const brandLogo = logoUrl
    ? `
      <img
        data-drive-src="${escapeHTML(rawLogoUrl)}"
        alt="${escapeHTML(brandName)}"
        referrerpolicy="no-referrer"
      >
      <span
        class="new-sidebar-logo-fallback"
        style="display:none"
      >
        ${escapeHTML(initials(brandName))}
      </span>
    `
    : `
      <span class="new-sidebar-logo-fallback">
        ${escapeHTML(initials(brandName))}
      </span>
    `;

  const workspaceOptions = workspaces
    .map(
      (workspace) => `
        <option
          value="${escapeHTML(workspace.id)}"
          ${workspace.id === currentWorkspace?.id ? "selected" : ""}
        >
          ${escapeHTML(workspace.name)}
        </option>
      `,
    )
    .join("");

  mount.innerHTML = `
    <aside class="new-sidebar" id="main-sidebar">

      <!-- BRAND HEADER -->
      <div class="new-sidebar-header">

        <a href="index.html" class="new-sidebar-brand" title="${escapeHTML(brandName)}">

          <div class="new-sidebar-logo${logoUrl ? " has-logo" : ""}">
            ${brandLogo}
          </div>

          <div class="new-sidebar-brand-copy">
            <strong>${escapeHTML(brandName)}</strong>
            <small>${escapeHTML(brandDescription)}</small>
          </div>

        </a>

        <button
          class="new-sidebar-close"
          id="sidebar-close"
          type="button"
          aria-label="Tutup menu"
          title="Tutup menu"
        >
          <i data-lucide="x"></i>
        </button>

      </div>

      <!-- NAVIGATION -->
      <nav
        class="new-sidebar-navigation"
        aria-label="Navigasi utama"
      >

        <!-- MENU UTAMA -->
        <div class="new-sidebar-group">

          <p class="new-sidebar-label">MENU UTAMA</p>

          ${navLink("index.html", "house", "Home", page, "home")}

          ${navLink(
            "categories.html",
            "layout-grid",
            "Kategori Produk",
            page,
            "categories",
          )}

          ${navLink(
            "products.html",
            "package",
            "Semua Produk",
            activePage,
            "products",
          )}

          ${navLink(
            currentWorkspace?.slug
              ? `/store/${encodeURIComponent(currentWorkspace.slug)}`
              : "/store.html",
            "store",
            "Store",
            page,
            "store",
          )}

        </div>

        <!-- KATEGORI TOKO -->
        <div class="new-sidebar-group">

          <div class="new-sidebar-group-heading">

            <p class="new-sidebar-label">KATEGORI TOKO</p>

            <a
              href="categories.html"
              class="new-sidebar-add"
              title="Tambah kategori"
              aria-label="Tambah kategori"
            >
              <i data-lucide="plus"></i>
            </a>

          </div>

          <div class="new-sidebar-category-list">

            ${
              categories.length
                ? categories
                    .map(
                      (category) => `
                        <a
                          class="new-sidebar-category ${selectedCategoryId === String(category.id) ? "is-active" : ""}"
                          href="products.html?category=${encodeURIComponent(category.id)}"
                          title="${escapeHTML(category.name)}"
                          ${selectedCategoryId === String(category.id) ? 'aria-current="page"' : ""}
                        >

                          <span class="new-sidebar-category-icon">
                            <i data-lucide="folder"></i>
                          </span>

                          <span>
                            ${escapeHTML(category.name)}
                          </span>

                        </a>
                      `,
                    )
                    .join("")
                : `
                    <p class="new-sidebar-empty">
                      Belum ada kategori
                    </p>
                  `
            }

          </div>

        </div>

        <!-- PENGATURAN TOKO -->
        <div class="new-sidebar-group">

          <p class="new-sidebar-label">PENGATURAN TOKO</p>

          ${navLink("about.html", "heart", "Tentang Kami", page, "about")}

          ${navLink(
            "settings.html",
            "settings",
            "Settings & Tampilan",
            page,
            "settings",
          )}

        </div>

      </nav>

      <!-- PROFILE & LOGOUT -->
      <div class="new-sidebar-bottom">

        <div class="new-sidebar-user" title="${escapeHTML(`${userName} · ${userEmail}`)}">

          <div class="new-sidebar-avatar">
            ${escapeHTML(initials(userName))}
          </div>

          <div class="new-sidebar-user-info">

            <strong>
              ${escapeHTML(userName)}
            </strong>

            <small title="${escapeHTML(userEmail)}">
              ${escapeHTML(userEmail)}
            </small>

          </div>

        </div>

        <button
          type="button"
          class="new-sidebar-logout"
          id="sidebar-logout"
          aria-label="Keluar dari akun"
          title="Keluar"
        >
          <i data-lucide="log-out"></i>
        </button>

      </div>

    </aside>

    <!-- MOBILE OVERLAY -->
    <div
      class="new-sidebar-overlay"
      id="sidebar-overlay"
    ></div>

    <!-- MOBILE MENU BUTTON -->
    <button
      class="new-sidebar-mobile-toggle"
      id="sidebar-mobile-toggle"
      type="button"
      aria-label="Buka menu"
      aria-expanded="false"
      aria-controls="main-sidebar"
    >
      <i data-lucide="menu"></i>
    </button>
  `;

  bindSidebarEvents();

  bindDriveImageFallbacks(mount, (img) => {
    img.style.display = "none";
    img.closest(".new-sidebar-logo")?.classList.remove("has-logo");
    if (img.nextElementSibling) {
      img.nextElementSibling.style.display = "flex";
    }
  });

  // Render ikon Lucide
  renderLucideIcons();
}

function renderWorkspaceFooter() {
  const footerBrand = document.querySelector("#footer-brand-text");
  if (!footerBrand) return;

  let localFooter = "";
  try {
    if (currentWorkspace?.id) {
      localFooter =
        localStorage.getItem(
          `ikanuraisma_footer_text_${currentWorkspace.id}`,
        ) || "";
    }
  } catch {
    localFooter = "";
  }

  const customFooter =
    workspaceSettings?.footer_text?.trim() || localFooter.trim();
  const brandName =
    workspaceSettings?.brand_name?.trim() ||
    currentWorkspace?.name ||
    "Ikanuraisma Library";

  footerBrand.textContent =
    customFooter || `${brandName} · Digital Product Workspace`;

  const year = document.querySelector("#current-year");
  if (year) year.textContent = new Date().getFullYear();
}

// Event sidebar
function bindSidebarEvents() {
  const logoutButton = document.querySelector("#sidebar-logout");

  // LOGOUT
  logoutButton?.addEventListener("click", async () => {
    if (logoutButton.disabled) return;

    logoutButton.disabled = true;
    logoutButton.innerHTML = `
      <i data-lucide="loader-circle"></i>
    `;

    renderLucideIcons();

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      localStorage.removeItem("ikanuraisma_active_workspace");

      location.href = "../index.html";
    } catch (error) {
      console.error("Gagal logout:", error);

      alert(error.message || "Tidak dapat keluar dari akun.");

      logoutButton.disabled = false;
      logoutButton.innerHTML = `
        <i data-lucide="log-out"></i>
      `;

      renderLucideIcons();
    }
  });

  // WORKSPACE SELECT
  document
    .querySelector("#sidebar-workspace-select")
    ?.addEventListener("change", (event) => {
      localStorage.setItem("ikanuraisma_active_workspace", event.target.value);

      location.reload();
    });

  const sidebar = document.querySelector("#main-sidebar");
  const overlay = document.querySelector("#sidebar-overlay");
  const mobileToggle = document.querySelector("#sidebar-mobile-toggle");

  // BUKA SIDEBAR MOBILE
  mobileToggle?.addEventListener("click", () => {
    sidebar?.classList.add("is-open");
    overlay?.classList.add("is-visible");

    mobileToggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("sidebar-open");
  });

  // TUTUP SIDEBAR
  document
    .querySelector("#sidebar-close")
    ?.addEventListener("click", closeSidebar);

  overlay?.addEventListener("click", closeSidebar);

  // Tutup sidebar saat link navigasi dipilih di mobile
  sidebar
    ?.querySelectorAll(".new-sidebar-link, .new-sidebar-category")
    .forEach((link) => {
      link.addEventListener("click", closeSidebar);
    });

  // Tutup dengan tombol Escape (pasang sekali)
  if (!escapeListenerBound) {
    escapeListenerBound = true;
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        document.querySelector("#main-sidebar")?.classList.remove("is-open");
        document
          .querySelector("#sidebar-overlay")
          ?.classList.remove("is-visible");
        document
          .querySelector("#sidebar-mobile-toggle")
          ?.setAttribute("aria-expanded", "false");
        document.body.classList.remove("sidebar-open");
      }
    });
  }

  function closeSidebar() {
    sidebar?.classList.remove("is-open");
    overlay?.classList.remove("is-visible");

    mobileToggle?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("sidebar-open");
  }
}

// Inisialisasi sidebar dan Supabase
async function initSidebar() {
  if (!mount) {
    console.error("Elemen #app-sidebar tidak ditemukan.");
    return;
  }

  if (!configured || !supabase) {
    mount.innerHTML = `
      <p class="sidebar-error">
        Konfigurasi Supabase belum tersedia.
      </p>
    `;
    return;
  }

  try {
    // PERIKSA SESSION
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
      location.href = "../index.html";
      return;
    }

    currentUser = session.user;

    // AMBIL WORKSPACE
    const { data: workspaces, error: workspaceError } = await supabase
      .from("workspaces")
      .select("id, owner_id, name, slug, logo_url")
      .order("created_at", { ascending: false });

    if (workspaceError) {
      throw workspaceError;
    }

    if (!workspaces?.length) {
      mount.innerHTML = `
        <div class="sidebar-error">
          Belum ada workspace.
        </div>
      `;
      return;
    }

    // PILIH WORKSPACE AKTIF
    const savedWorkspace = localStorage.getItem("ikanuraisma_active_workspace");

    currentWorkspace =
      workspaces.find((item) => item.id === savedWorkspace) || workspaces[0];

    localStorage.setItem("ikanuraisma_active_workspace", currentWorkspace.id);

    // AMBIL PENGATURAN BRAND
    const { data: settings, error: settingsError } = await supabase
      .from("workspace_settings")
      .select("*")
      .eq("workspace_id", currentWorkspace.id)
      .maybeSingle();

    if (settingsError) {
      console.warn("Pengaturan workspace:", settingsError.message);
    }

    workspaceSettings = settings || {};

    // Sinkronkan slug agar hanya mengikuti nama toko tanpa akhiran acak
    const desiredStoreName =
      workspaceSettings?.brand_name?.trim() || currentWorkspace?.name || "";
    const desiredSlug = slugifyStoreName(desiredStoreName);
    if (
      desiredSlug &&
      currentWorkspace.slug !== desiredSlug &&
      currentUser?.id === currentWorkspace.owner_id
    ) {
      const syncedSlug = await syncWorkspaceSlug(
        supabase,
        currentWorkspace.id,
        desiredStoreName,
      );
      if (syncedSlug) {
        currentWorkspace.slug = syncedSlug;
      }
    }

    // TERAPKAN TEMA GLOBAL PADA SEMUA HALAMAN
    applyWorkspaceTheme(workspaceSettings);
    renderWorkspaceFooter();

    // AMBIL KATEGORI AKTIF
    const { data: categories, error: categoryError } = await supabase
      .from("categories")
      .select("id, name")
      .eq("workspace_id", currentWorkspace.id)
      .eq("is_active", true)
      .order("name");

    if (categoryError) {
      console.error("Gagal memuat kategori sidebar:", categoryError.message);
    }

    cachedCategories = categories || [];
    cachedWorkspaces = workspaces;

    // TAMPILKAN SIDEBAR
    renderSidebar(cachedCategories, cachedWorkspaces);
  } catch (error) {
    console.error("Gagal menginisialisasi sidebar:", error);

    mount.innerHTML = `
      <div class="sidebar-error">
        Gagal memuat sidebar:
        ${escapeHTML(error.message || "Terjadi kesalahan.")}
      </div>
    `;
  }
}

window.addEventListener("workspace-settings-updated", (event) => {
  const detail = event?.detail || {};
  if (
    detail.reload ||
    (detail.workspaceId && detail.workspaceId !== currentWorkspace?.id)
  ) {
    initSidebar();
    return;
  }

  if (detail.settings) {
    workspaceSettings = { ...(workspaceSettings || {}), ...detail.settings };
  }
  if (detail.slug && currentWorkspace) {
    currentWorkspace = { ...currentWorkspace, slug: detail.slug };
  }
  if (detail.settings?.logo_url !== undefined && currentWorkspace) {
    currentWorkspace = {
      ...currentWorkspace,
      logo_url: detail.settings.logo_url || "",
    };
  }

  applyWorkspaceTheme(workspaceSettings);
  renderWorkspaceFooter();
  renderSidebar(cachedCategories, cachedWorkspaces);
});

// Jalankan sidebar
initSidebar();
