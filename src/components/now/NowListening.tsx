"use client";
import SpotifyNowPlaying from "@/components/SpotifyNowPlaying";
import { useAlbumAtmosphere } from "@/components/portfolio/AlbumAtmosphere";
import NowImage from "./NowImage";

export default function NowListening() {
  const { data, loaded } = useAlbumAtmosphere();
  const art = data?.albumImageUrl ? (
    <NowImage
      key={data.albumImageUrl}
      src={data.albumImageUrl}
      alt={data.album ? `${data.album} album cover` : "Current album cover"}
      fallback="♪"
      sizes="(max-width: 528px) max(88px, 25vw), (max-width: 825px) 132px, (max-width: 1375px) 16vw, 220px"
    />
  ) : !loaded ? (
    <div
      className="now-album-loading now-skeleton"
      role="status"
      aria-label="Loading album cover"
    />
  ) : (
    <div className="now-album-empty" aria-hidden="true">
      ♪
    </div>
  );
  return (
    <div className="now-listening">
      <div className="now-album-art">{art}</div>
      <SpotifyNowPlaying embedded />
    </div>
  );
}
