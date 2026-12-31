"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

interface Notif {
  id: string;
  title: string;
  body?: string | null;
  link?: string | null;
  readAt: string | null;
  createdAt: string;
}

export function NotificationsBell({ initialUnread = 0, onDark = false }: { initialUnread?: number; onDark?: boolean }) {
  const [unread, setUnread] = useState(initialUnread);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);

  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const res = await fetch("/api/notifications?count=1");
        if (res.ok) {
          const data = await res.json();
          setUnread(data.unread ?? 0);
        }
      } catch { /* ignore */ }
    }, 20000);
    return () => clearInterval(t);
  }, []);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setUnread(data.unread ?? 0);
      }
    }
  }

  async function markAll() {
    await fetch("/api/notifications", { method: "PATCH" });
    setUnread(0);
    setItems((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
  }

  return (
    <div className="relative">
      <button onClick={toggle} className={onDark ? "relative rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-white hover:bg-white/15" : "relative rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-ink-700 hover:bg-ink-50"} aria-label="Notifications">
        <Bell size={15} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-ink-200 bg-white shadow-lift">
          <div className="flex items-center justify-between border-b border-ink-100 px-3.5 py-2.5">
            <span className="text-sm font-semibold">Notifications</span>
            <button onClick={markAll} className="text-xs text-brand-700 hover:underline">Mark all read</button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && <p className="px-3.5 py-6 text-center text-sm text-ink-400">No notifications yet</p>}
            {items.slice(0, 12).map((n) => (
              <Link
                key={n.id}
                href={n.link || "/dashboard"}
                onClick={() => setOpen(false)}
                className={`block border-b border-ink-50 px-3.5 py-2.5 hover:bg-ink-50 ${n.readAt ? "" : "bg-brand-50/40"}`}
              >
                <p className="text-sm font-medium text-ink-800">{n.title}</p>
                {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{n.body}</p>}
                <p className="mt-0.5 text-[10px] text-ink-400">{new Date(n.createdAt).toLocaleString("en-GB", { timeZone: "Africa/Lusaka" })}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
