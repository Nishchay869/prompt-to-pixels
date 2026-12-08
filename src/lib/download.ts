/**
 * Save a generated file to the user's device.
 *
 * `<a download>` is ignored for cross-origin URLs (fal.media, Supabase
 * storage), so the browser would just open the file in a new tab. Fetching it
 * as a blob first makes it a real download. If the fetch fails, fall back to
 * opening the file so the user can still save it by hand.
 */
export async function downloadFile(url: string, name?: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = fileName(url, name, blob.type);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "model/gltf-binary": "glb",
};

/** `name` (or the URL's own file name) with an extension that matches the file. */
function fileName(url: string, name: string | undefined, type: string) {
  const fromUrl = decodeURIComponent(new URL(url, location.href).pathname.split("/").pop() ?? "");
  const base = (name || fromUrl || "download").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "download";
  if (/\.\w{2,5}$/.test(base)) return base;
  return `${base}.${EXT[type] ?? fromUrl.match(/\.(\w{2,5})$/)?.[1] ?? "bin"}`;
}

/**
 * onClick for an `<a href download>` link: download for real, but keep the
 * link itself so "open in new tab" and right-click → save still work.
 */
export function onDownload(url: string, name?: string) {
  return (e: { preventDefault: () => void }) => {
    e.preventDefault();
    void downloadFile(url, name);
  };
}
