"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import type { ReactNode } from "react";
import { useAccount, useChainId, useConnect, useSwitchChain } from "wagmi";
import { getConfig } from "../lib/config";

interface ConnectGateProps {
  children: ReactNode;
}

export function ConnectGate({ children }: ConnectGateProps) {
  const { isConnected } = useAccount();
  const activeChainId = useChainId();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { connect, connectors } = useConnect();
  const cfg = getConfig();

  if (!isConnected) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Connect your wallet</h2>
        <p className="text-sm text-slate-600">
          A wallet signature is required to register, revoke, or supersede attestations on-chain.
        </p>
        <div className="flex justify-center">
          {cfg.e2e && connectors[0] ? (
            <button
              type="button"
              onClick={() => connect({ connector: connectors[0] })}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Connect Mock Wallet
            </button>
          ) : (
            <ConnectButton />
          )}
        </div>
      </div>
    );
  }

  if (activeChainId !== cfg.chainId) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-center space-y-3">
        <h2 className="text-base font-semibold text-amber-900">Wrong network</h2>
        <p className="text-sm text-amber-800">
          Please switch your wallet to chain ID {cfg.chainId} before submitting transactions.
        </p>
        <button
          type="button"
          disabled={isSwitching}
          onClick={() => switchChain({ chainId: cfg.chainId })}
          className="rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-950 disabled:opacity-50"
        >
          {isSwitching ? "Switching…" : "Switch network"}
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
