"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LiquidGlass } from "@vepando/liquid-glass-react";
import { useAlbumAtmosphere } from "@/components/portfolio/AlbumAtmosphere";
import { FaLastfm, FaSpotify } from "react-icons/fa";

function formatTime(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function SpotifyNowPlaying({ embedded = false }: { embedded?: boolean }) {
  const { data, loaded } = useAlbumAtmosphere();
  const [elapsed, setElapsed] = useState(0);
  const reducedMotion = useReducedMotion();
  const duration = data?.durationMs ?? 0;
  const progress = data?.progressMs;
  const showProgress = Boolean(data?.isPlaying && duration > 0 && progress != null);
  useEffect(() => {
    setElapsed(0);
    if (!showProgress) return;
    const started = performance.now();
    const update = () => {
      if (!document.hidden) setElapsed(performance.now() - started);
    };
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [data, showProgress]);

  const position = Math.max(0, Math.min(duration, (progress ?? 0) + elapsed));
  const key = data?.trackId ?? data?.songUrl ?? data?.title ?? "empty";
  const provider = data?.source === "lastfm" ? "Last.fm" : "Spotify";
  const ProviderIcon = data?.source === "lastfm" ? FaLastfm : FaSpotify;
  const status = !loaded
    ? "Loading music…"
    : data?.stale
      ? "Last known track"
      : data?.isPlaying
        ? "Listening now"
        : "Last listened";
  const widget = (
    <div className={embedded ? "spotify-widget now-track-details" : "spotify-widget"}>
      <div className="spotify-widget-track">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={key}
            className="spotify-widget-row"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeInOut" }}
          >
            {!embedded && (
              <div className="spotify-widget-cover">
                {data?.albumImageUrl && (
                  <img src={data.albumImageUrl} alt="" className="size-full object-cover" />
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="spotify-widget-status">
                <motion.span
                  className="spotify-status-dot"
                  animate={{ backgroundColor: data?.isPlaying ? "#45d479" : "#888888" }}
                  transition={{ duration: reducedMotion ? 0 : 0.35 }}
                  aria-hidden="true"
                />
                <span className="spotify-status-label" aria-live="polite">
                  <AnimatePresence initial={false} mode="wait">
                    <motion.span
                      key={status}
                      initial={{ opacity: 0, y: reducedMotion ? 0 : 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: reducedMotion ? 0 : -3 }}
                      transition={{ duration: reducedMotion ? 0 : 0.16, ease: "easeInOut" }}
                    >
                      {status}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </div>
              {data?.songUrl ? (
                <a
                  className="spotify-widget-title"
                  href={data.songUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {data.title}
                </a>
              ) : (
                <p className="spotify-widget-title">
                  {data?.title ??
                    (loaded
                      ? data?.stale
                        ? "Music activity temporarily unavailable"
                        : "No recent listening activity"
                      : " ")}
                </p>
              )}
              <p className="spotify-widget-artist">{data?.artist}</p>
              {data?.album && data.album !== data.title && (
                <p className="spotify-widget-album">{data.album}</p>
              )}
              {embedded && data?.title && (
                <span className="now-track-provider">
                  <ProviderIcon aria-hidden="true" />
                  {provider}
                </span>
              )}
            </div>
            {!embedded && data?.title && (
              <ProviderIcon className="spotify-widget-service" role="img" aria-label={provider} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <motion.div
        className="spotify-widget-progress"
        initial={false}
        animate={{
          opacity: showProgress ? 1 : 0,
          height: showProgress ? "auto" : 0,
          marginTop: showProgress ? 14 : 0,
        }}
        transition={{ duration: reducedMotion ? 0 : 0.3, ease: "easeInOut" }}
        aria-hidden={!showProgress}
      >
        <progress max={duration || 1} value={position} aria-label="Song progress" />
        <div>
          <span>{formatTime(position)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </motion.div>
    </div>
  );
  return embedded ? (
    widget
  ) : (
    <LiquidGlass radius={22} tint="dark" blur={4} specular={0.8} className="spotify-glass">
      {widget}
    </LiquidGlass>
  );
}
