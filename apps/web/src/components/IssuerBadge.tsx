"use client";

import { safeUrl, truncateAddress } from "../lib/format";

interface IssuerBadgeProps {
  address: string;
  name?: string;
  url?: string;
  verified: boolean;
}

export function IssuerBadge({ address, name, url, verified }: IssuerBadgeProps) {
  const validUrl = safeUrl(url);
  const shortAddr = truncateAddress(address);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {name && <span className="font-semibold text-slate-900">{name}</span>}
      <code title={address} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
        {shortAddr}
      </code>
      {verified ? (
        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900">
          <span aria-hidden="true">✓</span> Verified issuer
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          Unverified
        </span>
      )}
      {validUrl && (
        <a
          href={validUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-xs text-blue-700 underline hover:text-blue-900"
        >
          {validUrl}
        </a>
      )}
    </div>
  );
}
