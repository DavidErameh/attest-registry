import { describe, expect, it, vi } from "vitest";
import { verifyHash } from "../../src/lib/registry/read";
import { hashBlobIncremental } from "../../src/lib/hash/hashFile";

describe("Verify privacy (W-U5)", () => {
  it("never sends file bytes over the network during verify", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const secretFile = new Blob(["top-secret-file-bytes-never-upload"]);
    const digest = await hashBlobIncremental(secretFile);

    const mockClient = {
      readContract: vi.fn(async () => 0n),
      multicall: vi.fn(),
    } as never;

    const res = await verifyHash(
      digest,
      mockClient,
      "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    );
    expect(res.kind).toBe("not_registered");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
