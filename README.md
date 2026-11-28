# Mini Drama — short-form series streaming starter

A Next.js responsive PWA starter for short-form drama discovery, episode playback, a TMDB catalog importer and OpenAI catalog recommendations. The catalog importer intentionally does **not** create video files or provide unlicensed streams: add video URLs you own or are licensed to distribute from `/admin`.

## Run locally

1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor.
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL/keys, TMDB key and OpenAI key. Keep `SUPABASE_SERVICE_ROLE_KEY` and API keys on the server only.
3. Create a user through Supabase Auth, then promote your own profile to admin in the SQL editor: `update public.profiles set role = 'admin' where id = '<auth.users UUID>';`
4. Install and start: `npm install && npm run dev`.
5. Import metadata using `npm run sync:catalog`, or use the admin dashboard (requires `ADMIN_SYNC_SECRET` configured in the server environment and sent from the dashboard).
6. Go to `/admin` to add licensed MP4/HLS episode URLs. Sign in first through Supabase Auth in your app deployment; the app's starter UI expects the session token in local storage under `mini-drama-access-token` (see note below).

## Supabase / access setup

The schema enables RLS and grants public reads only for published catalog rows. The application server uses the service key only after validating the caller's Supabase access token and admin role. Add Supabase Auth sign-in (or your chosen auth UI) before production; this starter intentionally does not ship a fake login or payment processor. Set the bearer token in the browser storage key above after a real Supabase sign-in, or replace that small integration with `@supabase/ssr` cookies.

Coin deductions are performed by an atomic database function. Free episodes are the first three in each season; VIP access is granted by `profiles.vip_until`. Connect a real payment provider and a trusted ad-reward verification callback before selling coins or awarding ad rewards. Never credit coins from a client-side action.

## Routes and files

- `/` home/catalog sections and semantic recommendations.
- `/watch/[seriesId]` vertical swipe player, captions, speed and episode access checks.
- `/admin` protected metadata import and manual episode URL management.
- `/api/ai-recommend`, `/api/ai-translate`, `/api/ai-summarize` server-side OpenAI integration.
- `/api/admin/sync`, `/api/admin/episodes`, `/api/unlock` protected backend routes.
- `scripts/syncCatalog.js` imports TMDB TV metadata and hierarchy. TMDB does not provide licensed playback video.
- `supabase/schema.sql` schema, indexes, policies and atomic unlock function.

TMDB attribution and API terms apply to imported metadata and images. Confirm the catalog's rights and TMDB attribution requirements before public launch. This starter is not a substitute for legal review, production authentication, payment integration, rate limiting, moderation, or video CDN configuration.
