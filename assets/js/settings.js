import { supabase, configured } from "./supabase.js";
import { applyWorkspaceTheme } from "./theme.js";
import {
  normalizeDriveUrl,
  isDriveFolderUrl,
  attachDriveImageFallback,
} from "./drive-url.js";
import { syncWorkspaceSlug } from "./slug.js";

const $ = (selector) => document.querySelector(selector);

const themes = [
  {
    group: "Modern & Professional",
    items: [
      ["Ocean Blue", "#2563EB", "#EFF6FF", "#1D4ED8"],
      ["Royal Blue", "#4338CA", "#EEF2FF", "#3730A3"],
      ["Teal", "#0D9488", "#F0FDFA", "#0F766E"],
      ["Emerald", "#059669", "#ECFDF5", "#047857"],
      ["Navy", "#1E3A8A", "#EFF6FF", "#1E40AF"],
      ["Slate", "#475569", "#F1F5F9", "#334155"],
      ["Indigo", "#6366F1", "#EEF2FF", "#4F46E5"],
      ["Cyan", "#0891B2", "#ECFEFF", "#0E7490"],
      ["Graphite", "#52525B", "#F4F4F5", "#3F3F46"],
    ],
  },
  {
    group: "Elegant & Luxury",
    items: [
      ["Rose Gold", "#C08483", "#FFF1F2", "#9F5D61"],
      ["Champagne", "#C6A66B", "#FFFBEB", "#98783D"],
      ["Burgundy", "#881337", "#FFF1F2", "#9F1239"],
      ["Mauve", "#A78B9A", "#FAF5F7", "#805A70"],
      ["Forest", "#166534", "#F0FDF4", "#14532D"],
      ["Olive", "#78864B", "#F7FEE7", "#596B31"],
    ],
  },
  {
    group: "Bold & Creative",
    items: [
      ["Magenta", "#DB2777", "#FDF2F8", "#BE185D"],
      ["Coral", "#F97360", "#FFF1EC", "#E45745"],
      ["Sunset", "#EA580C", "#FFF7ED", "#C2410C"],
      ["Violet", "#7C3AED", "#F5F3FF", "#6D28D9"],
      ["Electric Blue", "#2563EB", "#EFF6FF", "#1D4ED8"],
      ["Tropical", "#0D9488", "#ECFDF5", "#0F766E"],
    ],
  },
];

const defaults = {
  brand_name: "",
  brand_description: "",
  footer_text: "",
  logo_url: "",
  profile_image_url: "",
  banner_url: "",
  banner_title: "",
  banner_description: "",

  theme_name: "Ocean Blue",
  primary_color: "#2563EB",
  secondary_color: "#EFF6FF",
  accent_color: "#1D4ED8",
  background_color: "#F8FAFF",

  appearance: "light",
  font_family: "Inter",
  layout_density: "comfortable",
  sidebar_style: "expanded",
  card_style: "rounded",
  button_style: "solid",
  banner_style: "gradient",
};

let workspaceId = null;
let selectedTheme = themes[0].items[0];
let isSaving = false;
let footerColumnAvailable = null;
let loadedFooterText = "";

function getLocalFooterKey(wid) {
  return wid ? `ikanuraisma_footer_text_${wid}` : "";
}

