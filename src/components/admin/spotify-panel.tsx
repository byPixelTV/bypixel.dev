"use client";

import { useEffect, useState } from "react";
import { SiSpotify } from "react-icons/si";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { SpotifyStatus } from "@/lib/spotify-connection";
import { useSpotifyStatus, warningText } from "./spotify-warning";

const outcomes: Record<string, string> = {
  connected: "Spotify connected successfully.",
  cancelled: "Spotify authorization cancelled.",
  expired: "Authorization expired. Please start again.",
  failed: "Spotify authorization failed. Check your app settings and try again.",
};

function date(time?: number | null) {
  return time
    ? new Date(time).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })
    : "—";
}

function connectionLabel(status: SpotifyStatus | null | undefined) {
  if (status === undefined) return "Loading connection…";
  if (!status) return "Connection status unavailable";
  if (!status.configured) return "Missing server credentials";
  if (status.state === "invalid" || status.daysLeft === 0) return "Reconnect required";
  if (status.state === "disconnected") return "Disconnected";
  return status.account ? "Connected as " + status.account : "Connected";
}

export function SpotifyPanel() {
  const { status, reload } = useSpotifyStatus();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("spotify");
    if (result && Object.hasOwn(outcomes, result)) {
      setMessage(outcomes[result]);
      url.searchParams.delete("spotify");
      window.history.replaceState(window.history.state, "", url);
    }
    if (url.hash === "#spotify")
      document.getElementById("spotify")?.scrollIntoView({ block: "nearest" });
  }, []);

  async function run(action: "connect" | "test" | "disconnect") {
    if (
      action === "disconnect" &&
      !window.confirm(
        "Remove Spotify credentials from this website? You can reconnect at any time.",
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/spotify", {
        method: "POST",
        headers: { "X-Spotify-Action": action },
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.url) {
        window.location.assign(result.url);
        return;
      }
      const retry = result?.retryAt ? " Try again after " + date(result.retryAt) + "." : "";
      const fallback = response.ok
        ? "The server returned an unexpected response."
        : "Dashboard request failed (HTTP " + response.status + "). Please try again later.";
      setMessage((result?.error || result?.message || fallback) + retry);
    } catch {
      setMessage("Could not reach the server. Please try again.");
    }
    setBusy(false);
    reload();
  }

  const connected = status?.state === "connected";
  return (
    <Card id="spotify" size="sm">
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SiSpotify className="size-8 text-[#1ed760]" aria-hidden />
            <div>
              <h2 className="text-base font-semibold">Spotify</h2>
              <p className="text-muted-foreground" role="status">
                {connectionLabel(status)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {status === null && (
              <Button variant="outline" onClick={reload}>
                Retry
              </Button>
            )}
            {status && (
              <>
                {connected && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !status.configured}
                    onClick={() => run("test")}
                  >
                    Test connection
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={busy || !status.configured}
                  onClick={() => run("connect")}
                >
                  {status.state === "disconnected" ? "Connect Spotify" : "Reconnect Spotify"}
                </Button>
                {connected && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-400"
                    disabled={busy}
                    onClick={() => run("disconnect")}
                  >
                    Disconnect
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
        {status?.warn && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-amber-300"
          >
            <TriangleAlert className="size-4 shrink-0" />
            {warningText(status)}
          </p>
        )}
        {status && connected && (
          <dl className="grid gap-3 border-t border-border pt-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Last token update</dt>
              <dd>{date(status.refreshedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Access token · auto-refresh</dt>
              <dd>{date(status.accessExpiresAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Reconnect by</dt>
              <dd>{status.expiresAt ? date(status.expiresAt) : "Unknown"}</dd>
            </div>
          </dl>
        )}
        <p role="status" className="empty:hidden">
          {busy ? "Contacting Spotify…" : message}
        </p>
      </CardContent>
    </Card>
  );
}
