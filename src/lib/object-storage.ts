/**
 * Pure helpers for stored uploads. Keys look like "<tenantId>/<uuid>" and never
 * contain user input; both storage backends (disk and S3) accept only such keys.
 */

const STORAGE_KEY = /^[0-9a-f-]{36}\/[0-9a-f-]{36}$/;

export function isStorageKey(key: string): boolean {
  return STORAGE_KEY.test(key);
}

export function assertStorageKey(key: string): void {
  if (!isStorageKey(key)) throw new Error("Bad storage key");
}

/**
 * Path-style object URL: <endpoint>/<bucket>/<key>. Path style works on Backblaze B2,
 * Cloudflare R2, Supabase Storage, MinIO and AWS S3 alike.
 */
export function objectUrl(endpoint: string, bucket: string, key: string): string {
  assertStorageKey(key);
  const base = endpoint.replace(/\/+$/, "");
  return `${base}/${encodeURIComponent(bucket)}/${key}`;
}

export interface S3Settings {
  S3_ENDPOINT?: string | undefined;
  S3_BUCKET: string;
  S3_ACCESS_KEY_ID: string;
  S3_SECRET_ACCESS_KEY: string;
}

/** Names of the S3 settings still missing when FILE_STORAGE=s3 (empty = complete). */
export function missingS3Settings(env: S3Settings): string[] {
  const missing: string[] = [];
  if (!env.S3_ENDPOINT) missing.push("S3_ENDPOINT");
  if (!env.S3_BUCKET) missing.push("S3_BUCKET");
  if (!env.S3_ACCESS_KEY_ID) missing.push("S3_ACCESS_KEY_ID");
  if (!env.S3_SECRET_ACCESS_KEY) missing.push("S3_SECRET_ACCESS_KEY");
  return missing;
}
