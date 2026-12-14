import { describe, expect, it } from "vitest";
import { isStorageKey, missingS3Settings, objectUrl } from "./object-storage";

const KEY = "0190f0c2-1111-7000-8000-000000000001/0190f0c2-2222-7000-8000-000000000002";

describe("isStorageKey", () => {
  it("accepts <tenant>/<uuid> keys only", () => {
    expect(isStorageKey(KEY)).toBe(true);
    expect(isStorageKey("../etc/passwd")).toBe(false);
    expect(isStorageKey(`${KEY}/x`)).toBe(false);
    expect(isStorageKey("")).toBe(false);
  });
});

describe("objectUrl", () => {
  it("builds a path-style URL and trims trailing slashes", () => {
    expect(objectUrl("https://s3.us-east-005.backblazeb2.com/", "omni-files", KEY)).toBe(
      `https://s3.us-east-005.backblazeb2.com/omni-files/${KEY}`,
    );
  });

  it("keeps an endpoint path (Supabase)", () => {
    expect(objectUrl("https://abc.storage.supabase.co/storage/v1/s3", "files", KEY)).toBe(
      `https://abc.storage.supabase.co/storage/v1/s3/files/${KEY}`,
    );
  });

  it("refuses a bad key", () => {
    expect(() => objectUrl("https://x.test", "b", "a/../b")).toThrow("Bad storage key");
  });
});

describe("missingS3Settings", () => {
  it("lists every empty setting", () => {
    expect(missingS3Settings({ S3_BUCKET: "", S3_ACCESS_KEY_ID: "", S3_SECRET_ACCESS_KEY: "" })).toEqual([
      "S3_ENDPOINT",
      "S3_BUCKET",
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
    ]);
    expect(
      missingS3Settings({
        S3_ENDPOINT: "https://x.test",
        S3_BUCKET: "b",
        S3_ACCESS_KEY_ID: "k",
        S3_SECRET_ACCESS_KEY: "s",
      }),
    ).toEqual([]);
  });
});
