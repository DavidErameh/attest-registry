"use client";

import Link from "next/link";
import { formatDate, truncateAddress } from "../lib/format";
import type { AttestationItem } from "../lib/registry/read";
import { IssuerBadge } from "./IssuerBadge";
import { StatusBadge } from "./StatusBadge";

interface AttestationCardProps {
  item: AttestationItem;
}

export function AttestationCard({ item }: AttestationCardProps) {
  const dateStr = formatDate(item.timestamp);

  let headline = "Registered by an unverified issuer";
  let subtext = `This file's fingerprint was registered by ${truncateAddress(item.issuer)}. Anyone can register files; check that you trust this issuer.`;
  if (item.status === "revoked") {
    headline = "Revoked by the issuer";
    subtext = `Revoked on ${formatDate(item.revokedAt)}.`;
  } else if (item.status === "superseded") {
    headline = "Superseded by a newer version";
    subtext = `Replaced by attestation #${item.supersededBy.toString()}.`;
  } else if (item.verifiedIssuer) {
    headline = "Verified: matches a registered file";
    subtext = `Registered by ${item.issuerName || truncateAddress(item.issuer)} (verified issuer) on ${dateStr}.`;
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <StatusBadge status={item.status} verifiedIssuer={item.verifiedIssuer} />
          <h3 className="mt-2 text-base font-semibold text-slate-900">{headline}</h3>
          <p className="mt-1 text-sm text-slate-700">{subtext}</p>
        </div>
        <Link
          href={`/a/${item.id.toString()}`}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          Details #{item.id.toString()}
        </Link>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <IssuerBadge
          address={item.issuer}
          name={item.issuerName}
          url={item.issuerUrl}
          verified={item.verifiedIssuer}
        />
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-2">
        <div>
          <dt className="font-medium text-slate-500">Registered</dt>
          <dd>{dateStr}</dd>
        </div>
        {item.cid && (
          <div>
            <dt className="font-medium text-slate-500">IPFS CID</dt>
            <dd className="truncate font-mono">{item.cid}</dd>
          </div>
        )}
        {item.status === "superseded" && item.supersededBy !== 0n && (
          <div>
            <dt className="font-medium text-slate-500">Superseded by</dt>
            <dd>
              <Link href={`/a/${item.supersededBy.toString()}`} className="text-blue-700 underline">
                #{item.supersededBy.toString()}
              </Link>
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
}
