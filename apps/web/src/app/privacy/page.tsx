export default function PrivacyPage() {
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
      <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
        [LEGAL REVIEW REQUIRED BEFORE MAINNET LAUNCH — NOT LEGAL ADVICE]
      </p>
      <p>
        Files hashed on the Verify path never leave your browser. No analytics capture file names or
        hashes.
      </p>
      <p>
        When using the optional backend API and IPFS pinning proxy, the server logs IP addresses for
        rate limiting and wallet addresses for daily pinning quotas. Operational logs are retained for
        30 days and are never sold to third parties.
      </p>
      <p>
        On-chain attestations and IPFS-pinned files are public and permanent by design.
      </p>
    </div>
  );
}
