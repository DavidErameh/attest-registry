import { z } from "zod";
import { getConfig } from "../config";

export const issuerProfileSchema = z.object({
  name: z.string(),
  url: z.string(),
  verified: z.boolean(),
});

export const attestationOutSchema = z.object({
  chainId: z.number(),
  id: z.string(),
  issuer: z.string(),
  issuerProfile: issuerProfileSchema,
  contentHash: z.string(),
  cid: z.string().nullable(),
  status: z.enum(["active", "revoked", "superseded"]),
  supersedes: z.string().nullable(),
  supersededBy: z.string().nullable(),
  createdAt: z.string(),
  createdBlock: z.number(),
  txHash: z.string(),
  revokedAt: z.string().nullable(),
  revokeReasonCid: z.string().nullable(),
});

export const attestationListSchema = z.object({
  items: z.array(attestationOutSchema),
  nextBeforeId: z.string().nullable(),
});

export const issuerDetailSchema = z.object({
  address: z.string(),
  name: z.string(),
  url: z.string(),
  verified: z.boolean(),
  totals: z.object({
    attested: z.number(),
    active: z.number(),
    revoked: z.number(),
  }),
});

export type ApiAttestation = z.infer<typeof attestationOutSchema>;
export type ApiAttestationList = z.infer<typeof attestationListSchema>;
export type ApiIssuerDetail = z.infer<typeof issuerDetailSchema>;

export async function fetchAttestations(
  params: { issuer?: string; status?: string; limit?: number; beforeId?: string },
  baseUrl: string = getConfig().apiUrl,
): Promise<ApiAttestationList> {
  const qs = new URLSearchParams();
  if (params.issuer) qs.set("issuer", params.issuer);
  if (params.status) qs.set("status", params.status);
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.beforeId) qs.set("beforeId", params.beforeId);

  const res = await fetch(`${baseUrl}/v1/attestations?${qs.toString()}`);
  if (!res.ok) throw new Error(`API returned ${res.status}`);
  return attestationListSchema.parse(await res.json());
}

export async function fetchIssuerDetail(
  address: string,
  baseUrl: string = getConfig().apiUrl,
): Promise<ApiIssuerDetail> {
  const res = await fetch(`${baseUrl}/v1/issuers/${address}`);
  if (!res.ok) throw new Error(`API returned ${res.status}`);
  return issuerDetailSchema.parse(await res.json());
}
