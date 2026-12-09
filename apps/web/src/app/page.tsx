"use client";

import { useRef, useState } from "react";
import type { Hex } from "viem";
import { AttestationCard } from "../components/AttestationCard";
import { FileDropzone } from "../components/FileDropzone";
import { HashProgress } from "../components/HashProgress";
import { StatusBadge } from "../components/StatusBadge";
import { hashFile } from "../lib/hash/hashFile";
import { verifyHash, type VerifyResult } from "../lib/registry/read";

export default function VerifyPage() {
  const abortRef = useRef<AbortController | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [hash, setHash] = useState<Hex | null>(null);
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runVerify(file: File) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setFileName(file.name);
    setHash(null);
    setResult(null);
    setError(null);
    setProgress({ loaded: 0, total: file.size });
    setLoading(true);

    try {
      const digest = await hashFile(
        file,
        (loaded, total) => setProgress({ loaded, total }),
        ctrl.signal,
      );
      setHash(digest);
      const res = await verifyHash(digest);
      setResult(res);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Hashing cancelled.");
      } else {
        setError("Unable to query the blockchain RPC. Please try again.");
      }
    } finally {
      setLoading(false);
      setProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">Verify a file</h1>
        <p className="mt-1 text-sm text-slate-600">
          Drop any file to compute its SHA-256 fingerprint locally and check on-chain attestations. No wallet or account needed.
        </p>
      </section>

      <FileDropzone onFile={(f) => void runVerify(f)} disabled={loading} />

      {loading && progress && (
        <HashProgress
          loaded={progress.loaded}
          total={progress.total}
          onCancel={() => abortRef.current?.abort()}
        />
      )}

      {fileName && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-700">
          <div>
            <span className="font-semibold">File:</span> {fileName}
          </div>
          {hash && (
            <div className="mt-1 break-all font-mono">
              <span className="font-sans font-semibold">SHA-256:</span> {hash}
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {error}
        </div>
      )}

      <div aria-live="polite" className="space-y-4">
        {result && result.kind === "not_registered" && (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <StatusBadge status="not_registered" />
            <h2 className="mt-2 text-base font-semibold text-slate-900">Not registered</h2>
            <p className="mt-1 text-sm text-slate-600">
              No record of this exact file. Even a one-byte change produces a different fingerprint.
            </p>
          </div>
        )}

        {result && result.kind === "registered" && (
          <div className="space-y-4">
            {result.truncated && (
              <p className="text-xs text-slate-600">
                Showing first 200 of {result.totalCount} attestations (and {result.totalCount - 200} more).
              </p>
            )}
            {result.items.map((item) => (
              <AttestationCard key={item.id.toString()} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
