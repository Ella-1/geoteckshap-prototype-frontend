// The Geotekshap mark: three ground layers stacked like a borehole log.
export function Logo({ size = 40 }: { size?: number }) {
  const bar = Math.max(3, Math.round(size / 10));
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: "var(--violet)",
        display: "inline-flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: Math.round(size / 10),
        padding: `0 ${Math.round(size * 0.23)}px`,
        flex: "none",
      }}
    >
      <i style={{ display: "block", height: bar, borderRadius: 2, background: "#fff" }} />
      <i style={{ display: "block", height: bar, borderRadius: 2, background: "#fff", opacity: 0.75, marginLeft: size * 0.12 }} />
      <i style={{ display: "block", height: bar, borderRadius: 2, background: "#fff", opacity: 0.5, marginRight: size * 0.15 }} />
    </span>
  );
}

export function SectionMark() {
  return (
    <span className="mark" aria-hidden="true">
      <i style={{ background: "#f4f4f6" }} />
      <i style={{ background: "#75757f", marginLeft: 5 }} />
      <i style={{ background: "#45454f", marginRight: 7 }} />
    </span>
  );
}
