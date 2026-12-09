import { describe, expect, it } from "vitest";
import { parseConfig } from "../../src/lib/config";
import { formatBytes, formatDate, safeUrl, truncateAddress } from "../../src/lib/format";
import { attestationOutSchema } from "../../src/lib/api/client";
import { cidBytesToString, cidStringToBytes } from "../../src/lib/registry/cid";
import { decodeContractError } from "../../src/lib/registry/read";
import { deriveStatus, sortAttestations } from "../../src/lib/registry/status";

describe("registry & utils (W-U3..W-U11)", () => {
  it("W-U3: derives status with revoked > superseded > active", () => {
    expect(deriveStatus({ revokedAt: 0n, supersededBy: 0n })).toBe("active");
    expect(deriveStatus({ revokedAt: 0n, supersededBy: 2n })).toBe("superseded");
    expect(deriveStatus({ revokedAt: 100n, supersededBy: 0n })).toBe("revoked");
    expect(deriveStatus({ revokedAt: 100n, supersededBy: 2n })).toBe("revoked");
  });

  it("W-U4: sorts verified first, then active/superseded/revoked, then newest", () => {
    const sorted = sortAttestations([
      { id: 1n, status: "active", verifiedIssuer: false },
      { id: 2n, status: "revoked", verifiedIssuer: true },
      { id: 3n, status: "active", verifiedIssuer: true },
      { id: 4n, status: "active", verifiedIssuer: true },
    ]);
    expect(sorted.map((x) => x.id)).toEqual([4n, 3n, 2n, 1n]);
  });

  it("W-U6: round-trips CIDv0 and CIDv1 and returns null on invalid bytes", () => {
    const v1 = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
    expect(cidBytesToString(cidStringToBytes(v1))).toBe(v1);

    const v0 = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
    expect(cidBytesToString(cidStringToBytes(v0))).toBe(v0);

    expect(cidBytesToString("0x")).toBeNull();
    expect(cidBytesToString("0x0102")).toBeNull();
  });

  it("W-U7: validates config and blocks NEXT_PUBLIC_E2E in production", () => {
    const validEnv = {
      NEXT_PUBLIC_CHAIN_ID: "84532",
      NEXT_PUBLIC_RPC_URL: "https://sepolia.base.org",
      NEXT_PUBLIC_REGISTRY_ADDRESS: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    };
    expect(parseConfig(validEnv, "development").chainId).toBe(84532);

    expect(() =>
      parseConfig({ ...validEnv, NEXT_PUBLIC_E2E: "1" }, "production"),
    ).toThrow(/NEXT_PUBLIC_E2E/);

    expect(() =>
      parseConfig({ ...validEnv, NEXT_PUBLIC_REGISTRY_ADDRESS: "bad" }, "development"),
    ).toThrow();
  });

  it("W-U8: safeUrl allows https only", () => {
    expect(safeUrl("https://acme.edu/path")).toBe("https://acme.edu/path");
    expect(safeUrl("http://acme.edu")).toBeNull();
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,hi")).toBeNull();
    expect(safeUrl("//acme.edu")).toBeNull();
    expect(safeUrl("")).toBeNull();
  });

  it("W-U9: formats addresses, dates, and byte sizes", () => {
    expect(truncateAddress("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266")).toBe("0xf39F...2266");
    expect(formatDate(1_700_000_000)).toContain("2023-11-14");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KiB");
  });

  it("W-U10: decodes unknown errors cleanly", () => {
    expect(decodeContractError(new Error("boom"))).toBe("Transaction failed. Please try again.");
  });

  it("W-U11: zod rejects malformed API payloads", () => {
    expect(() => attestationOutSchema.parse({ id: "1" })).toThrow();
  });
});