function readLocalFooterText(wid) {
  const key = getLocalFooterKey(wid);
  if (!key) return "";
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeLocalFooterText(wid, text) {
  const key = getLocalFooterKey(wid);
  if (!key) return;
  try {
    if (text) {
      localStorage.setItem(key, text);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

const allThemes = themes.flatMap((group) => group.items);

function setMessage(selector, message, isError = false) {
  const element = $(selector);
  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", isError);
}

function extractMissingSettingsColumn(error) {
  const match = (error?.message || "").match(
    /could not find the ['"]?([a-z0-9_]+)['"]? column of ['"]?workspace_settings['"]? in the schema cache/i,
  );
  return match?.[1] || "";
}

function notifySidebarUpdated(detail) {
  window.dispatchEvent(
    new CustomEvent("workspace-settings-updated", { detail }),
  );
}

function applyVisualSettings(settings) {
  applyWorkspaceTheme(settings);
  updateThemePreview(settings);
}

function updateThemePreview(settings = null) {
  const preview = $("#theme-preview");
  if (!preview) return;

  const primary =
    settings?.primary_color ||
    $("#custom-primary")?.value ||
    defaults.primary_color;

  const accent =
    settings?.accent_color ||
    $("#custom-accent")?.value ||
    defaults.accent_color;

  const background =
    settings?.background_color ||
    $("#custom-background")?.value ||
    defaults.background_color;

  preview.style.setProperty("--preview-primary", primary);
  preview.style.setProperty("--preview-accent", accent);
  preview.style.setProperty("--preview-bg", background);
}

function renderThemes() {
  const host = $("#theme-groups");
  if (!host) return;

  host.innerHTML = "";

  themes.forEach((group) => {
    const section = document.createElement("div");
    section.className = "theme-group";

    const heading = document.createElement("h3");
    heading.textContent = group.group;

    const grid = document.createElement("div");
    grid.className = "theme-grid";

    group.items.forEach((theme) => {
      const [name, primary, background, accent] = theme;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "theme-option";
      button.dataset.name = name;

      button.innerHTML = `
        <span
          class="theme-swatch"
          style="
            --swatch-primary:${primary};
            --swatch-bg:${background};
            --swatch-accent:${accent};
          "
        >
          <i></i>
          <i></i>
          <i></i>
        </span>
        <span class="theme-name"></span>
        <span class="theme-check"><i data-lucide="check" aria-hidden="true"></i></span>
      `;

      button.querySelector(".theme-name").textContent = name;

      button.addEventListener("click", () => {
        applyTheme(theme, true);
      });

      grid.append(button);
    });

    section.append(heading, grid);
    host.append(section);
  });

  window.lucide?.createIcons();
}

function applyTheme(theme, showMessage = false) {
  selectedTheme = theme;

  const [name, primary, secondary, accent] = theme;

  $("#custom-primary").value = primary;
  $("#custom-accent").value = accent;

  // Warna latar custom tetap memakai nilai tersendiri.
  // Saat memilih preset, warna awalnya mengikuti warna preset.
  $("#custom-background").value = secondary;

  const settings = {
    primary_color: primary,
    secondary_color: secondary,
    accent_color: accent,
    background_color: secondary,
    font_family: $("#font-family")?.value || defaults.font_family,
    layout_density: $("#layout-density")?.value || defaults.layout_density,
    sidebar_style: $("#sidebar-style")?.value || defaults.sidebar_style,
    card_style: $("#card-style")?.value || defaults.card_style,
    button_style: $("#button-style")?.value || defaults.button_style,
    banner_style: $("#banner-style")?.value || defaults.banner_style,
    appearance:
      document.querySelector('input[name="appearance"]:checked')?.value ||
      defaults.appearance,
  };

  applyVisualSettings(settings);

  document.querySelectorAll(".theme-option").forEach((button) => {
    button.classList.toggle("selected", button.dataset.name === name);
  });

  if (showMessage) {
    setMessage(
      "#save-message",
      "Tema dipilih. Klik Simpan semua pengaturan untuk menyimpan.",
    );
  }
}

function getSelectedAppearance() {
  return (
    document.querySelector('input[name="appearance"]:checked')?.value || "light"
  );
}

function currentSettings() {
  const selected =
    allThemes.find((theme) => theme[0] === selectedTheme[0]) ||
    themes[0].items[0];

  const normalizedLogoUrl = normalizeDriveUrl($("#logo-url").value.trim());

  return {
    workspace_id: workspaceId,

    brand_name: $("#brand-name").value.trim(),
    brand_description: $("#brand-description").value.trim(),
    footer_text: $("#footer-text").value.trim(),

    logo_url: normalizedLogoUrl,
    profile_image_url: normalizedLogoUrl,

    banner_url: normalizeDriveUrl($("#banner-url").value.trim()),
    banner_title: $("#banner-title").value.trim(),
    banner_description: $("#banner-description").value.trim(),

    theme_name: selectedTheme[0],
    primary_color: $("#custom-primary").value,
    secondary_color: selected[2],
    accent_color: $("#custom-accent").value,
    background_color: $("#custom-background").value,

    appearance: getSelectedAppearance(),

    // Kolom lama dipertahankan agar tetap kompatibel.
    theme: "custom",
    dark_mode: getSelectedAppearance() === "dark",

    font_family: $("#font-family").value,
    layout_density: $("#layout-density").value,
    sidebar_style: $("#sidebar-style").value,
    card_style: $("#card-style").value,
    button_style: $("#button-style").value,
    banner_style: $("#banner-style").value,
  };
}

function setImagePreview(imageId, emptyId, url) {
  const image = $("#" + imageId);
  const empty = $("#" + emptyId);

  if (!image || !empty) return;

  image.hidden = true;
  empty.hidden = false;
  empty.textContent = "Preview belum tersedia";

  if (!url) return;

  if (isDriveFolderUrl(url)) {
    empty.textContent =
      "Link folder Google Drive tidak bisa ditampilkan. Salin link dari file gambarnya.";
    return;
  }

  attachDriveImageFallback(image, url, {
    onLoad: () => {
      image.hidden = false;
      empty.hidden = true;
    },
    onError: () => {
      image.hidden = true;
      empty.hidden = false;
      empty.textContent =
        "Gambar tidak dapat dimuat. Periksa link dan izin akses gambar.";
    },
  });
}

function refreshImagePreviews() {
  setImagePreview(
    "logo-preview",
    "logo-preview-empty",
    $("#logo-url")?.value.trim(),
  );

  const bannerUrl = $("#banner-url")?.value.trim();
  const bannerImage = $("#banner-preview");

  if (bannerImage) {
    bannerImage.hidden = !bannerUrl;

    if (bannerUrl) {
      attachDriveImageFallback(bannerImage, bannerUrl, {
        onLoad: () => {
          bannerImage.hidden = false;
        },
        onError: () => {
          bannerImage.hidden = true;
        },
      });
    }
  }

  const title = $("#banner-preview-title");
  const description = $("#banner-preview-description");

  if (title) {
    title.textContent =
      $("#banner-title")?.value.trim() || "Preview banner toko";
  }

  if (description) {
    description.textContent =
      $("#banner-description")?.value.trim() ||
      "Judul dan deskripsi banner akan tampil di sini.";
  }
}

function fillSettings(settings) {
  const data = { ...defaults, ...(settings || {}) };

  $("#brand-name").value = data.brand_name || "";
  $("#brand-description").value = data.brand_description || "";
  $("#footer-text").value = data.footer_text || "";

  $("#logo-url").value = data.logo_url || data.profile_image_url || "";

  $("#banner-url").value = data.banner_url || "";
  $("#banner-title").value = data.banner_title || "";
  $("#banner-description").value = data.banner_description || "";

  const theme =
    allThemes.find((item) => item[0] === data.theme_name) || themes[0].items[0];

  selectedTheme = [
    theme[0],
    data.primary_color || theme[1],
    data.secondary_color || theme[2],
    data.accent_color || theme[3],
  ];

  $("#custom-primary").value = data.primary_color || theme[1];
  $("#custom-accent").value = data.accent_color || theme[3];
  $("#custom-background").value =
    data.background_color || data.secondary_color || defaults.background_color;

  const appearance = data.appearance || (data.dark_mode ? "dark" : "light");

  const appearanceRadio = document.querySelector(
    `input[name="appearance"][value="${appearance}"]`,
  );

  if (appearanceRadio) {
    appearanceRadio.checked = true;
  }

  $("#font-family").value = data.font_family || defaults.font_family;
  $("#layout-density").value = data.layout_density || defaults.layout_density;
  $("#sidebar-style").value = data.sidebar_style || defaults.sidebar_style;
  $("#card-style").value = data.card_style || defaults.card_style;
  $("#button-style").value = data.button_style || defaults.button_style;
  $("#banner-style").value = data.banner_style || defaults.banner_style;

  applyVisualSettings({
    primary_color: $("#custom-primary").value,
    secondary_color: data.secondary_color || theme[2],
    accent_color: $("#custom-accent").value,
    background_color: $("#custom-background").value,
    appearance,
    font_family: $("#font-family").value,
    layout_density: $("#layout-density").value,
    sidebar_style: $("#sidebar-style").value,
    card_style: $("#card-style").value,
    button_style: $("#button-style").value,
    banner_style: $("#banner-style").value,
  });

  document.querySelectorAll(".theme-option").forEach((button) => {
    button.classList.toggle(
      "selected",
      button.dataset.name === data.theme_name,
    );
  });

  refreshImagePreviews();
}

async function loadSettings() {
  if (!workspaceId) return;

  setMessage("#load-message", "Memuat pengaturan workspace...");

  const { data, error } = await supabase
    .from("workspace_settings")
    .select("*")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    setMessage("#load-message", error.message, true);
    return;
  }

  if (data) {
    footerColumnAvailable = Object.prototype.hasOwnProperty.call(
      data,
      "footer_text",
    );
  } else {
    footerColumnAvailable = null;
  }

  const resolvedFooterText = footerColumnAvailable
    ? data?.footer_text || ""
    : readLocalFooterText(workspaceId);

  loadedFooterText = resolvedFooterText;

  fillSettings({ ...(data || defaults), footer_text: resolvedFooterText });

  setMessage("#load-message", "Pengaturan workspace berhasil dimuat.");
}

async function loadWorkspaces() {
  const select = $("#workspace-select");

  const { data, error } = await supabase
    .from("workspaces")
    .select("id, name, slug")
    .order("created_at", { ascending: false });

  if (error) throw error;

  select.innerHTML = "";

  if (!data?.length) {
    select.innerHTML = '<option value="">Belum ada workspace</option>';

    setMessage(
      "#load-message",
      "Belum ada website. Buat website terlebih dahulu di menu Website Saya.",
      true,
    );

    return;
  }

  data.forEach((workspace) => {
    const option = document.createElement("option");

    option.value = workspace.id;
    option.textContent = `${workspace.name} (/${workspace.slug})`;

    select.append(option);
  });

  const savedWorkspace = localStorage.getItem("ikanuraisma_active_workspace");

  workspaceId =
    data.find((workspace) => workspace.id === savedWorkspace)?.id || data[0].id;

  select.value = workspaceId;

  localStorage.setItem("ikanuraisma_active_workspace", workspaceId);

  await loadSettings();

  select.addEventListener("change", async () => {
    workspaceId = select.value;

    localStorage.setItem("ikanuraisma_active_workspace", workspaceId);

    await loadSettings();
    notifySidebarUpdated({ workspaceId, reload: true });
    setMessage("#save-message", "");
  });
}

async function saveSettings() {
  if (!configured || !supabase) {
    setMessage("#save-message", "Konfigurasi Supabase belum tersedia.", true);
    return;
  }

  if (!workspaceId) {
    setMessage("#save-message", "Pilih workspace terlebih dahulu.", true);
    return;
  }

  if (isSaving) return;

  isSaving = true;

  const saveButton = $("#save-theme");
  const resetButton = $("#reset-theme");
  const originalText = saveButton.textContent;

  saveButton.disabled = true;
  resetButton.disabled = true;
  saveButton.textContent = "Menyimpan...";

  try {
    const rawLogoUrl = $("#logo-url")?.value.trim() || "";
    const rawBannerUrl = $("#banner-url")?.value.trim() || "";

    if (rawLogoUrl && isDriveFolderUrl(rawLogoUrl)) {
      setMessage(
        "#save-message",
        "Link logo adalah folder Google Drive, bukan file gambar. Salin link langsung dari file gambarnya.",
        true,
      );
      return;
    }

    if (rawBannerUrl && isDriveFolderUrl(rawBannerUrl)) {
      setMessage(
        "#save-message",
        "Link banner adalah folder Google Drive, bukan file gambar. Salin link langsung dari file gambarnya.",
        true,
      );
      return;
    }

    const fullPayload = currentSettings();
    const payload = { ...fullPayload };
    const footerText = payload.footer_text;

    if (footerColumnAvailable === false) {
      delete payload.footer_text;
    }

    const missingColumns = [];
    let error = null;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const result = await supabase
        .from("workspace_settings")
        .upsert(payload, {
          onConflict: "workspace_id",
        });

      error = result.error;
      if (!error) break;

      const missingColumn = extractMissingSettingsColumn(error);
      if (
        !missingColumn ||
        !Object.prototype.hasOwnProperty.call(payload, missingColumn)
      ) {
        break;
      }

      missingColumns.push(missingColumn);
      delete payload[missingColumn];
    }

    if (error) throw error;

    const footerMissing =
      footerColumnAvailable === false || missingColumns.includes("footer_text");
    if (footerMissing) {
      footerColumnAvailable = false;
      loadedFooterText = footerText;
      writeLocalFooterText(workspaceId, footerText);
    } else {
      footerColumnAvailable = true;
      loadedFooterText = footerText;
      writeLocalFooterText(workspaceId, "");
    }

    // Sinkronkan juga logo_url & banner_url ke tabel workspaces agar tetap konsisten
    await supabase
      .from("workspaces")
      .update({
        logo_url: fullPayload.logo_url || null,
        banner_url: fullPayload.banner_url || null,
      })
      .eq("id", workspaceId);

    let updatedSlug = null;
    if (fullPayload.brand_name) {
      updatedSlug = await syncWorkspaceSlug(
        supabase,
        workspaceId,
        fullPayload.brand_name,
      );

      if (updatedSlug) {
        const selectedOption = $("#workspace-select")?.selectedOptions?.[0];
        if (selectedOption) {
          const baseName = selectedOption.textContent.replace(
            /\s*\(\/[^)]+\)$/,
            "",
          );
          selectedOption.textContent = `${baseName} (/${updatedSlug})`;
        }
      }
    }

    notifySidebarUpdated({
      workspaceId,
      settings: {
        ...fullPayload,
        footer_text: footerText,
      },
      slug: updatedSlug,
    });

    const nonFooterMissing = missingColumns.filter(
      (col) => col !== "footer_text",
    );
    if (nonFooterMissing.length) {
      setMessage(
        "#save-message",
        `Pengaturan berhasil disimpan, tetapi kolom berikut belum ada di Supabase (${nonFooterMissing.join(", ")}). Jalankan supabase/store-settings.sql untuk mengaktifkannya.`,
        true,
      );
      return;
    }

    setMessage(
      "#save-message",
      updatedSlug
        ? `Pengaturan toko berhasil disimpan. URL toko: /store/${updatedSlug}`
        : "Pengaturan toko berhasil disimpan untuk workspace ini.",
    );
  } catch (error) {
    console.error("Gagal menyimpan pengaturan:", error);

    setMessage(
      "#save-message",
      error.message || "Terjadi kesalahan saat menyimpan pengaturan.",
      true,
    );
  } finally {
    isSaving = false;
    saveButton.disabled = false;
    resetButton.disabled = false;
    saveButton.textContent = originalText;
  }
}

async function resetSettings() {
  if (isSaving) return;

  fillSettings(defaults);
  await saveSettings();
}

function bindEvents() {
  ["logo-url", "banner-url"].forEach((id) => {
    $("#" + id)?.addEventListener("input", refreshImagePreviews);
  });

  ["banner-title", "banner-description"].forEach((id) => {
    $("#" + id)?.addEventListener("input", refreshImagePreviews);
  });

  $("#save-theme")?.addEventListener("click", saveSettings);
  $("#reset-theme")?.addEventListener("click", resetSettings);

  ["custom-primary", "custom-accent", "custom-background"].forEach((id) => {
    $("#" + id)?.addEventListener("input", () => {
      const settings = currentSettings();
      applyVisualSettings(settings);

      setMessage(
        "#save-message",
        "Warna kustom berubah. Klik Simpan semua pengaturan untuk menyimpan.",
      );
    });
  });

  [
    "font-family",
    "layout-density",
    "sidebar-style",
    "card-style",
    "button-style",
    "banner-style",
  ].forEach((id) => {
    $("#" + id)?.addEventListener("change", () => {
      applyVisualSettings(currentSettings());

      setMessage(
        "#save-message",
        "Pengaturan tampilan berubah. Klik Simpan semua pengaturan untuk menyimpan.",
      );
    });
  });

  document.querySelectorAll('input[name="appearance"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      applyVisualSettings(currentSettings());

      setMessage(
        "#save-message",
        "Mode tampilan berubah. Klik Simpan semua pengaturan untuk menyimpan.",
      );
    });
  });

  // Perbarui tampilan ketika preferensi perangkat berubah.
  window
    .matchMedia?.("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      if (getSelectedAppearance() === "system") {
        applyVisualSettings(currentSettings());
      }
    });
}

async function init() {
  renderThemes();
  bindEvents();

  if (!configured || !supabase) {
    setMessage(
      "#load-message",
      "Konfigurasikan Supabase terlebih dahulu.",
      true,
    );
    return;
  }

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    if (!session) {
      location.href = "../index.html";
      return;
    }

    await loadWorkspaces();
  } catch (error) {
    console.error("Gagal menginisialisasi Settings:", error);

    setMessage(
      "#load-message",
      error.message || "Gagal memuat pengaturan.",
      true,
    );
  }
}

init();
