import "server-only";
import { openFile, type StoredFile } from "@/server/storage";

/** A stream of a stored upload (disk or S3, see `@/server/storage`) and its size, or null when it is gone. */
export async function openStoredFile(key: string): Promise<StoredFile | null> {
  return openFile(key);
}
