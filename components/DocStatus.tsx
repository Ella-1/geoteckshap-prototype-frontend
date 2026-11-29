import type { Doc } from "@/lib/types";

export function DocStatusChip({ doc }: { doc: Doc }) {
  switch (doc.status) {
    case "reading":
    case "checking":
      return (
        <span className="chip info">
          <span className="spinner" style={{ width: 12, height: 12 }} /> Reading
        </span>
      );
    case "read":
      if (doc.counts.needsYou > 0) return <span className="chip warn">{doc.counts.needsYou} to confirm</span>;
      if (doc.docType === "not_relevant") return <span className="chip warn">Not soil data</span>;
      if (doc.counts.total === 0) return <span className="chip warn">Nothing found</span>;
      return <span className="chip ok">{doc.counts.total} values checked</span>;
    case "needs_attention":
      return <span className="chip warn">Take it again</span>;
    case "failed":
      return <span className="chip bad">Couldn’t read</span>;
    case "uploading":
      return <span className="chip">Uploading</span>;
    default:
      return <span className="chip">{doc.status}</span>;
  }
}

export function kindLabel(kind: string) {
  return ({ xlsx: "XLSX", csv: "CSV", ags: "AGS", pdf: "PDF", jpeg: "JPG", png: "PNG", webp: "WEBP" } as Record<string, string>)[kind] ?? "FILE";
}
