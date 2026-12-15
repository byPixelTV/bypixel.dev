"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowUpRight, TriangleAlert } from "lucide-react";
import type { SpotifyStatus } from "@/lib/spotify-connection";

export function useSpotifyStatus() {
  const [status, setStatus] = useState<SpotifyStatus | null>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/admin/spotify", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.status === 204) window.clearInterval(timer);
        const data = response.status === 200 ? await response.json() : null;
        if (!controller.signal.aborted) setStatus(data);
      } catch {
        if (!controller.signal.aborted) setStatus(null);
      }
    }

    const timer = window.setInterval(load, 15 * 60 * 1000);
    void load();
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [version]);

  return { status, reload: () => setVersion((v) => v + 1) };
}

export function warningText(status: SpotifyStatus) {
  if (status.state === "invalid") return "Spotify access was lost. Reconnect your account.";
  if (status.daysLeft === null) return "Reconnect Spotify once to enable expiry reminders.";
  if (status.daysLeft <= 0) return "Spotify access has expired. Reconnect your account.";
  return (
    "Spotify access expires in " + status.daysLeft + (status.daysLeft === 1 ? " day." : " days.")
  );
}

function WarningLink({ home = false, previewDays }: { home?: boolean; previewDays?: number }) {
  const { status } = useSpotifyStatus();
  // Only the admin endpoint returns a status. A URL alone cannot enable the banner.
  if (!status || (!status.warn && previewDays === undefined)) return null;
  const message =
    previewDays === undefined
      ? warningText(status)
      : warningText({ ...status, state: "connected", daysLeft: previewDays });
  return (
    <aside
      role="status"
      className={
        home
          ? "flex justify-center px-4 pt-3"
          : "fixed bottom-5 left-4 z-[80] max-w-[min(24rem,calc(100vw-6rem))]"
      }
    >
      <a
        href="/admin#spotify"
        className="group flex items-center gap-3 rounded-2xl border border-amber-300/30 bg-zinc-950/90 px-4 py-3 text-sm text-amber-100 shadow-lg transition-colors hover:border-amber-300/70 focus-visible:outline-2 focus-visible:outline-amber-300"
      >
        <TriangleAlert className="size-5 shrink-0 text-amber-300" />
        <span
          className={
            home
              ? "flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4"
              : "flex flex-col gap-1"
          }
        >
          {message}
          <span className="flex items-center gap-1 whitespace-nowrap font-medium text-white group-hover:underline">
            Manage Spotify <ArrowUpRight className="size-4" aria-hidden />
          </span>
        </span>
      </a>
    </aside>
  );
}

export function HomeSpotifyWarning() {
  const values = useSearchParams().getAll("spotifyPreview");
  const previewDays =
    values.length === 1 && ["14", "1", "0"].includes(values[0]) ? Number(values[0]) : undefined;
  return <WarningLink home previewDays={previewDays} />;
}

export function SpotifyWarning() {
  const path = usePathname();
  return path === "/" || path === "/admin" || path.startsWith("/auth/") ? null : <WarningLink />;
}
