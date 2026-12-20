const MAX_CACHE_ENTRIES = 120;
const cache = new Map();

function touch(key, value) {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, value);
  if (cache.size > MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function getFaviconDataUri(favIconUrl) {
  if (!favIconUrl || typeof favIconUrl !== "string") return "";
  if (favIconUrl.startsWith("data:image/")) {
    return favIconUrl.length <= 24000 ? favIconUrl : "";
  }
  if (!favIconUrl.startsWith("http://") && !favIconUrl.startsWith("https://")) {
    return "";
  }
  if (cache.has(favIconUrl)) {
    const hit = cache.get(favIconUrl);
    touch(favIconUrl, hit);
    return hit;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(favIconUrl, { signal: controller.signal, credentials: "omit" });
    clearTimeout(timer);
    if (!res.ok) {
      touch(favIconUrl, "");
      return "";
    }

    const blob = await res.blob();
    if (blob.size === 0 || blob.size > 256 * 1024) {
      touch(favIconUrl, "");
      return "";
    }

    // Downscale cleanly to 32x32 PNG using OffscreenCanvas when available in MV3 worker
    if (typeof createImageBitmap === "function" && typeof OffscreenCanvas === "function") {
      try {
        const bitmap = await createImageBitmap(blob);
        const canvas = new OffscreenCanvas(32, 32);
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, 32, 32);
        ctx.drawImage(bitmap, 0, 0, 32, 32);
        bitmap.close();
        const pngBlob = await canvas.convertToBlob({ type: "image/png" });
        const buf = await pngBlob.arrayBuffer();
        const dataUri = "data:image/png;base64," + arrayBufferToBase64(buf);
        touch(favIconUrl, dataUri);
        return dataUri;
      } catch {
        // Fallback for SVG/ICO formats that createImageBitmap can't decode directly
      }
    }

    const mime = blob.type || "image/png";
    if (mime.includes("png") || mime.includes("jpeg") || mime.includes("webp") || mime.includes("x-icon") || mime.includes("vnd.microsoft.icon")) {
      const buf = await blob.arrayBuffer();
      if (buf.byteLength <= 18000) {
        const dataUri = `data:${mime};base64,${arrayBufferToBase64(buf)}`;
        touch(favIconUrl, dataUri);
        return dataUri;
      }
    }
  } catch {
    // Network or CORS error — silently fall back to monogram on Stream Deck key
  }

  touch(favIconUrl, "");
  return "";
}

export function clearFaviconCache() {
  cache.clear();
}
