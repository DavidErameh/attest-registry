"use client";

import Link from "next/link";
import { useState } from "react";
import { decodeEventLog, type Hex } from "viem";
import { useAccount, usePublicClient, useSignMessage, useWriteContract } from "wagmi";
import { ConnectGate } from "../../components/ConnectGate";
import { FileDropzone } from "../../components/FileDropzone";
import { HashProgress } from "../../components/HashProgress";
import { TxButton } from "../../components/TxButton";
import { attestationRegistryAbi } from "../../generated";
import { authenticateSiwe, pinFileViaProxy } from "../../lib/api/auth";
import { getConfig } from "../../lib/config";
import { hashFile } from "../../lib/hash/hashFile";
import { cidStringToBytes } from "../../lib/registry/cid";
import { decodeContractError } from "../../lib/registry/read";

export default function IssuePage() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { signMessageAsync } = useSignMessage();
  const { writeContractAsync } = useWriteContract();

  const [file, setFile] = useState<File | null>(null);
  const [hash, setHash] = useState<Hex | null>(null);
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [duplicateId, setDuplicateId] = useState<bigint | null>(null);

  const [pinToIpfs, setPinToIpfs] = useState(false);
  const [supersedesInput, setSupersedesInput] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<Hex | null>(null);
  const [createdId, setCreatedId] = useState<bigint | null>(null);

  const cfg = getConfig();

  async function onSelectFile(f: File) {
    setFile(f);
    setHash(null);
    setDuplicateId(null);
    setError(null);
    setTxHash(null);
    setCreatedId(null);
    setProgress({ loaded: 0, total: f.size });

    try {
      const digest = await hashFile(f, (loaded, total) => setProgress({ loaded, total }));
      setHash(digest);
      setProgress(null);

      if (address && publicClient) {
        const activeId = await publicClient.readContract({
          address: cfg.registryAddress,
          abi: attestationRegistryAbi,
          functionName: "activeIdOf",
          args: [address, digest],
        });
        if (activeId !== 0n) {
          setDuplicateId(activeId);
        }
      }
    } catch (err) {
      setProgress(null);
      setError(err instanceof Error ? err.message : "Failed to hash file.");
    }
  }

  async function onSubmit() {
    if (!file || !hash || !address || !publicClient || !acknowledged) return;
    setBusy(true);
    setError(null);

    try {
      let cidBytes: Hex = "0x";
      if (pinToIpfs) {
        const token = await authenticateSiwe({
          address,
          chainId: cfg.chainId,
          signMessage: (message) => signMessageAsync({ message }),
        });
        const cid = await pinFileViaProxy({ file, expectedSha256: hash, token });
        cidBytes = cidStringToBytes(cid);
      }

      const supersedesId = supersedesInput.trim() ? BigInt(supersedesInput.trim()) : 0n;

      await publicClient.simulateContract({
        account: address,
        address: cfg.registryAddress,
        abi: attestationRegistryAbi,
        functionName: "attest",
        args: [hash, cidBytes, supersedesId],
      });

      const submittedTx = await writeContractAsync({
        address: cfg.registryAddress,
        abi: attestationRegistryAbi,
        functionName: "attest",
        args: [hash, cidBytes, supersedesId],
      });
      setTxHash(submittedTx);

      const receipt = await publicClient.waitForTransactionReceipt({
        hash: submittedTx,
        confirmations: cfg.chainId === 31337 ? 1 : 2,
      });

      for (const log of receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: attestationRegistryAbi,
            data: log.data,
            topics: log.topics,
          });
          if (decoded.eventName === "Attested") {
            setCreatedId(decoded.args.id);
            break;
          }
        } catch {
          // ignore non-matching logs
        }
      }
    } catch (err) {
      setError(decodeContractError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">Issue an attestation</h1>
        <p className="mt-1 text-sm text-slate-600">
          Register a file&apos;s SHA-256 fingerprint on-chain from your connected wallet.
        </p>
      </section>

      <ConnectGate>
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <FileDropzone onFile={(f) => void onSelectFile(f)} disabled={busy} />

          {progress && <HashProgress loaded={progress.loaded} total={progress.total} />}

          {hash && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs">
              <div className="font-semibold text-slate-700">{file?.name}</div>
              <div className="mt-1 break-all font-mono text-slate-600">SHA-256: {hash}</div>
            </div>
          )}

          {duplicateId !== null && (
            <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              You already registered this file (#{duplicateId.toString()}).{" "}
              <Link href={`/a/${duplicateId.toString()}`} className="font-semibold underline">
                View attestation
              </Link>
            </div>
          )}

          <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={pinToIpfs}
                onChange={(e) => setPinToIpfs(e.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="font-medium text-slate-900">Pin file to IPFS (optional)</span>
                <span className="block text-xs text-slate-600">
                  Pinned files are public on IPFS. Requires a free Sign-In with Ethereum signature.
                </span>
              </span>
            </label>

            <div>
              <label htmlFor="supersedes-input" className="block text-xs font-medium text-slate-700">
                Supersedes attestation ID (optional)
              </label>
              <input
                id="supersedes-input"
                type="number"
                min="1"
                value={supersedesInput}
                onChange={(e) => setSupersedesInput(e.target.value)}
                placeholder="e.g. 12"
                className="mt-1 w-48 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <label className="flex items-start gap-2 pt-2">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-1"
              />
              <span className="text-xs text-slate-700">
                I understand this record is public and cannot be deleted.
              </span>
            </label>
          </div>

          <TxButton
            label="Register attestation"
            pending={busy}
            disabled={!hash || !acknowledged || duplicateId !== null}
            onClick={() => void onSubmit()}
          />

          {error && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          {txHash && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">
                {createdId !== null
                  ? `Attestation #${createdId.toString()} confirmed!`
                  : "Transaction submitted"}
              </p>
              <div className="mt-2 flex flex-wrap gap-4 text-xs">
                <a
                  href={`${cfg.explorerUrl}/tx/${txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  View transaction
                </a>
                {createdId !== null && (
                  <Link href={`/a/${createdId.toString()}`} className="font-semibold underline">
                    Open /a/{createdId.toString()}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </ConnectGate>
    </div>
  );
}
