// Every call goes to /api/v1 on this site; next.config.ts forwards it to the Go API, so the
// session cookie stays first-party and the API needs no CORS for the app.

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public field?: string,
  ) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown; raw?: Blob; query?: Record<string, string> };

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const method = opts.method ?? (opts.body !== undefined || opts.raw ? "POST" : "GET");
  const headers: Record<string, string> = {};
  if (method !== "GET") headers["X-Geotekshap"] = "1"; // CSRF guard the API requires on every change
  let body: BodyInit | undefined;
  if (opts.raw) {
    body = opts.raw;
    headers["Content-Type"] = opts.raw.type || "application/octet-stream";
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    headers["Content-Type"] = "application/json";
  }
  const qs = opts.query ? "?" + new URLSearchParams(opts.query).toString() : "";
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}${qs}`, { method, headers, body, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ApiError(0, "No connection. Check your signal and try again.", "offline");
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    const e = (data ?? {}) as { error?: string; code?: string; field?: string };
    if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gs:signed-out"));
    throw new ApiError(res.status, e.error ?? "Something went wrong. Try again.", e.code, e.field);
  }
  return data as T;
}

export function errorText(e: unknown): string {
  return e instanceof ApiError ? e.message : "Something went wrong. Try again.";
}

export async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Shrinks a phone photo so the longest side is at most maxSide; small files are left alone. */
export async function shrinkPhoto(file: File, maxSide = 2400): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 8 * 1024 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export type UploadStage = "fingerprint" | "upload" | "check";

/** The three upload steps: ask for a signed link, PUT the bytes to storage, ask the API to check them. */
export async function uploadDocument(projectId: string, file: File, onStage?: (s: UploadStage) => void) {
  onStage?.("fingerprint");
  const sha256 = await sha256Hex(file);
  const ticket = await api<{ document: { id: string }; uploadUrl: string; method: string; headers: Record<string, string> }>(
    `/projects/${projectId}/documents`,
    { body: { name: file.name, size: file.size, sha256 } },
  );
  onStage?.("upload");
  // Straight to storage when it allows this site; otherwise through the API (same bytes, same checks).
  let direct = false;
  try {
    const put = await fetch(ticket.uploadUrl, { method: ticket.method, headers: ticket.headers, body: file });
    direct = put.ok;
  } catch {
    direct = false;
  }
  if (!direct) {
    try {
      await api(`/documents/${ticket.document.id}/content`, { method: "PUT", raw: new Blob([file], { type: "application/octet-stream" }) });
    } catch (e) {
      if (e instanceof ApiError && e.status !== 0) throw e;
      throw new ApiError(0, "The upload was cut off. Check your connection and try again.", "offline");
    }
  }
  onStage?.("check");
  return api<import("./types").Doc>(`/documents/${ticket.document.id}/complete`, { method: "POST" });
}

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
