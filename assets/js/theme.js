const colorPattern = /^#[0-9a-f]{6}$/i;
const allowedAppearances = new Set(["light", "dark", "system"]);
const allowedFonts = new Set([
  "Inter",
  "Poppins",
  "Nunito",
  "Roboto",
  "Plus Jakarta Sans",
]);

function validColor(value, fallback) {
  return typeof value === "string" && colorPattern.test(value)
    ? value
    : fallback;
}

function luminance(color) {
  const channels = color
    .slice(1)
    .match(/.{2}/g)
    .map((channel) => parseInt(channel, 16) / 255)
    .map((channel) =>
      channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4,
    );

  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(firstColor, secondColor) {
  const firstLuminance = luminance(firstColor);
  const secondLuminance = luminance(secondColor);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

function readableForeground(background) {
  return contrastRatio("#F8FAFC", background) >=
    contrastRatio("#111827", background)
    ? "#F8FAFC"
    : "#111827";
}

export function applyWorkspaceTheme(settings = {}) {
  const root = document.documentElement;
  const primary = validColor(settings.primary_color, "#2563EB");
  const secondary = validColor(settings.secondary_color, "#EFF6FF");
  const accent = validColor(settings.accent_color, "#1D4ED8");
  const background = validColor(settings.background_color, "#F8FAFF");
  const appearance = allowedAppearances.has(settings.appearance)
    ? settings.appearance
    : settings.dark_mode
      ? "dark"
      : "light";
  const font = allowedFonts.has(settings.font_family)
    ? settings.font_family
    : "Plus Jakarta Sans";
  const prefersDark =
    window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  const isDark =
    appearance === "dark" || (appearance === "system" && prefersDark);
  const resolvedAppearance = isDark ? "dark" : "light";
  const sidebarWidth = settings.sidebar_style === "icons" ? "88px" : "270px";
  const sidebarActiveText = isDark
    ? "#F8FAFC"
    : contrastRatio(primary, secondary) >= 4.5
      ? primary
      : "#3F2935";
  const sidebarIconColor = isDark
    ? "#CBD5E1"
    : contrastRatio(primary, "#FFFFFF") >= 3
      ? primary
      : "#3F2935";
  const sidebarBackground = isDark ? "#1F2937" : "#FFFFFF";
  const sidebarAddBackground =
    isDark && contrastRatio(primary, sidebarBackground) < 2
      ? "#475569"
      : primary;
  const pageBackground = isDark ? "#111827" : background;
  const linkColor =
    contrastRatio(accent, pageBackground) >= 4.5
      ? accent
      : isDark
        ? "#93C5FD"
        : "#3F2935";

  root.dataset.appearance = appearance;
  root.dataset.resolvedAppearance = resolvedAppearance;
  root.dataset.layoutDensity = settings.layout_density || "comfortable";
  root.dataset.sidebarStyle = settings.sidebar_style || "expanded";
  root.dataset.cardStyle = settings.card_style || "rounded";
  root.dataset.buttonStyle = settings.button_style || "solid";
  root.dataset.bannerStyle = settings.banner_style || "gradient";
  root.style.colorScheme = resolvedAppearance;
  root.style.setProperty("--sidebar-width", sidebarWidth);

  root.style.setProperty("--theme-primary", primary);
  root.style.setProperty("--theme-secondary", secondary);
  root.style.setProperty("--theme-accent", accent);
  root.style.setProperty("--theme-bg", background);
  root.style.setProperty("--primary", primary);
  root.style.setProperty("--primary-container", secondary);
  root.style.setProperty("--secondary", accent);
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--bg", isDark ? "#111827" : background);
  root.style.setProperty("--surface", isDark ? "#1F2937" : "#FFFFFF");
  root.style.setProperty(
    "--surface-container-low",
    isDark ? "#1F2937" : "#FFFFFF",
  );
  root.style.setProperty("--surface-container", isDark ? "#273449" : secondary);
  root.style.setProperty(
    "--surface-container-high",
    isDark ? "#334155" : secondary,
  );
  root.style.setProperty("--ink", isDark ? "#F8FAFC" : "#3F2935");
  root.style.setProperty("--muted", isDark ? "#CBD5E1" : "#76636C");
  root.style.setProperty("--line", isDark ? "#475569" : `${primary}55`);
  root.style.setProperty("--outline", isDark ? "#94A3B8" : "#877276");
  root.style.setProperty("--primary-foreground", readableForeground(primary));
  root.style.setProperty(
    "--primary-outline-foreground",
    isDark ? "#F8FAFC" : sidebarIconColor,
  );
  root.style.setProperty("--theme-font", `"${font}", sans-serif`);
  root.style.setProperty("--sidebar-bg", isDark ? "#1F2937" : "#FFFFFF");
  root.style.setProperty(
    "--sidebar-border",
    isDark ? "#475569" : `${primary}55`,
  );
  root.style.setProperty("--sidebar-text", isDark ? "#F8FAFC" : "#65525D");
  root.style.setProperty("--sidebar-muted", isDark ? "#CBD5E1" : "#95838B");
  root.style.setProperty("--sidebar-pink", primary);
  root.style.setProperty("--sidebar-pink-soft", isDark ? "#334155" : secondary);
  root.style.setProperty("--sidebar-active-text", sidebarActiveText);
  root.style.setProperty("--sidebar-icon-color", sidebarIconColor);
  root.style.setProperty("--sidebar-add-bg", sidebarAddBackground);
  root.style.setProperty(
    "--sidebar-add-foreground",
    readableForeground(sidebarAddBackground),
  );
  root.style.setProperty("--link-color", linkColor);
}
