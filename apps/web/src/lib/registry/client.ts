import { createPublicClient, fallback, http, type PublicClient } from "viem";
import { getChainById } from "../chains";
import { getConfig } from "../config";

let cachedClient: PublicClient | null = null;

export function getPublicClient(): PublicClient {
  if (cachedClient) return cachedClient;
  const cfg = getConfig();
  const chain = getChainById(cfg.chainId);
  const transports = [http(cfg.rpcUrl)];
  if (cfg.backupRpcUrl) {
    transports.push(http(cfg.backupRpcUrl));
  }
  cachedClient = createPublicClient({
    chain,
    transport: fallback(transports),
  });
  return cachedClient;
}
