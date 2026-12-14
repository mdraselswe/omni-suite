# 14. Free hosting on Render, and uploads in an S3-compatible bucket

## Decision

- Uploads have two backends, chosen by `FILE_STORAGE` (`src/server/storage.ts`):
  - `disk` (default): `FILE_STORAGE_DIR` on the server, as before (one VPS, `docs/deployment.md`).
  - `s3`: any S3-compatible bucket over path-style URLs (`<S3_ENDPOINT>/<S3_BUCKET>/<key>`), signed with SigV4 by `aws4fetch`: Neon Object storage, Backblaze B2, Cloudflare R2, Supabase Storage, MinIO.
- Keys stay `<tenantId>/<uuid>` and are checked before every call on both backends (`src/lib/object-storage.ts`). Downloads stream from either backend.
- The server refuses to start when `FILE_STORAGE=s3` and an `S3_*` value is missing.
- A second, free deployment path: `render.yaml` (Render free web service, Singapore) + Neon free Postgres + a bucket. Step by step in Bangla: `docs/deploy-render-bn.md`. The VPS path stays the full-featured one.

## Why

The owners want to run OmniSuite without paying and without giving a card, and accept that it sleeps when idle. Render's free plan has no persistent disk: anything written to it is lost on restart or spin-down, so uploads must live outside the server. `aws4fetch` is a small fetch-based signer with no dependencies, so the bucket backend adds little to the image.

## Trade-offs of the free path

- The service sleeps after 15 minutes without traffic and takes about a minute to wake; background jobs run only while it is awake.
- 512 MB of RAM, Neon's free storage and compute limits, and the bucket's free quota.
- Tenant custom domains need Caddy's on-demand TLS (VPS); on Render each one is added by hand.
- Render's free plan blocks SMTP ports 25, 465 and 587: mail goes through a provider's alternative port (Brevo 2525).
- Neon's free plan keeps only a short restore window: keep the Google Sheets/Drive backups (ADR 0007) on and take a manual `pg_dump` now and then.
