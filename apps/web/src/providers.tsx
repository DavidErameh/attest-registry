"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { getDefaultConfig, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { mock } from "wagmi/connectors";
import { getChainById } from "./lib/chains";
import { getConfig } from "./lib/config";

const E2E_ANVIL_ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

function createWagmiConfig() {
  const cfg = getConfig();
  const chain = getChainById(cfg.chainId);

  if (cfg.e2e) {
    return createConfig({
      chains: [chain],
      connectors: [
        mock({
          accounts: [E2E_ANVIL_ADDRESS],
        }),
      ],
      transports: {
        [chain.id]: http(cfg.rpcUrl),
      },
      ssr: true,
    });
  }

  return getDefaultConfig({
    appName: "Attest Registry",
    projectId: cfg.walletConnectProjectId,
    chains: [chain],
    transports: {
      [chain.id]: http(cfg.rpcUrl),
    },
    ssr: true,
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [wagmiConfig] = useState(() => createWagmiConfig());

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>{children}</RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
