import { base, baseSepolia, foundry, sepolia, type Chain } from "viem/chains";

const CHAINS: Record<number, Chain> = {
  [baseSepolia.id]: baseSepolia,
  [base.id]: base,
  [sepolia.id]: sepolia,
  [foundry.id]: foundry,
};

export function getChainById(chainId: number): Chain {
  const chain = CHAINS[chainId];
  if (!chain) {
    throw new Error(`Unsupported chainId: ${chainId}`);
  }
  return chain;
}
