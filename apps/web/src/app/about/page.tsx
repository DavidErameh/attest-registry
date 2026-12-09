export default function AboutPage() {
  return (
    <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-2xl font-bold text-slate-900">About &amp; Limitations</h1>
      <p className="text-sm text-slate-700">
        Attest Registry stores cryptographic file fingerprints (SHA-256) on an immutable smart contract.
        This service is provided as-is; attestations are public and permanent, and maintainers do not verify issuer claims except for verified-issuer badges.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-900">
              <th className="py-2 pr-4 font-semibold">Proves</th>
              <th className="py-2 font-semibold">Does NOT prove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            <tr>
              <td className="py-2 pr-4">This exact byte sequence was registered</td>
              <td className="py-2">That the content is true or accurate</td>
            </tr>
            <tr>
              <td className="py-2 pr-4">By this wallet address</td>
              <td className="py-2">Who controls that address in real life (unless verified issuer)</td>
            </tr>
            <tr>
              <td className="py-2 pr-4">At or before this block timestamp</td>
              <td className="py-2">That it was created at that time (only that it existed by then)</td>
            </tr>
            <tr>
              <td className="py-2 pr-4">It has not been revoked or superseded as of now</td>
              <td className="py-2">Legal validity of any document</td>
            </tr>
          </tbody>
        </table>
      </div>

      <section className="space-y-2 text-sm text-slate-700">
        <h2 className="text-base font-semibold text-slate-900">Verify independently</h2>
        <p>
          You can verify any file without using this website by computing its SHA-256 locally and calling{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">idsByHashCount(bytes32)</code>{" "}
          and <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">getAttestation(uint256)</code>{" "}
          directly on the contract.
        </p>
      </section>
    </div>
  );
}
