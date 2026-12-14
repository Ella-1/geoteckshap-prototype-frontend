"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, errorText, uploadDocument, type UploadStage } from "@/lib/api";
import type { Doc } from "@/lib/types";

export const ACCEPT =
  ".xlsx,.xlsm,.xls,.csv,.tsv,.ags,.txt,.pdf,.docx,.jpg,.jpeg,.png,.webp,.heic,.heif,.tif,.tiff,.bmp,.gif";

/** What to do with a file type we can't read yet. */
function unsupported(ext: string): string {
  if (ext === ".doc") return "Old Word files (.doc) can't be read. Save it as .docx or PDF and upload again.";
  if (ext === ".xlsb") return "Excel binary files (.xlsb) can't be read. Save it as .xlsx and upload again.";
  if (ext === ".ods" || ext === ".numbers") return "Save this spreadsheet as Excel (.xlsx) or CSV and upload again.";
  if ([".pages", ".odt", ".rtf"].includes(ext)) return "Save this document as PDF or Word (.docx) and upload again.";
  if ([".zip", ".rar", ".7z"].includes(ext)) return "Unzip it and upload the files inside.";
  return "Not a file we can read. Use Excel (.xlsx or .xls), CSV, AGS, PDF, Word (.docx) or a photo.";
}
const MAX = 50 * 1024 * 1024;

export type Item = {
  key: string;
  file: File;
  stage: "waiting" | UploadStage | "reading" | "done" | "error";
  doc?: Doc;
  error?: string;
  duplicate?: boolean;
};

/** Checks a file before it leaves the device: type and size. */
export function precheck(file: File): string | null {
  const ext = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
  if (!ACCEPT.split(",").includes(ext)) return unsupported(ext);
  if (file.size > MAX) return "Larger than 50 MB.";
  if (file.size === 0) return "The file is empty.";
  return null;
}

/** Uploads files three at a time, then follows each document until it is read. */
export function useUploads(projectId: string) {
  const [items, setItems] = useState<Item[]>([]);
  const running = useRef(false);

  const update = useCallback((key: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i))), []);

  const add = useCallback((files: File[]) => {
    setItems((list) => [
      ...list,
      ...files
        .filter((f) => !list.some((i) => i.file.name === f.name && i.file.size === f.size))
        .map((file) => {
          const problem = precheck(file);
          return { key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file, stage: problem ? "error" : "waiting", error: problem ?? undefined } as Item;
        }),
    ]);
  }, []);

  const remove = useCallback((key: string) => setItems((list) => list.filter((i) => i.key !== key)), []);

  const start = useCallback(
    async (list: Item[]) => {
      if (running.current) return;
      running.current = true;
      const queue = list.filter((i) => i.stage === "waiting");
      const worker = async () => {
        for (let item = queue.shift(); item; item = queue.shift()) {
          const key = item.key;
          try {
            const doc = await uploadDocument(projectId, item.file, (stage) => update(key, { stage }));
            update(key, { doc, stage: doc.status === "reading" ? "reading" : "done" });
          } catch (e) {
            update(key, { stage: "error", error: errorText(e), duplicate: e instanceof ApiError && e.code === "duplicate" });
          }
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      running.current = false;
    },
    [projectId, update],
  );

  // Follow documents that are being read.
  const reading = items.filter((i) => i.stage === "reading" && i.doc).map((i) => i.doc!.id);
  const readingKey = reading.join(",");
  useEffect(() => {
    if (!readingKey) return;
    const t = setInterval(async () => {
      for (const id of readingKey.split(",")) {
        try {
          const d = await api<Doc>(`/documents/${id}`);
          if (d.status !== "reading" && d.status !== "checking") setItems((list) => list.map((i) => (i.doc?.id === id ? { ...i, doc: d, stage: "done" } : i)));
        } catch {
          /* try again next tick */
        }
      }
    }, 2000);
    return () => clearInterval(t);
  }, [readingKey]);

  // Uploads run in this tab: leaving it stops the files not yet sent.
  const sending = items.some((i) => i.stage === "waiting" || i.stage === "fingerprint" || i.stage === "upload" || i.stage === "check");
  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  const finished = items.length > 0 && items.every((i) => i.stage === "done" || i.stage === "error");
  return { items, add, remove, start, update, finished, sending, setItems };
}

export function stageText(i: Item) {
  switch (i.stage) {
    case "waiting":
      return "Ready to upload";
    case "fingerprint":
      return "Preparing…";
    case "upload":
      return "Uploading…";
    case "check":
      return "Checking quality…";
    case "reading":
      return "Reading values…";
    case "done":
      if (i.doc?.status === "needs_attention") return "Photo can’t be read";
      if (i.doc?.status === "failed") return "Couldn’t read";
      return i.doc ? `${i.doc.counts.total} values found${i.doc.counts.needsYou ? ` · ${i.doc.counts.needsYou} to confirm` : ""}` : "Done";
    case "error":
      return i.error ?? "Failed";
  }
}
