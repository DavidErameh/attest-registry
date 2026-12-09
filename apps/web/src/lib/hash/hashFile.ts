import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, type Hex } from "viem";
import type { HashWorkerMessage } from "./hash.worker";

export const MAX_HASH_FILE_BYTES = 500 * 1024 * 1024; // 500 MiB
export const HASH_CHUNK_SIZE = 4 * 1024 * 1024; // 4 MiB

export async function hashBlobIncremental(
  file: Blob,
  onProgress?: (loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Hex> {
  if (file.size > MAX_HASH_FILE_BYTES) {
    throw new Error("File exceeds the 500 MiB maximum size limit");
  }
  const hasher = sha256.create();
  const total = file.size;
  let offset = 0;
  let lastEmit = 0;

  while (offset < total) {
    if (signal?.aborted) {
      throw new DOMException("Hashing aborted", "AbortError");
    }
    const end = Math.min(offset + HASH_CHUNK_SIZE, total);
    const buf = new Uint8Array(await file.slice(offset, end).arrayBuffer());
    hasher.update(buf);
    offset = end;

    const now = Date.now();
    if (onProgress && (now - lastEmit >= 100 || offset === total)) {
      lastEmit = now;
      onProgress(offset, total);
    }
  }

  return bytesToHex(hasher.digest());
}

export function hashFile(
  file: Blob,
  onProgress?: (loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Hex> {
  if (file.size > MAX_HASH_FILE_BYTES) {
    return Promise.reject(new Error("File exceeds the 500 MiB maximum size limit"));
  }
  if (signal?.aborted) {
    return Promise.reject(new DOMException("Hashing aborted", "AbortError"));
  }

  if (typeof Worker === "undefined") {
    return hashBlobIncremental(file, onProgress, signal);
  }

  return new Promise<Hex>((resolve, reject) => {
    const worker = new Worker(new URL("./hash.worker.ts", import.meta.url), {
      type: "module",
    });

    const onAbort = () => {
      worker.terminate();
      reject(new DOMException("Hashing aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    worker.onmessage = (ev: MessageEvent<HashWorkerMessage>) => {
      const msg = ev.data;
      if (msg.type === "progress") {
        onProgress?.(msg.loaded, msg.total);
      } else if (msg.type === "done") {
        signal?.removeEventListener("abort", onAbort);
        worker.terminate();
        resolve(msg.hash);
      } else {
        signal?.removeEventListener("abort", onAbort);
        worker.terminate();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (err) => {
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
      reject(new Error(err.message || "Hash worker error"));
    };

    worker.postMessage({ file });
  });
}
