"use client";

import { useEffect, useState } from "react";
import NowImage from "@/components/now/NowImage";
import {
  getTopArtists,
  getFavoriteArtists,
  getArtistImages,
  type TopArtistResult,
} from "@/lib/actions/spotify";

import { favoriteArtists } from "@/lib/favorite-artists";

export default function NowArtists() {
  const [artists, setArtists] = useState<TopArtistResult[]>(favoriteArtists);
  const [live, setLive] = useState(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let disposed = false;
    let pending = false;
    let hasTopArtists = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      if (disposed || pending || document.hidden) return;
      pending = true;
      void getTopArtists()
        .then(async (result) => {
          if (disposed) return;
          if (!result.length) {
            if (hasTopArtists) return;
            const fallback = await getFavoriteArtists();
            if (!disposed) setArtists(fallback);
            return;
          }
          hasTopArtists = true;
          setArtists((current) =>
            result.map((artist) => ({
              ...artist,
              imageUrl:
                artist.imageUrl ||
                current.find((old) => old.id === artist.id && old.name === artist.name)?.imageUrl,
            })),
          );
          setLive(true);
          if (result.some((artist) => !artist.imageUrl)) {
            void getArtistImages(
              result.filter((artist) => !artist.imageUrl).map(({ id, name }) => ({ id, name })),
            )
              .then((enriched) => {
                if (disposed) return;
                setArtists((current) =>
                  current.map((artist) => {
                    const match = enriched.find(
                      (item) => item.id === artist.id && item.name === artist.name,
                    );
                    return match?.imageUrl ? { ...artist, imageUrl: match.imageUrl } : artist;
                  }),
                );
              })
              .catch(() => {});
          }
        })
        .catch(() => {
          /* Keep the explicitly labelled personal favorites. */
        })
        .finally(() => {
          pending = false;
          if (!disposed && !document.hidden) timer = setTimeout(refresh, 60000);
          if (!disposed) setSettled(true);
        });
    };
    const visibility = () => {
      clearTimeout(timer);
      refresh();
    };
    document.addEventListener("visibilitychange", visibility);
    void refresh();
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  return (
    <div className="now-artists">
      <h3>{!settled ? "Artists" : live ? "My top artists" : "Personal favorites"}</h3>
      {!settled ? (
        <ol aria-label="Loading artists" aria-busy="true">
          {favoriteArtists.map((artist) => (
            <li key={artist.id}>
              <div aria-hidden="true">
                <span className="now-skeleton now-artist-image" />
                <span className="now-skeleton now-artist-loading-name" />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <ol role="list">
          {artists.map((artist) => {
            const initial = artist.name.slice(0, 1);
            const genres = artist.genres.slice(0, 2).join(" / ");
            const content = (
              <>
                <span className="now-artist-image" aria-hidden="true">
                  {artist.imageUrl ? (
                    <NowImage
                      key={artist.imageUrl}
                      src={artist.imageUrl}
                      alt=""
                      fallback={initial}
                      sizes="38px"
                    />
                  ) : (
                    initial
                  )}
                </span>
                <span className="now-artist-name">
                  <strong>{artist.name}</strong>
                  {genres && <small>{genres}</small>}
                </span>
                {artist.spotifyUrl && (
                  <span className="now-artist-arrow" aria-hidden="true">
                    ↗
                  </span>
                )}
              </>
            );
            return (
              <li key={artist.id}>
                {artist.spotifyUrl ? (
                  <a href={artist.spotifyUrl} target="_blank" rel="noopener noreferrer">
                    {content}
                  </a>
                ) : (
                  <div>{content}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
