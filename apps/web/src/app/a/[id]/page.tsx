"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { FileDropzone } from "../../../components/FileDropzone";
import { IssuerBadge } from "../../../components/IssuerBadge";
import { StatusBadge } from "../../../components/StatusBadge";
import { getConfig } from "../../../lib/config";
import { formatDate } from "../../../lib/format";
import { hashBlobIncremental, hashFile } from "../../../lib/hash/hashFile";
import { getAttestationById, type AttestationItem } from "../../../lib/registry/read";

const MAX_IPFS_FETCH_BYTES = 50 * 1024 * 1024; // 50 MiB
const IPFS_TIMEOUT_MS = 15_000;

export default function AttestationDetailPage() {
  const params = useParams<{ id: string }>();
  const idStr = params.id;
  const [item, setItem] = useState<AttestationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const [compareResult, setCompareResult] = useState<"match" | "mismatch" | null>(null);
  const [ipfsState, setIpfsState] = useState<string | null>(null);
  const [ipfsMismatch, setIpfsMismatch] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const parsedId = BigInt(idStr);
        const rec = await getAttestationById(parsedId);
        if (!cancelled) setItem(rec);
      } catch {
        if (!cancelled) setError("Attestation not found or RPC unavailable.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [idStr]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    QRCode.toDataURL(`${window.location.origin}/a/${idStr}`, { width: 140, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [idStr]);

  async function onCompareFile(file: File) {
    if (!item) return;
    const h = await hashFile(file);
    setCompareResult(h.toLowerCase() === item.contentHash.toLowerCase() ? "match" : "mismatch");
  }

  async function fetchFromIpfsAndRehash() {
    if (!item?.cid) return;
    setIpfsState("Fetching from IPFS gateways…");
    setIpfsMismatch(false);
    const gateways = getConfig().ipfsGateways;

    for (const gw of gateways) {
      const base = gw.endsWith("/") ? gw : `${gw}/`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), IPFS_TIMEOUT_MS);
      try {
        const res = await fetch(`${base}${item.cid}`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        if (buf.byteLength > MAX_IPFS_FETCH_BYTES) {
          setIpfsState("IPFS file exceeds 50 MiB verification cap.");
          return;
        }
        const fetchedHash = await hashBlobIncremental(new Blob([buf]));
        if (fetchedHash.toLowerCase() === item.contentHash.toLowerCase()) {
          setIpfsState(`Verified: IPFS content matches ${item.contentHash}`);
          setIpfsMismatch(false);
        } else {
          setIpfsState("IPFS content does not match the registered hash");
          setIpfsMismatch(true);
        }
        return;
      } catch {
        clearTimeout(timer);
      }
    }
    setIpfsState("Unable to fetch content from configured IPFS gateways.");
  }

  if (loading) return <p className="text-sm text-slate-600">Loading attestation #{idStr}…</p>;
  if (error || !item) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
        {error ?? "Attestation not found."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-slate-900">Attestation #{item.id.toString()}</h1>
            <StatusBadge status={item.status} verifiedIssuer={item.verifiedIssuer} />
          </div>
          <IssuerBadge
            address={item.issuer}
            name={item.issuerName}
            url={item.issuerUrl}
            verified={item.verifiedIssuer}
          />
          <dl className="grid grid-cols-1 gap-2 pt-2 text-xs text-slate-700">
            <div>
              <dt className="font-semibold text-slate-500">Content SHA-256</dt>
              <dd className="break-all font-mono">{item.contentHash}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Timestamp</dt>
              <dd>{formatDate(item.timestamp)}</dd>
            </div>
            {item.cid && (
              <div>
                <dt className="font-semibold text-slate-500">IPFS CID</dt>
                <dd className="break-all font-mono">{item.cid}</dd>
              </div>
            )}
            {item.supersedes !== 0n && (
              <div>
                <dt className="font-semibold text-slate-500">Supersedes</dt>
                <dd>
                  <Link href={`/a/${item.supersedes.toString()}`} className="text-blue-700 underline">
                    #{item.supersedes.toString()}
                  </Link>
                </dd>
              </div>
            )}
            {item.supersededBy !== 0n && (
              <div>
                <dt className="font-semibold text-slate-500">Superseded by</dt>
                <dd>
                  <Link href={`/a/${item.supersededBy.toString()}`} className="text-blue-700 underline">
                    #{item.supersededBy.toString()}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
        </div>

        {qrDataUrl && (
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt={`QR code for attestation ${idStr}`} className="rounded border border-slate-200" />
            <p className="mt-1 text-[11px] text-slate-500">Shareable link</p>
          </div>
        )}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Compare a local file</h2>
        <FileDropzone onFile={(f) => void onCompareFile(f)} label="Drop a file to compare against this attestation" />
        {compareResult === "match" && (
          <p className="text-sm font-semibold text-emerald-700">✓ Match: file SHA-256 equals this attestation.</p>
        )}
        {compareResult === "mismatch" && (
          <p className="text-sm font-semibold text-red-700">✕ Mismatch: file bytes differ from this attestation.</p>
        )}

        {item.cid && (
          <div className="border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => void fetchFromIpfsAndRehash()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Fetch from IPFS and rehash
            </button>
            {ipfsState && (
              <p className={`mt-2 text-sm font-medium ${ipfsMismatch ? "text-red-700" : "text-slate-700"}`}>
                {ipfsState}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
