"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IssuerBadge } from "../../components/IssuerBadge";
import { StatusBadge } from "../../components/StatusBadge";
import { fetchAttestations, type ApiAttestation } from "../../lib/api/client";
import { formatDate } from "../../lib/format";

export default function ExplorePage() {
  const [items, setItems] = useState<ApiAttestation[]>([]);
  const [nextBeforeId, setNextBeforeId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  async function load(beforeId?: string, status = statusFilter) {
    setLoading(true);
    setOffline(false);
    try {
      const res = await fetchAttestations({
        limit: 20,
        beforeId,
        status: status || undefined,
      });
      setItems((prev) => (beforeId ? [...prev, ...res.items] : res.items));
      setNextBeforeId(res.nextBeforeId);
    } catch {
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetchAttestations({ limit: 20, status: statusFilter || undefined })
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setNextBeforeId(res.nextBeforeId);
        setOffline(false);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setOffline(true);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Explore attestations</h1>
          <p className="text-sm text-slate-600">Recent on-chain registrations indexed from logs.</p>
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="superseded">Superseded</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      {offline && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The indexer API is offline.{" "}
          <Link href="/" className="font-semibold underline">
            Direct file verification
          </Link>{" "}
          still works without the backend.
        </div>
      )}

      {!offline && items.length === 0 && !loading && (
        <p className="text-sm text-slate-600">No attestations indexed yet.</p>
      )}

      <div className="space-y-3">
        {items.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link href={`/a/${item.id}`} className="font-semibold text-slate-900 underline">
                  #{item.id}
                </Link>
                <StatusBadge status={item.status} verifiedIssuer={item.issuerProfile.verified} />
              </div>
              <span className="text-xs text-slate-500">{formatDate(item.createdAt)}</span>
            </div>
            <IssuerBadge
              address={item.issuer}
              name={item.issuerProfile.name}
              url={item.issuerProfile.url}
              verified={item.issuerProfile.verified}
            />
            <p className="break-all font-mono text-xs text-slate-600">{item.contentHash}</p>
          </article>
        ))}
      </div>

      {loading && <p className="text-sm text-slate-600">Loading…</p>}

      {nextBeforeId && !loading && (
        <button
          type="button"
          onClick={() => void load(nextBeforeId)}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Load more
        </button>
      )}
    </div>
  );
}
