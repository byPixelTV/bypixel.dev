import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/session";
import { spotify } from "@/lib/spotify-token";
import { spotifyScopes } from "@/lib/spotify-connection";
import { resetSpotifyCache } from "@/lib/spotify-fetch";
import { callbackPath, cookieName, cookieOptions, oauthState, siteOrigin } from "./oauth";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  const session = await getServerSession();
  if (!session?.user.admin) {
    return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  }
  try {
    return json(await spotify.status());
  } catch {
    return json(null, 503);
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  const origin = siteOrigin(request);
  if (!session?.user.admin || !origin || request.headers.get("origin") !== origin) {
    return json({ error: "Sign in as an admin on bypixel.dev to continue." }, 403);
  }

  const action = request.headers.get("X-Spotify-Action");
  try {
    if (action === "connect") {
      if (origin === "http://localhost:3000") {
        return json(
          { error: "Spotify requires a loopback IP. Sign in at http://127.0.0.1:3000/admin." },
          400,
        );
      }
      const clientId = process.env.SPOTIFY_CLIENT_ID;
      if (!clientId || !process.env.SPOTIFY_CLIENT_SECRET || !process.env.BETTER_AUTH_SECRET) {
        return json({ error: "Missing Spotify client credentials or Better Auth secret." }, 503);
      }
      const nonce = randomBytes(32).toString("base64url");
      const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: origin + callbackPath,
        scope: spotifyScopes.join(" "),
        state: oauthState(nonce, session.session.token),
        show_dialog: "true",
      });
      const response = json({ url: "https://accounts.spotify.com/authorize?" + params });
      response.cookies.set(cookieName, nonce, { ...cookieOptions, maxAge: 600 });
      return response;
    }
    if (action === "disconnect") {
      await spotify.disconnect();
      resetSpotifyCache();
      return json({ message: "Spotify disconnected from this site." });
    }
    if (action === "test") {
      const result = await spotify.test();
      if (result.status !== 200) {
        return json({ error: "Spotify API returned HTTP " + result.status + "." }, 502);
      }
      return json({
        message: result.account
          ? "Connected as " + result.account + "."
          : "Spotify API is reachable.",
      });
    }
    return json({ error: "Unknown action." }, 400);
  } catch {
    return json(
      { error: "Could not complete the request. Check the connection and try again." },
      503,
    );
  }
}
