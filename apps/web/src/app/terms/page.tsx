export default function TermsPage() {
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
      <h1 className="text-2xl font-bold text-slate-900">Terms of Service</h1>
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
        [LEGAL REVIEW REQUIRED BEFORE MAINNET LAUNCH — NOT LEGAL ADVICE]
      </p>
      <p>
        Attest Registry is provided &ldquo;as is&rdquo; without warranties of any kind. Nothing on this site
        constitutes legal, compliance, or authenticity advice.
      </p>
      <p>
        Prohibited content: illegal material, malware, or personal data of others without consent. The
        maintainers reserve the right to unpin offending IPFS content and hide records from the indexed
        user interface; however, on-chain records are immutable and cannot be deleted.
      </p>
    </div>
  );
}
