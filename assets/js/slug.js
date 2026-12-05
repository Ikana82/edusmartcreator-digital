export function slugifyStoreName(value = "") {
  const base = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(base) ? base : "";
}

export function updateSidebarStoreLink(slug) {
  if (!slug) return;
  const href = `/store/${encodeURIComponent(slug)}`;
  document
    .querySelectorAll('a.new-sidebar-link[href*="/store/"], a.new-sidebar-link[href*="store.html"]')
    .forEach((link) => {
      link.setAttribute("href", href);
    });
}

export async function syncWorkspaceSlug(supabase, workspaceId, storeName) {
  const baseSlug = slugifyStoreName(storeName);
  if (!supabase || !workspaceId || !baseSlug) return null;

  const { data: current } = await supabase
    .from("workspaces")
    .select("slug")
    .eq("id", workspaceId)
    .maybeSingle();

  if (current?.slug === baseSlug) {
    updateSidebarStoreLink(baseSlug);
    return baseSlug;
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const suffix =
      attempt === 0
        ? ""
        : attempt < 5
          ? `-${attempt + 1}`
          : `-${Math.random().toString(36).slice(2, 6)}`;
    const candidate = `${baseSlug.slice(0, 60 - suffix.length).replace(/-+$/g, "")}${suffix}`;

    const { error } = await supabase
      .from("workspaces")
      .update({ slug: candidate })
      .eq("id", workspaceId);

    if (!error) {
      updateSidebarStoreLink(candidate);
      return candidate;
    }

    if (error.code !== "23505") {
      console.warn("Gagal memperbarui slug toko:", error.message);
      return current?.slug || null;
    }
  }

  return current?.slug || null;
}
