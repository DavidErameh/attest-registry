"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { isAddress, type Address } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { IssuerBadge } from "../../../components/IssuerBadge";
import { StatusBadge } from "../../../components/StatusBadge";
import { TxButton } from "../../../components/TxButton";
import { attestationRegistryAbi } from "../../../generated";
import {
  fetchAttestations,
  fetchIssuerDetail,
  type ApiAttestation,
  type ApiIssuerDetail,
} from "../../../lib/api/client";
import { getConfig } from "../../../lib/config";
import { formatDate } from "../../../lib/format";
import { decodeContractError } from "../../../lib/registry/read";

export default function IssuerPage() {
  const params = useParams<{ address: string }>();
  const addrParam = params.address;
  const { address: connected } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();

  const [detail, setDetail] = useState<ApiIssuerDetail | null>(null);
  const [items, setItems] = useState<ApiAttestation[]>([]);
  const [apiOffline, setApiOffline] = useState(false);
  const [loading, setLoading] = useState(true);

  const [nameInput, setNameInput] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [txBusy, setTxBusy] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);

  const cfg = getConfig();
  const isOwner = Boolean(
    connected && isAddress(addrParam) && connected.toLowerCase() === addrParam.toLowerCase(),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setApiOffline(false);
    try {
      const [iss, list] = await Promise.all([
        fetchIssuerDetail(addrParam),
        fetchAttestations({ issuer: addrParam, limit: 50 }),
      ]);
      setDetail(iss);
      setItems(list.items);
      setNameInput(iss.name);
      setUrlInput(iss.url);
    } catch {
      setApiOffline(true);
    } finally {
      setLoading(false);
    }
  }, [addrParam]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchIssuerDetail(addrParam),
      fetchAttestations({ issuer: addrParam, limit: 50 }),
    ])
      .then(([iss, list]) => {
        if (cancelled) return;
        setDetail(iss);
        setItems(list.items);
        setNameInput(iss.name);
        setUrlInput(iss.url);
        setApiOffline(false);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setApiOffline(true);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [addrParam]);

  async function onSaveProfile() {
    if (!connected || !publicClient) return;
    setTxBusy(true);
    setTxError(null);
    try {
      await publicClient.simulateContract({
        account: connected,
        address: cfg.registryAddress,
        abi: attestationRegistryAbi,
        functionName: "setProfile",
        args: [nameInput, urlInput],
      });
      const tx = await writeContractAsync({
        address: cfg.registryAddress,
        abi: attestationRegistryAbi,
        functionName: "setProfile",
        args: [nameInput, urlInput],
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      await load();
    } catch (err) {
      setTxError(decodeContractError(err));
    } finally {
      setTxBusy(false);
    }
  }

  async function onRevoke(idStr: string) {
    if (!connected || !publicClient) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("This cannot be undone. The record stays visible as revoked.")
    ) {
      return;
    }
    setTxBusy(true);
    setTxError(null);
    try {
      const id = BigInt(idStr);
      await publicClient.simulateContract({
        account: connected,
        address: cfg.registryAddress,
        abi: attestationRegistryAbi,
        functionName: "revoke",
        args: [id, "0x"],
      });
      const tx = await writeContractAsync({
        address: cfg.registryAddress,
        abi: attestationRegistryAbi,
        functionName: "revoke",
        args: [id, "0x"],
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      await load();
    } catch (err) {
      setTxError(decodeContractError(err));
    } finally {
      setTxBusy(false);
    }
  }

  if (!isAddress(addrParam)) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
        Invalid issuer address.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <h1 className="text-xl font-bold text-slate-900">Issuer Profile</h1>
        <IssuerBadge
          address={addrParam as Address}
          name={detail?.name}
          url={detail?.url}
          verified={detail?.verified ?? false}
        />
        {detail && (
          <p className="text-xs text-slate-600">
            Total attested: {detail.totals.attested} · Active: {detail.totals.active} · Revoked:{" "}
            {detail.totals.revoked}
          </p>
        )}
      </div>

      {isOwner && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Edit your profile</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Display name (max 64 bytes)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.org"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <TxButton label="Save profile" pending={txBusy} onClick={() => void onSaveProfile()} />
          {txError && <p role="alert" className="text-sm text-red-700">{txError}</p>}
        </section>
      )}

      {apiOffline && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The indexer API is currently offline. Direct file verification on the Verify page still works.
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-600">Loading issuer history…</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Link href={`/a/${item.id}`} className="font-semibold text-slate-900 underline">
                    #{item.id}
                  </Link>
                  <StatusBadge status={item.status} verifiedIssuer={item.issuerProfile.verified} />
                </div>
                <p className="font-mono text-xs text-slate-600">{item.contentHash}</p>
                <p className="text-xs text-slate-500">{formatDate(item.createdAt)}</p>
              </div>
              {isOwner && item.status !== "revoked" && (
                <button
                  type="button"
                  disabled={txBusy}
                  onClick={() => void onRevoke(item.id)}
                  className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
