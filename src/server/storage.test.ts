import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TENANT = "0190f0c2-1111-7000-8000-000000000001";
const KEY = `${TENANT}/0190f0c2-2222-7000-8000-000000000002`;

async function loadS3Storage() {
  vi.resetModules();
  vi.stubEnv("FILE_STORAGE", "s3");
  vi.stubEnv("S3_ENDPOINT", "https://s3.us-east-005.backblazeb2.com");
  vi.stubEnv("S3_REGION", "us-east-005");
  vi.stubEnv("S3_BUCKET", "omni-files");
  vi.stubEnv("S3_ACCESS_KEY_ID", "key-id");
  vi.stubEnv("S3_SECRET_ACCESS_KEY", "secret");
  return import("./storage");
}

describe("S3 storage", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    delete (globalThis as { __omnisuiteS3?: unknown }).__omnisuiteS3;
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  function lastRequest(): Request {
    const call = fetchMock.mock.calls.at(-1);
    if (!call) throw new Error("fetch was not called");
    const [input] = call;
    if (!(input instanceof Request)) throw new Error("expected a signed Request");
    return input;
  }

  it("uploads with a signed PUT to <endpoint>/<bucket>/<key>", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const { storeFile } = await loadS3Storage();
    const key = await storeFile(TENANT, new Uint8Array([1, 2, 3]));
    const request = lastRequest();
    expect(request.method).toBe("PUT");
    expect(request.url).toBe(`https://s3.us-east-005.backblazeb2.com/omni-files/${key}`);
    expect(request.headers.get("authorization")).toMatch(
      /^AWS4-HMAC-SHA256 Credential=key-id\/\d+\/us-east-005\/s3\//,
    );
  });

  it("opens a file as a stream with its size, and returns null when it is gone", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([7, 8]), { status: 200, headers: { "content-length": "2" } }),
    );
    const { openFile } = await loadS3Storage();
    const stored = await openFile(KEY);
    expect(stored?.size).toBe(2);
    expect(new Uint8Array(await new Response(stored?.stream).arrayBuffer())).toEqual(new Uint8Array([7, 8]));

    fetchMock.mockResolvedValueOnce(new Response("NoSuchKey", { status: 404 }));
    expect(await openFile(KEY)).toBeNull();
  });

  it("treats a missing file as deleted and reports other errors", async () => {
    const { removeFile, storeFile } = await loadS3Storage();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(removeFile(KEY)).resolves.toBeUndefined();
    expect(lastRequest().method).toBe("DELETE");

    fetchMock.mockResolvedValueOnce(new Response("AccessDenied", { status: 403 }));
    await expect(storeFile(TENANT, new Uint8Array([1]))).rejects.toThrow(
      "S3 upload failed: 403 AccessDenied",
    );
  });

  it("refuses keys that are not <tenant>/<uuid>", async () => {
    const { openFile } = await loadS3Storage();
    await expect(openFile("../secret")).rejects.toThrow("Bad storage key");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
