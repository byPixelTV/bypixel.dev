import "server-only";

import { z } from "zod";
import type { NowPlayingResult } from "@/lib/actions/spotify";

const lastfmOrigin = "https://www.last.fm";
const widgetOrigin = "https://tools4music.com";
const profileCacheMs = 30_000;
const maxLiveAgeMs = 60_000;
const unavailableCacheMs = 300_000;
const imageHosts = new Set([
  "lastfm-img.freetls.fastly.net",
  "lastfm.freetls.fastly.net",
  "lastfm-img2.akamaized.net",
]);
const widgetResponse = z.object({
  track: z
    .object({
      isNowPlaying: z.boolean(),
      track: z.string().trim().min(1),
      artist: z.string().trim().min(1),
      album: z.string().nullish(),
      imageUrl: z.string().nullish(),
      url: z.string().nullish(),
    })
    .nullable(),
});

type Observation = { track: NowPlayingResult | null; retryAt: number };
let cache: Observation | undefined;
let pending: Promise<Observation> | undefined;

function trackUrl(value?: string | null) {
  const url = value && URL.parse(value, lastfmOrigin);
  if (url && url.origin === lastfmOrigin && url.pathname.startsWith("/music/")) {
    return url.origin + url.pathname;
  }
  return undefined;
}

function coverUrl(value?: string | null) {
  const url = value && URL.parse(value);
  if (
    url &&
    url.protocol === "https:" &&
    imageHosts.has(url.hostname) &&
    /^\/i\/u\/[^/]+\/[a-f0-9]+\.(?:png|jpe?g|webp)$/i.test(url.pathname) &&
    !url.pathname.includes("2a96cbd8b46e442fc41c2b86b821562f") &&
    !url.username &&
    !url.password &&
    !url.port &&
    !url.search
  ) {
    return url.origin + url.pathname.replace(/^\/i\/u\/[^/]+\//, "/i/u/300x300/");
  }
  return undefined;
}

async function observeProfile(username: string): Promise<Observation> {
  try {
    // The public widget API needs a username. Its operator handles Last.fm API access.
    const url = new URL(`/api/widgets/lastfm/${encodeURIComponent(username)}.json`, widgetOrigin);
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3500),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const retryAfter = response.headers.get("Retry-After");
      const retryAfterMs =
        retryAfter && /^\d+$/.test(retryAfter)
          ? Number(retryAfter) * 1000
          : Date.parse(retryAfter ?? "") - Date.now();
      return {
        track: null,
        retryAt:
          Date.now() +
          Math.max(unavailableCacheMs, Number.isFinite(retryAfterMs) ? retryAfterMs : 0),
      };
    }

    const { track } = widgetResponse.parse(await response.json());
    const ageMs = Math.max(0, Number(response.headers.get("Age")) || 0) * 1000;
    const now = Date.now();
    if (!track?.isNowPlaying || ageMs >= maxLiveAgeMs) {
      return { track: null, retryAt: now + profileCacheMs };
    }

    return {
      track: {
        isPlaying: true,
        source: "lastfm",
        title: track.track,
        artist: track.artist,
        album: track.album?.trim() || undefined,
        songUrl: trackUrl(track.url),
        albumImageUrl: coverUrl(track.imageUrl),
      },
      retryAt: now + Math.min(profileCacheMs, maxLiveAgeMs - ageMs),
    };
  } catch {
    return { track: null, retryAt: Date.now() + unavailableCacheMs };
  }
}

export async function getLastfmPlayback(): Promise<Observation | null> {
  const username = process.env.LASTFM_USERNAME?.trim();
  if (!username) return null;
  if (cache && cache.retryAt > Date.now()) return cache;
  pending ??= observeProfile(username)
    .then((result) => (cache = result))
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
