"use client";

import type { AttestationStatus } from "../lib/registry/status";

interface StatusBadgeProps {
  status: AttestationStatus | "not_registered";
  verifiedIssuer?: boolean;
}

export function StatusBadge({ status, verifiedIssuer = false }: StatusBadgeProps) {
  if (status === "not_registered") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
        <span aria-hidden="true">○</span>
        <span>Not registered</span>
      </span>
    );
  }
  if (status === "revoked") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800">
        <span aria-hidden="true">✕</span>
        <span>Revoked</span>
      </span>
    );
  }
  if (status === "superseded") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
        <span aria-hidden="true">↻</span>
        <span>Superseded</span>
      </span>
    );
  }
  if (verifiedIssuer) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
        <span aria-hidden="true">✓</span>
        <span>Verified</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
      <span aria-hidden="true">!</span>
      <span>Unverified issuer</span>
    </span>
  );
}
