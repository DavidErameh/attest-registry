import type { Address, Hex } from "viem";
import { z } from "zod";
import { getConfig } from "../config";

const nonceSchema = z.object({
  nonce: z.string(),
  expiresAt: z.string(),
});

const verifySchema = z.object({
  token: z.string(),
  address: z.string(),
  expiresAt: z.string(),
});

const pinSchema = z.object({
  cid: z.string(),
  size: z.number(),
  sha256: z.string(),
});

export function buildSiweMessage(params: {
  domain: string;
  address: Address;
  uri: string;
  chainId: number;
  nonce: string;
  issuedAt: string;
}): string {
  return [
    `${params.domain} wants you to sign in with your Ethereum account:`,
    params.address,
    "",
    "Sign in to Attest Registry to pin files to IPFS.",
    "",
    `URI: ${params.uri}`,
    "Version: 1",
    `Chain ID: ${params.chainId}`,
    `Nonce: ${params.nonce}`,
    `Issued At: ${params.issuedAt}`,
  ].join("\n");
}

export async function authenticateSiwe(params: {
  address: Address;
  chainId: number;
  signMessage: (message: string) => Promise<Hex>;
  apiUrl?: string;
}): Promise<string> {
  const apiUrl = params.apiUrl ?? getConfig().apiUrl;
  const nonceRes = await fetch(`${apiUrl}/v1/auth/nonce`, { method: "POST" });
  if (!nonceRes.ok) throw new Error("Failed to obtain SIWE nonce");
  const { nonce } = nonceSchema.parse(await nonceRes.json());

  const domain = typeof window !== "undefined" ? window.location.host : "localhost:3000";
  const uri = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const message = buildSiweMessage({
    domain,
    address: params.address,
    uri,
    chainId: params.chainId,
    nonce,
    issuedAt: new Date().toISOString(),
  });

  const signature = await params.signMessage(message);
  const verifyRes = await fetch(`${apiUrl}/v1/auth/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, signature }),
  });
  if (!verifyRes.ok) throw new Error("SIWE verification failed");
  const { token } = verifySchema.parse(await verifyRes.json());
  return token;
}

export async function pinFileViaProxy(params: {
  file: File;
  expectedSha256: Hex;
  token: string;
  apiUrl?: string;
}): Promise<string> {
  const apiUrl = params.apiUrl ?? getConfig().apiUrl;
  const form = new FormData();
  form.append("file", params.file);

  const res = await fetch(`${apiUrl}/v1/pin`, {
    method: "POST",
    headers: { Authorization: `Bearer ${params.token}` },
    body: form,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Pinning failed (${res.status}): ${text}`);
  }
  const parsed = pinSchema.parse(await res.json());
  if (parsed.sha256.toLowerCase() !== params.expectedSha256.toLowerCase()) {
    throw new Error("Server SHA-256 mismatch after upload; aborting.");
  }
  return parsed.cid;
}
