import "server-only";
import { createHmac } from "node:crypto";

export const callbackPath = "/api/admin/spotify/callback";
export const cookieName = "spotify_oauth";
export const cookieOptions = {
  path: callbackPath,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};

export function siteOrigin(request: Request) {
  const host = request.headers.get("host");
  if (host === "bypixel.dev" || host === "www.bypixel.dev") return "https://" + host;
  if (
    process.env.NODE_ENV === "development" &&
    (host === "127.0.0.1:3000" || host === "localhost:3000")
  ) {
    return "http://" + host;
  }
  return null;
}

export function oauthState(nonce: string, sessionToken: string) {
  return createHmac("sha256", sessionToken).update(nonce).digest("base64url");
}
