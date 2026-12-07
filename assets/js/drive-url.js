const DRIVE_HOSTS = new Set([
  "drive.google.com",
  "www.drive.google.com",
  "drive.usercontent.google.com",
  "docs.google.com",
]);

function parseUrl(rawUrl = "") {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;

  try {
    return new URL(trimmed);
  } catch {
    if (
      /^(?:(?:www\.)?(?:drive|docs|drive\.usercontent)\.google\.com|lh\d+\.googleusercontent\.com)\//i.test(
        trimmed,
      )
    ) {
      try {
        return new URL(`https://${trimmed}`);
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function isDriveFolderUrl(rawUrl = "") {
  const url = parseUrl(rawUrl);
  if (!url) return false;
  return (
    DRIVE_HOSTS.has(url.hostname) &&
    /\/drive(?:\/u\/\d+)?\/folders\/[^/]+/.test(url.pathname)
  );
}

export function extractDriveFileId(rawUrl = "") {
  const url = parseUrl(rawUrl);
  if (!url) return "";

  if (/^lh\d+\.googleusercontent\.com$/i.test(url.hostname)) {
    const match = url.pathname.match(/^\/d\/([^=/]+)/);
    return match?.[1] || "";
  }

  if (!DRIVE_HOSTS.has(url.hostname) || isDriveFolderUrl(rawUrl)) {
    return "";
  }

  const pathMatch =
    url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([^/]+)/) ||
    url.pathname.match(/\/d\/([^/]+)/);

  if (pathMatch?.[1] && !["folders", "u"].includes(pathMatch[1])) {
    return pathMatch[1];
  }

  return url.searchParams.get("id")?.trim() || "";
}

export function getDriveImageCandidates(rawUrl = "", size = "w1200") {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return [];

  const fileId = extractDriveFileId(trimmed);
  if (!fileId) {
    return [trimmed];
  }

  const encodedId = encodeURIComponent(fileId);
  const encodedSize = encodeURIComponent(size);

  return [
    `https://drive.google.com/thumbnail?id=${encodedId}&sz=${encodedSize}`,
    `https://lh3.googleusercontent.com/d/${encodedId}=${encodedSize}`,
    `https://drive.usercontent.google.com/download?id=${encodedId}&export=view`,
  ];
}

export function normalizeDriveUrl(rawUrl = "", size = "w1200") {
  const candidates = getDriveImageCandidates(rawUrl, size);
  return candidates[0] || String(rawUrl || "").trim();
}

export function attachDriveImageFallback(
  img,
  rawUrl,
  { onLoad, onError, size = "w1200" } = {},
) {
  if (!img) return;

  const candidates = getDriveImageCandidates(rawUrl, size);
  if (!candidates.length) {
    img.onload = null;
    img.onerror = null;
    img.removeAttribute("src");
    onError?.(img);
    return;
  }

  let index = 0;
  img.referrerPolicy = "no-referrer";

  img.onload = () => {
    onLoad?.(img);
  };

  img.onerror = () => {
    index += 1;
    if (index < candidates.length) {
      img.src = candidates[index];
      return;
    }
    img.onerror = null;
    onError?.(img);
  };

  img.src = candidates[0];
}

export function bindDriveImageFallbacks(root, onError, size = "w1200") {
  if (!root) return;

  root.querySelectorAll("img[data-drive-src]").forEach((img) => {
    const rawUrl = img.dataset.driveSrc || "";
    attachDriveImageFallback(img, rawUrl, {
      size,
      onError: () => onError?.(img),
    });
  });
}
