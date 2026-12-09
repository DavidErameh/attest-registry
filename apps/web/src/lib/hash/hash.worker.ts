import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "viem";

const CHUNK_SIZE = 4 * 1024 * 1024; // 4 MiB

export interface HashWorkerRequest {
  file: Blob;
}

export type HashWorkerMessage =
  | { type: "progress"; loaded: number; total: number }
  | { type: "done"; hash: `0x${string}` }
  | { type: "error"; message: string };

self.onmessage = async (ev: MessageEvent<HashWorkerRequest>) => {
  try {
    const file = ev.data.file;
    const total = file.size;
    const hasher = sha256.create();
    let offset = 0;
    let lastEmit = 0;

    while (offset < total) {
      const end = Math.min(offset + CHUNK_SIZE, total);
      const buf = new Uint8Array(await file.slice(offset, end).arrayBuffer());
      hasher.update(buf);
      offset = end;

      const now = Date.now();
      if (now - lastEmit >= 100 || offset === total) {
        lastEmit = now;
        const msg: HashWorkerMessage = { type: "progress", loaded: offset, total };
        self.postMessage(msg);
      }
    }

    const digest = hasher.digest();
    const doneMsg: HashWorkerMessage = { type: "done", hash: bytesToHex(digest) };
    self.postMessage(doneMsg);
  } catch (err) {
    const msg: HashWorkerMessage = {
      type: "error",
      message: err instanceof Error ? err.message : "Hashing failed",
    };
    self.postMessage(msg);
  }
};
