"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, timeAgo } from "@/lib/api";
import type { Notification } from "@/lib/types";
import { Icon } from "./Icon";

export function Notifications() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: Notification[]; unread: number }>({ items: [], unread: 0 });
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api<{ items: Notification[]; unread: number }>("/notifications")
        .then((d) => alive && setData(d))
        .catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function readAll() {
    await api("/notifications/read", { body: {} }).catch(() => {});
    setData((d) => ({ unread: 0, items: d.items.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })) }));
  }

  return (
    <div ref={box} style={{ position: "relative" }}>
      <button className="icon-btn" aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ""}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="Notification" />
        {data.unread > 0 && <span className="dot">{data.unread > 9 ? "9+" : data.unread}</span>}
      </button>
      {open && (
        <div className="card popover" role="dialog" aria-label="Notifications">
          <div className="spread" style={{ padding: "14px 16px" }}>
            <b>Notifications</b>
            {data.unread > 0 && (
              <button className="btn ghost small" onClick={readAll}>
                Mark all read
              </button>
            )}
          </div>
          {data.items.length === 0 && <p className="empty small">Nothing yet. You’ll hear here when a document is read.</p>}
          {data.items.map((n) => (
            <Link key={n.id} href={n.link || "/"} className={n.readAt ? "note-item" : "note-item unread"} onClick={() => setOpen(false)}>
              <div style={{ fontWeight: 500 }}>{n.title}</div>
              <div className="muted small">
                {n.body} · {timeAgo(n.createdAt)}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
