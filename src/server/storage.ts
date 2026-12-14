import "server-only";
import { AwsClient } from "aws4fetch";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { serverEnv } from "@/config/env";
import { uuidv7 } from "@/lib/ids";
import { assertStorageKey, objectUrl } from "@/lib/object-storage";

/**
 * Upload storage. FILE_STORAGE=disk keeps files in FILE_STORAGE_DIR (one VPS, backed up
 * with the server); FILE_STORAGE=s3 keeps them in an S3-compatible bucket (hosts whose
 * disk is wiped on restart). Keys look like "<tenantId>/<uuid>" and never contain user input.
 */

export interface StoredFile {
  stream: ReadableStream<Uint8Array>;
  size: number;
}

interface Backend {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Buffer>;
  open(key: string): Promise<StoredFile | null>;
  remove(key: string): Promise<void>;
}

// --- disk ---

function diskRoot(): string {
  // Runtime data folder: keep it out of build tracing.
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), serverEnv().FILE_STORAGE_DIR);
}

function diskPath(key: string): string {
  assertStorageKey(key);
  const root = diskRoot();
  const full = path.resolve(/* turbopackIgnore: true */ root, key);
  if (!full.startsWith(root + path.sep)) throw new Error("Bad storage key");
  return full;
}

const disk: Backend = {
  async put(key, data) {
    const full = diskPath(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data);
  },
  get: (key) => readFile(diskPath(key)),
  async open(key) {
    const full = diskPath(key);
    let size: number;
    try {
      const info = await stat(full);
      if (!info.isFile()) return null;
      size = info.size;
    } catch {
      return null;
    }
    // Node's web stream type and the DOM one are the same object at runtime.
    const stream = Readable.toWeb(createReadStream(full)) as unknown as ReadableStream<Uint8Array>;
    return { stream, size };
  },
  async remove(key) {
    await rm(diskPath(key), { force: true });
  },
};

// --- S3-compatible bucket ---

const globalForS3 = globalThis as unknown as { __omnisuiteS3?: AwsClient };

function s3Client(): AwsClient {
  const env = serverEnv();
  globalForS3.__omnisuiteS3 ??= new AwsClient({
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    service: "s3",
    region: env.S3_REGION,
    retries: 2,
  });
  return globalForS3.__omnisuiteS3;
}

function s3Url(key: string): string {
  const env = serverEnv();
  if (!env.S3_ENDPOINT) throw new Error("S3_ENDPOINT is not set");
  return objectUrl(env.S3_ENDPOINT, env.S3_BUCKET, key);
}

async function s3Fail(action: string, response: Response): Promise<never> {
  const detail = (await response.text().catch(() => "")).slice(0, 300);
  throw new Error(`S3 ${action} failed: ${response.status} ${detail}`);
}

const s3: Backend = {
  async put(key, data) {
    const response = await s3Client().fetch(s3Url(key), {
      method: "PUT",
      // fetch wants an ArrayBuffer-backed view; `data` may sit on a SharedArrayBuffer type.
      body: new Uint8Array(data),
      headers: { "content-type": "application/octet-stream" },
    });
    if (!response.ok) await s3Fail("upload", response);
  },
  async get(key) {
    const response = await s3Client().fetch(s3Url(key));
    if (!response.ok) await s3Fail("download", response);
    return Buffer.from(await response.arrayBuffer());
  },
  async open(key) {
    const response = await s3Client().fetch(s3Url(key));
    if (response.status === 404) return null;
    if (!response.ok || !response.body) await s3Fail("download", response);
    const size = Number(response.headers.get("content-length") ?? "0");
    return { stream: response.body as ReadableStream<Uint8Array>, size };
  },
  async remove(key) {
    const response = await s3Client().fetch(s3Url(key), { method: "DELETE" });
    if (!response.ok && response.status !== 404) await s3Fail("delete", response);
  },
};

function backend(): Backend {
  return serverEnv().FILE_STORAGE === "s3" ? s3 : disk;
}

export async function storeFile(tenantId: string, data: Uint8Array): Promise<string> {
  const key = `${tenantId}/${uuidv7()}`;
  await backend().put(key, data);
  return key;
}

export async function loadFile(key: string): Promise<Buffer> {
  return backend().get(key);
}

/** A stream of the stored file and its size, or null when the file is gone. */
export async function openFile(key: string): Promise<StoredFile | null> {
  return backend().open(key);
}

export async function removeFile(key: string): Promise<void> {
  await backend().remove(key);
}
