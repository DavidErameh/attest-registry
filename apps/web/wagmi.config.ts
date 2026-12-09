import { defineConfig } from "@wagmi/cli";
import { react } from "@wagmi/cli/plugins";
import { readFileSync } from "node:fs";
import path from "node:path";

const abi = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../packages/abi/AttestationRegistry.abi.json"), "utf8"),
);

export default defineConfig({
  out: "src/generated.ts",
  contracts: [
    {
      name: "AttestationRegistry",
      abi,
    },
  ],
  plugins: [react()],
});
