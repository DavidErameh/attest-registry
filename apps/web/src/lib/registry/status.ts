export type AttestationStatus = "active" | "superseded" | "revoked";

export function deriveStatus(a: {
  revokedAt: bigint;
  supersededBy: bigint;
}): AttestationStatus {
  if (a.revokedAt !== 0n) return "revoked";
  if (a.supersededBy !== 0n) return "superseded";
  return "active";
}

const STATUS_RANK: Record<AttestationStatus, number> = {
  active: 0,
  superseded: 1,
  revoked: 2,
};

export interface SortableAttestation {
  id: bigint;
  status: AttestationStatus;
  verifiedIssuer: boolean;
}

export function sortAttestations<T extends SortableAttestation>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.verifiedIssuer !== b.verifiedIssuer) {
      return a.verifiedIssuer ? -1 : 1;
    }
    const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (rankDiff !== 0) return rankDiff;
    if (a.id === b.id) return 0;
    return a.id > b.id ? -1 : 1;
  });
}
