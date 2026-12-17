This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Admin and Spotify

New Discord sign-ins expire 180 days after login. Activity does not extend the
session. Existing sessions keep their original expiry.

1. Keep `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `BETTER_AUTH_SECRET` and
   `MONGODB_URI` in the server environment. All instances sharing a database
   must use the same auth secret. Changing it requires reconnecting Spotify.
2. Register `https://bypixel.dev/api/admin/spotify/callback` in the
   [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
   Register the corresponding `www` URL too if you use that host.
3. Sign in at `/admin` and choose **Connect Spotify** or **Reconnect Spotify**.
   The site requests playback, listening history and top artists. The connection
   test uses the same playback endpoint and rate limits as the widget. No active
   playback (HTTP 204) also confirms access. The profile lookup is optional.

For development, register `http://127.0.0.1:3000/api/admin/spotify/callback`.
Sign in on that same host and register the Discord callback at
`http://127.0.0.1:3000/api/auth/callback/discord`. Spotify
[does not accept localhost](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri).
Use a separate MongoDB database server and Spotify app for development.

The server stores encrypted credentials in `blog.integrations`. A legacy
`SPOTIFY_REFRESH_TOKEN` is imported on first use when no record exists.
Reconnect once to establish the authorization date, then remove the obsolete
environment token. Spotify's [180-day authorization period](https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens)
starts at consent. Automatic access token updates do not reset it. Signed-in
admins see a reminder during the last 14 days and when access is lost.

Signed-in admins can preview the homepage banner using `/?spotifyPreview=14`,
`/?spotifyPreview=1` or `/?spotifyPreview=0` (expired). Open `/` to return to
the actual status. The preview only changes the displayed message.

**Disconnect** removes the site's stored credentials and disables the import.
To revoke access at Spotify as well, remove the app in your Spotify account.

Run `node --test scripts/spotify-connection.test.mjs` with `MONGODB_TEST_URI`
pointing to a test server. It creates and removes a unique test database and
simulates Spotify responses.

## Spotify diagnostics

Run `npm run spotify:check` locally, or `npm run spotify:check -- --production`
inside the deployed server/container with its production environment variables.
The production flag selects Next.js production environment files; it does not
connect to your deployed server from your local machine.

The command uses the same MongoDB token store as the site, refreshing only
when needed. It bypasses the widget cache and makes one currently-playing
and one recently-played request. It prints the API status and
track details, never credentials, and stops immediately on HTTP 429. Do not run
it again until `Retry-After` has elapsed.

- HTTP 429: rate/quota limit; `Retry-After` is the wait in seconds.
  `QUOTA_EXCEEDED` indicates a Spotify development quota restriction.
- HTTP 200: compare the API track ID/title with the widget. A successful history
  request alone does not prove that the current-playback endpoint works.
- HTTP 204: Spotify returned no current playback.
- HTTP 401/403: authentication or access failure, not proof of a rate limit.

In hosting logs, search for `[Spotify]`. Web API errors include endpoint and HTTP
status; 429 entries include cooldown expiry. A successful browser Server Action
response does not imply a successful upstream Spotify request. Cache and cooldown
state are in memory per server process, not shared across deployment instances.

Set `LASTFM_USERNAME` to enable the live fallback through the
[Tools 4 Music Last.fm widget](https://tools4music.com/tools/lastfm-widget).
The server sends the public username and uses the returned track when it is
marked as currently playing. Spotify history remains available when the widget
has no live track or is unavailable.
