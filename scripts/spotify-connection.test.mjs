import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { MongoClient } from "mongodb";
import { createSpotifyConnection } from "../src/lib/spotify-connection.ts";

const uri = process.env.MONGODB_TEST_URI;

test(
  "Spotify authorization lifecycle",
  { skip: !uri && "Set MONGODB_TEST_URI to run" },
  async (t) => {
    const client = new MongoClient(uri);
    const db = client.db("spotify_test_" + randomUUID());
    t.after(async () => {
      try {
        await db.dropDatabase();
      } finally {
        await client.close();
      }
    });
    const records = db.collection("integrations");
    const spotify = createSpotifyConnection(db);
    Object.assign(process.env, {
      SPOTIFY_CLIENT_ID: "test-client",
      SPOTIFY_CLIENT_SECRET: randomUUID(),
      SPOTIFY_REFRESH_TOKEN: "legacy-refresh",
      BETTER_AUTH_SECRET: randomUUID(),
    });

    const day = 86_400_000;
    const requests = [];
    let respond;
    let profileRequests = 0;
    t.mock.method(globalThis, "fetch", async (url, init) => {
      if (url === "https://api.spotify.com/v1/me") {
        profileRequests++;
        return Response.json({ display_name: "Test listener" });
      }
      assert.equal(url, "https://accounts.spotify.com/api/token");
      requests.push(Object.fromEntries(init.body));
      return respond();
    });
    const success = (access_token, refresh_token) =>
      Response.json({ access_token, refresh_token, expires_in: 3600 });

    assert.equal((await spotify.status()).daysLeft, null);
    assert.equal((await spotify.status()).warn, true);
    respond = () => success("access-one", "rotated-token");
    assert.deepEqual(await Promise.all([spotify.accessToken(), spotify.accessToken()]), [
      "access-one",
      "access-one",
    ]);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].refresh_token, "legacy-refresh");
    assert.doesNotMatch(JSON.stringify(await records.findOne()), /access-one|rotated-token/);
    assert.doesNotMatch(
      JSON.stringify(await spotify.status()),
      /credentials|access-one|rotated-token/,
    );

    respond = () => success("access-two");
    assert.equal(await createSpotifyConnection(db).accessToken("access-one"), "access-two");
    assert.equal(requests.at(-1).refresh_token, "rotated-token");
    respond = () => success("access-three");
    await spotify.accessToken("access-two");
    assert.equal(requests.at(-1).refresh_token, "rotated-token");

    respond = () => success("authorized-access", "authorized-refresh");
    await spotify.connect("code", "https://example.org/callback");
    const status = await spotify.status();
    assert.equal(status.daysLeft, 180);
    assert.equal(status.warn, false);
    assert.equal(status.account, "Test listener");
    const sent = [];
    const send = async (token) => {
      sent.push(token);
      return new Response(null, { status: sent.length === 2 ? 401 : 204 });
    };
    assert.equal((await spotify.withAccessToken(send)).status, 204);
    assert.equal(requests.at(-1).grant_type, "authorization_code");
    respond = () => success("replacement-access");
    assert.equal((await spotify.withAccessToken(send)).status, 204);
    assert.deepEqual(sent, ["authorized-access", "authorized-access", "replacement-access"]);
    assert.equal(profileRequests, 1);
    assert.equal(requests.at(-1).refresh_token, "authorized-refresh");
    assert.equal((await spotify.status()).expiresAt, status.expiresAt);
    for (const days of [15, 14, 1, 0]) {
      const authorizedAt = Date.now() - (180 - days) * day;
      await records.updateOne({}, { $set: { authorizedAt } });
      const check = await spotify.status();
      assert.equal(check.warn, days <= 14);
      assert.equal(check.daysLeft, days);
    }
    respond = () => new Response(null, { status: 429, headers: { "Retry-After": "120" } });
    await assert.rejects(spotify.accessToken("replacement-access"), /429/);
    assert.equal((await spotify.status()).state, "connected");
    assert.ok((await records.findOne()).busyUntil > Date.now() + 110000);
    await assert.rejects(spotify.accessToken("replacement-access"), /cooling down/);
    await records.updateOne({}, { $unset: { busyUntil: "" } });
    respond = () => Response.json({ error: "invalid_grant" }, { status: 400 });
    await assert.rejects(spotify.accessToken("replacement-access"));
    assert.equal((await spotify.status()).state, "invalid");
    assert.equal((await spotify.status()).warn, true);
    assert.equal((await records.findOne()).credentials, undefined);
    await assert.rejects(spotify.accessToken(), /needs authorization/);

    respond = () => success("new-access", "new-refresh");
    await spotify.connect("new-code", "https://example.org/callback");
    respond = async () => {
      await spotify.disconnect();
      return success("late-response", "late-refresh");
    };
    await assert.rejects(spotify.accessToken("new-access"), /connection changed/);
    assert.equal((await spotify.status()).state, "disconnected");
    assert.equal((await spotify.status()).warn, false);
    await assert.rejects(spotify.accessToken(), /needs authorization/);
  },
);
