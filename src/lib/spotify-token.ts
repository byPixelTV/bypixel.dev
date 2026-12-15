import "server-only";
import { db } from "@/lib/mongo";
import { createSpotifyConnection } from "@/lib/spotify-connection";

export const spotify = createSpotifyConnection(db);
