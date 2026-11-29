"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "usmc-visitor-id";

function visitorId(): string {
  try {
    let id = window.localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    return "anonymous";
  }
}

export default function LiveVisitors() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const id = visitorId();
    let stopped = false;
    async function ping() {
      try {
        const res = await fetch("/api/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (res.ok) {
          const data = await res.json();
          if (!stopped && typeof data.count === "number") setCount(data.count);
        }
      } catch {
        // Counter is best-effort; a failed ping just leaves the last number.
      }
    }
    ping();
    const timer = setInterval(ping, 25_000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);

  if (count === null) return null;
  return (
    <span className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-widest text-paper/70">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-400" />
      </span>
      {count} {count === 1 ? "person" : "people"} on the site right now
    </span>
  );
}
