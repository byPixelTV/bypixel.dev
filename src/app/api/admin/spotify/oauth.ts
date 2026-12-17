import "server-only";
import { createHmac } from "node:crypto";
import { isLocalAuthHost } from "@/lib/auth-host";

export const callbackPath = "/api/admin/spotify/callback";
export const cookieName = "spotify_oauth";
export const cookieOptions = (origin: string) => ({
  path: callbackPath,
  httpOnly: true,
  secure: origin.startsWith("https://"),
  sameSite: "lax" as const,
});

export function siteOrigin(request: Request) {
  const host = request.headers.get("host");
  if (host === "bypixel.dev" || host === "www.bypixel.dev") return "https://" + host;
  if (isLocalAuthHost(host)) return "http://" + host;
  return null;
}

export function oauthState(nonce: string, sessionToken: string) {
  return createHmac("sha256", sessionToken).update(nonce).digest("base64url");
}
