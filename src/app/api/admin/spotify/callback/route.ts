import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/session";
import { spotify } from "@/lib/spotify-token";
import { resetSpotifyCache } from "@/lib/spotify-fetch";
import { callbackPath, cookieName, cookieOptions, oauthState, siteOrigin } from "../oauth";

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  const origin = siteOrigin(request);
  if (!session?.user.admin || !origin) return new Response(null, { status: 403 });

  const finish = (result: string) => {
    const response = NextResponse.redirect(
      new URL("/admin?spotify=" + result + "#spotify", origin),
      303,
    );
    response.cookies.set(cookieName, "", { ...cookieOptions(origin), maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };

  const nonce = request.cookies.get(cookieName)?.value;
  const params = request.nextUrl.searchParams;
  if (!nonce || params.get("state") !== oauthState(nonce, session.session.token)) {
    return finish("expired");
  }
  const code = params.get("code");
  if (!code || params.has("error")) return finish("cancelled");
  try {
    await spotify.connect(code, origin + callbackPath);
    resetSpotifyCache();
    return finish("connected");
  } catch {
    return finish("failed");
  }
}
