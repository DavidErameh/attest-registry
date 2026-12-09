import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashBlobIncremental, MAX_HASH_FILE_BYTES } from "../../src/lib/hash/hashFile";

describe("hashBlobIncremental (W-U1, W-U2)", () => {
  it("matches known SHA-256 vectors for empty and 'abc'", async () => {
    expect(await hashBlobIncremental(new Blob([]))).toBe(
      "0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(await hashBlobIncremental(new Blob(["abc"]))).toBe(
      "0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("matches Node crypto across 4 MiB chunk boundaries", async () => {
    const sizes = [4 * 1024 * 1024 - 1, 4 * 1024 * 1024, 4 * 1024 * 1024 + 1];
    for (const size of sizes) {
      const buf = new Uint8Array(size);
      buf[0] = 0xab;
      buf[size - 1] = 0xcd;
      const expected = `0x${createHash("sha256").update(buf).digest("hex")}`;
      const actual = await hashBlobIncremental(new Blob([buf]));
      expect(actual).toBe(expected);
    }
  });

  it("rejects files over 500 MiB", async () => {
    const fakeLarge = { size: MAX_HASH_FILE_BYTES + 1 } as Blob;
    await expect(hashBlobIncremental(fakeLarge)).rejects.toThrow(/500 MiB/);
  });
});
