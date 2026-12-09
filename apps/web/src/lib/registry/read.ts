import { BaseError, ContractFunctionRevertedError, decodeErrorResult, type Address, type Hex, type PublicClient } from "viem";
import { attestationRegistryAbi } from "../../generated";
import { getConfig } from "../config";
import { cidBytesToString } from "./cid";
import { getPublicClient } from "./client";
import { deriveStatus, sortAttestations, type AttestationStatus } from "./status";

export interface AttestationItem {
  id: bigint;
  issuer: Address;
  timestamp: bigint;
  revokedAt: bigint;
  contentHash: Hex;
  supersedes: bigint;
  supersededBy: bigint;
  cidBytes: Hex;
  cid: string | null;
  status: AttestationStatus;
  issuerName: string;
  issuerUrl: string;
  verifiedIssuer: boolean;
}

export type VerifyResult =
  | { kind: "not_registered"; totalCount: 0 }
  | { kind: "registered"; totalCount: number; items: AttestationItem[]; truncated: boolean };

const MAX_VERIFY_IDS = 200;
const PAGE_SIZE = 50n;

export async function verifyHash(
  hash: Hex,
  client: PublicClient = getPublicClient(),
  registryAddress: Address = getConfig().registryAddress,
): Promise<VerifyResult> {
  const total = await client.readContract({
    address: registryAddress,
    abi: attestationRegistryAbi,
    functionName: "idsByHashCount",
    args: [hash],
  });

  if (total === 0n) {
    return { kind: "not_registered", totalCount: 0 };
  }

  const cap = total > BigInt(MAX_VERIFY_IDS) ? BigInt(MAX_VERIFY_IDS) : total;
  const ids: bigint[] = [];
  for (let offset = 0n; offset < cap; offset += PAGE_SIZE) {
    const slice = await client.readContract({
      address: registryAddress,
      abi: attestationRegistryAbi,
      functionName: "idsByHash",
      args: [hash, offset, PAGE_SIZE],
    });
    ids.push(...slice);
  }

  const rawAtts = await client.multicall({
    allowFailure: false,
    contracts: ids.map((id) => ({
      address: registryAddress,
      abi: attestationRegistryAbi,
      functionName: "getAttestation" as const,
      args: [id] as const,
    })),
  });

  const uniqueIssuers = Array.from(new Set(rawAtts.map((a) => a.issuer)));
  const [profiles, verifiedFlags] = await Promise.all([
    client.multicall({
      allowFailure: false,
      contracts: uniqueIssuers.map((addr) => ({
        address: registryAddress,
        abi: attestationRegistryAbi,
        functionName: "profileOf" as const,
        args: [addr] as const,
      })),
    }),
    client.multicall({
      allowFailure: false,
      contracts: uniqueIssuers.map((addr) => ({
        address: registryAddress,
        abi: attestationRegistryAbi,
        functionName: "isVerifiedIssuer" as const,
        args: [addr] as const,
      })),
    }),
  ]);

  const issuerMeta = new Map<Address, { name: string; url: string; verified: boolean }>();
  uniqueIssuers.forEach((addr, idx) => {
    issuerMeta.set(addr, {
      name: profiles[idx]?.name ?? "",
      url: profiles[idx]?.url ?? "",
      verified: Boolean(verifiedFlags[idx]),
    });
  });

  const items: AttestationItem[] = rawAtts.map((a, idx) => {
    const meta = issuerMeta.get(a.issuer) ?? { name: "", url: "", verified: false };
    return {
      id: ids[idx],
      issuer: a.issuer,
      timestamp: a.timestamp,
      revokedAt: a.revokedAt,
      contentHash: a.contentHash,
      supersedes: a.supersedes,
      supersededBy: a.supersededBy,
      cidBytes: a.cid,
      cid: cidBytesToString(a.cid),
      status: deriveStatus(a),
      issuerName: meta.name,
      issuerUrl: meta.url,
      verifiedIssuer: meta.verified,
    };
  });

  return {
    kind: "registered",
    totalCount: Number(total),
    items: sortAttestations(items),
    truncated: total > BigInt(MAX_VERIFY_IDS),
  };
}

export async function getAttestationById(
  id: bigint,
  client: PublicClient = getPublicClient(),
  registryAddress: Address = getConfig().registryAddress,
): Promise<AttestationItem> {
  const a = await client.readContract({
    address: registryAddress,
    abi: attestationRegistryAbi,
    functionName: "getAttestation",
    args: [id],
  });
  const [profile, verified] = await Promise.all([
    client.readContract({
      address: registryAddress,
      abi: attestationRegistryAbi,
      functionName: "profileOf",
      args: [a.issuer],
    }),
    client.readContract({
      address: registryAddress,
      abi: attestationRegistryAbi,
      functionName: "isVerifiedIssuer",
      args: [a.issuer],
    }),
  ]);
  return {
    id,
    issuer: a.issuer,
    timestamp: a.timestamp,
    revokedAt: a.revokedAt,
    contentHash: a.contentHash,
    supersedes: a.supersedes,
    supersededBy: a.supersededBy,
    cidBytes: a.cid,
    cid: cidBytesToString(a.cid),
    status: deriveStatus(a),
    issuerName: profile.name,
    issuerUrl: profile.url,
    verifiedIssuer: verified,
  };
}

const ERROR_MESSAGES: Record<string, string> = {
  ZeroHash: "File hash cannot be zero.",
  CidTooLong: "IPFS CID exceeds maximum length.",
  NameTooLong: "Display name exceeds 64 bytes.",
  UrlTooLong: "Profile URL exceeds 200 bytes.",
  AlreadyAttested: "You already registered this file.",
  UnknownAttestation: "Attestation not found.",
  NotIssuer: "Only the original issuer can perform this action.",
  AlreadyRevoked: "This attestation is already revoked.",
  AlreadySuperseded: "This attestation has already been superseded.",
  InvalidSupersede: "Target attestation cannot be superseded.",
  PageTooLarge: "Requested page size is too large.",
};

export function decodeContractError(err: unknown): string {
  if (err instanceof BaseError) {
    const msg = err.shortMessage || err.message;
    if (/user rejected|user denied/i.test(msg)) {
      return "Transaction rejected in wallet.";
    }
    if (/insufficient funds/i.test(msg)) {
      return "Insufficient funds for gas.";
    }
    const revertErr = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revertErr instanceof ContractFunctionRevertedError && revertErr.data?.errorName) {
      return ERROR_MESSAGES[revertErr.data.errorName] ?? `Contract reverted: ${revertErr.data.errorName}`;
    }
  }
  if (err && typeof err === "object" && "data" in err && typeof (err as { data: unknown }).data === "string") {
    try {
      const decoded = decodeErrorResult({
        abi: attestationRegistryAbi,
        data: (err as { data: Hex }).data,
      });
      return ERROR_MESSAGES[decoded.errorName] ?? `Contract reverted: ${decoded.errorName}`;
    } catch {
      // fall through
    }
  }
  return "Transaction failed. Please try again.";
}
