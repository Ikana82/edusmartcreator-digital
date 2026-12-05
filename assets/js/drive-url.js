export function normalizeDriveUrl(rawUrl = "") {
  if (!rawUrl) return "";

  try {
    const url = new URL(rawUrl);

    if (!["drive.google.com", "www.drive.google.com"].includes(url.hostname)) {
      return rawUrl;
    }

    const fileId =
      url.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ||
      url.searchParams.get("id");

    return fileId
      ? `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`
      : rawUrl;
  } catch {
    return rawUrl;
  }
}
