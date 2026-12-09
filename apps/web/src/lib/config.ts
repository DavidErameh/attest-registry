import { isAddress, type Address } from "viem";
import { z } from "zod";

const configSchema = z.object({
  chainId: z.coerce.number().int().positive(),
  rpcUrl: z.string().url(),
  backupRpcUrl: z.string().url().optional(),
  registryAddress: z
    .string()
    .refine((v) => isAddress(v), "NEXT_PUBLIC_REGISTRY_ADDRESS must be a valid address")
    .transform((v) => v as Address),
  apiUrl: z.string().url(),
  walletConnectProjectId: z.string().min(1),
  ipfsGateways: z
    .string()
    .min(1)
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  explorerUrl: z.string().url(),
  e2e: z.boolean().default(false),
});

export type WebConfig = z.infer<typeof configSchema>;

export function parseConfig(
  env: Record<string, string | undefined>,
  nodeEnv: string | undefined = env.NODE_ENV,
): WebConfig {
  const e2eRaw = env.NEXT_PUBLIC_E2E?.trim() ?? "";
  if (nodeEnv === "production" && e2eRaw !== "" && e2eRaw !== "0" && e2eRaw !== "false") {
    throw new Error("NEXT_PUBLIC_E2E must not be set in production builds");
  }

  return configSchema.parse({
    chainId: env.NEXT_PUBLIC_CHAIN_ID,
    rpcUrl: env.NEXT_PUBLIC_RPC_URL,
    backupRpcUrl: env.NEXT_PUBLIC_BACKUP_RPC_URL || undefined,
    registryAddress: env.NEXT_PUBLIC_REGISTRY_ADDRESS,
    apiUrl: env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
    walletConnectProjectId: env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "demo-project-id",
    ipfsGateways:
      env.NEXT_PUBLIC_IPFS_GATEWAYS || "https://ipfs.io/ipfs/,https://dweb.link/ipfs/",
    explorerUrl: env.NEXT_PUBLIC_EXPLORER_URL || "https://sepolia.basescan.org",
    e2e: e2eRaw === "1" || e2eRaw === "true",
  });
}

let cached: WebConfig | null = null;

export function getConfig(): WebConfig {
  if (cached) return cached;
  cached = parseConfig({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_CHAIN_ID: process.env.NEXT_PUBLIC_CHAIN_ID || "84532",
    NEXT_PUBLIC_RPC_URL: process.env.NEXT_PUBLIC_RPC_URL || "https://sepolia.base.org",
    NEXT_PUBLIC_BACKUP_RPC_URL: process.env.NEXT_PUBLIC_BACKUP_RPC_URL,
    NEXT_PUBLIC_REGISTRY_ADDRESS:
      process.env.NEXT_PUBLIC_REGISTRY_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
    NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID:
      process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "demo-project-id",
    NEXT_PUBLIC_IPFS_GATEWAYS:
      process.env.NEXT_PUBLIC_IPFS_GATEWAYS || "https://ipfs.io/ipfs/,https://dweb.link/ipfs/",
    NEXT_PUBLIC_EXPLORER_URL:
      process.env.NEXT_PUBLIC_EXPLORER_URL || "https://sepolia.basescan.org",
    NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E,
  });
  return cached;
}
