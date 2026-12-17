import { randomUUID } from "node:crypto";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import type { Db } from "mongodb";

const DAY = 86_400_000;
const AUTHORIZATION_DAYS = 180;
const WARNING_DAYS = 14;
const id = "spotify";
export const spotifyScopes = [
  "user-read-currently-playing",
  "user-read-recently-played",
  "user-top-read",
];

interface Connection {
  _id: string;
  revision: string;
  state: "connected" | "disconnected" | "invalid";
  credentials?: string;
  account?: string;
  authorizedAt?: number;
  refreshedAt?: number;
  accessExpiresAt?: number;
  busyUntil?: number;
}

interface Credentials {
  refresh: string;
  access?: string;
}

function encryptionKey() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("Missing BETTER_AUTH_SECRET");
  return "spotify-credentials:" + secret;
}

async function encrypt(tokens: Credentials) {
  return symmetricEncrypt({ key: encryptionKey(), data: JSON.stringify(tokens) });
}

class TokenError extends Error {
  invalid = false;
  retryAfter = 0;
}

export class SpotifyNotConnected extends Error {}

async function exchange(params: Record<string, string>, previous?: string) {
  const { SPOTIFY_CLIENT_ID: client, SPOTIFY_CLIENT_SECRET: secret } = process.env;
  if (!client || !secret) throw new Error("Missing Spotify client configuration");
  const started = Date.now();
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(client + ":" + secret).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new TokenError("Spotify OAuth HTTP " + res.status);
    error.invalid = data?.error === "invalid_grant";
    if (res.status === 429) {
      const seconds = Number(res.headers.get("Retry-After"));
      error.retryAfter = (Number.isFinite(seconds) && seconds > 0 ? seconds : 60) * 1000;
    }
    throw error;
  }
  const access = data?.access_token;
  const refresh = data?.refresh_token ?? previous;
  const lifetime = Number(data?.expires_in);
  if (
    typeof access !== "string" ||
    !access ||
    typeof refresh !== "string" ||
    !refresh ||
    !Number.isFinite(lifetime) ||
    lifetime <= 0
  ) {
    throw new Error("Incomplete Spotify token response");
  }
  return {
    access,
    credentials: await encrypt({ access, refresh }),
    refreshedAt: started,
    accessExpiresAt: started + lifetime * 1000,
  };
}

async function profile(access: string) {
  const res = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: "Bearer " + access },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return { status: res.status };
  const user = await res.json();
  const name = user?.display_name || user?.id;
  return { status: res.status, account: typeof name === "string" ? name : undefined };
}

// Shared by the server and the CLI so diagnostics cannot lose a rotated refresh token.
export function createSpotifyConnection(db: Db) {
  const records = db.collection<Connection>("integrations");

  async function status() {
    const row = await records.findOne({ _id: id }, { projection: { credentials: 0 } });
    const state = row?.state ?? (process.env.SPOTIFY_REFRESH_TOKEN ? "connected" : "disconnected");
    const expiresAt = row?.authorizedAt ? row.authorizedAt + AUTHORIZATION_DAYS * DAY : null;
    const daysLeft =
      expiresAt === null ? null : Math.max(0, Math.ceil((expiresAt - Date.now()) / DAY));
    return {
      state,
      configured: Boolean(
        process.env.SPOTIFY_CLIENT_ID &&
        process.env.SPOTIFY_CLIENT_SECRET &&
        process.env.BETTER_AUTH_SECRET,
      ),
      account: row?.account,
      refreshedAt: row?.refreshedAt,
      accessExpiresAt: row?.accessExpiresAt,
      expiresAt,
      daysLeft,
      warn:
        state === "invalid" ||
        (state === "connected" && (daysLeft === null || daysLeft <= WARNING_DAYS)),
    };
  }

  async function connect(code: string, redirectUri: string) {
    encryptionKey();
    const { access, ...tokens } = await exchange({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    });
    const revision = randomUUID();
    await records.replaceOne(
      { _id: id },
      {
        revision,
        state: "connected",
        authorizedAt: tokens.refreshedAt,
        ...tokens,
      },
      { upsert: true },
    );
    // A profile outage must not discard a valid authorization.
    const user = await profile(access).catch(() => null);
    if (user?.account)
      await records.updateOne({ _id: id, revision }, { $set: { account: user.account } });
  }

  async function disconnect() {
    // Keep a marker so an old environment token cannot silently reconnect the site.
    await records.replaceOne(
      { _id: id },
      {
        revision: randomUUID(),
        state: "disconnected",
      },
      { upsert: true },
    );
  }

  async function readToken(rejected?: string): Promise<string> {
    let row = await records.findOne({ _id: id });
    if (!row && process.env.SPOTIFY_REFRESH_TOKEN) {
      row = await records.findOneAndUpdate(
        { _id: id },
        {
          $setOnInsert: {
            revision: randomUUID(),
            state: "connected",
            credentials: await encrypt({ refresh: process.env.SPOTIFY_REFRESH_TOKEN }),
          },
        },
        { upsert: true, returnDocument: "after" },
      );
    }
    if (!row?.credentials || row.state !== "connected")
      throw new SpotifyNotConnected("Spotify needs authorization");
    const tokens: Credentials = JSON.parse(
      await symmetricDecrypt({
        key: encryptionKey(),
        data: row.credentials,
      }),
    );
    if (
      tokens.access &&
      tokens.access !== rejected &&
      (row.accessExpiresAt ?? 0) > Date.now() + 60000
    ) {
      return tokens.access;
    }

    // Only one server/CLI may trade this refresh token. A reconnect or disconnect
    // replaces the revision, so an older in-flight response cannot overwrite it.
    const revision = randomUUID();
    const lease = await records.updateOne(
      {
        _id: id,
        revision: row.revision,
        $or: [{ busyUntil: { $exists: false } }, { busyUntil: { $lte: Date.now() } }],
      },
      { $set: { revision, busyUntil: Date.now() + 30000 } },
    );
    if (!lease.matchedCount) throw new Error("Spotify refresh in progress or cooling down");
    const filter = { _id: id, revision };
    try {
      const { access, ...next } = await exchange(
        {
          grant_type: "refresh_token",
          refresh_token: tokens.refresh,
        },
        tokens.refresh,
      );
      const saved = await records.updateOne(filter, {
        $set: { ...next, revision: randomUUID() },
        $unset: { busyUntil: "" },
      });
      if (!saved.matchedCount) throw new Error("Spotify connection changed");
      return access;
    } catch (error) {
      if (error instanceof TokenError && error.invalid) {
        await records.replaceOne(filter, { revision: randomUUID(), state: "invalid" });
      } else {
        const delay = error instanceof TokenError ? error.retryAfter : 0;
        await records.updateOne(filter, { $set: { busyUntil: Date.now() + (delay || 15000) } });
      }
      throw error;
    }
  }

  let pending: Promise<string> | undefined;
  async function accessToken(rejected?: string): Promise<string> {
    while (pending) {
      const active = await pending;
      if (active !== rejected) return active;
    }
    pending = readToken(rejected).finally(() => {
      pending = undefined;
    });
    return pending;
  }

  async function withAccessToken(send: (token: string) => Promise<Response>) {
    const token = await accessToken();
    const result = await send(token);
    if (result.status !== 401) return result;
    return send(await accessToken(token));
  }

  return { status, connect, disconnect, accessToken, withAccessToken };
}

type SpotifyConnection = ReturnType<typeof createSpotifyConnection>;
export type SpotifyStatus = Awaited<ReturnType<SpotifyConnection["status"]>>;
