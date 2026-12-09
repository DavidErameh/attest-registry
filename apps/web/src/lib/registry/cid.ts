import { CID } from "multiformats/cid";
import { bytesToHex, hexToBytes, type Hex } from "viem";

export function cidBytesToString(cidHex: Hex | Uint8Array): string | null {
  const bytes = typeof cidHex === "string" ? hexToBytes(cidHex) : cidHex;
  if (bytes.length === 0) return null;
  try {
    return CID.decode(bytes).toString();
  } catch {
    return null;
  }
}

export function cidStringToBytes(cidStr: string): Hex {
  const trimmed = cidStr.trim();
  if (!trimmed) return "0x";
  const cid = CID.parse(trimmed);
  return bytesToHex(cid.bytes);
}
