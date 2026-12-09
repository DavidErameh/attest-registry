import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Providers } from "../providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Attest Registry",
  description: "Trustless on-chain file-integrity verification and attestation",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Providers>
          <header className="border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-3">
              <Link href="/" className="text-lg font-bold tracking-tight text-slate-900">
                Attest Registry
              </Link>
              <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-700">
                <Link href="/" className="hover:text-slate-950">Verify</Link>
                <Link href="/issue" className="hover:text-slate-950">Issue</Link>
                <Link href="/explore" className="hover:text-slate-950">Explore</Link>
                <Link href="/about" className="hover:text-slate-950">About</Link>
              </nav>
            </div>
          </header>

          <main className="mx-auto max-w-4xl px-4 py-8">
            <ErrorBoundary>{children}</ErrorBoundary>
          </main>

          <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-600">
            <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4">
              <span>Verification reads the chain directly; file bytes never leave your browser.</span>
              <div className="flex gap-4">
                <Link href="/about" className="underline hover:text-slate-900">Limitations</Link>
                <Link href="/terms" className="underline hover:text-slate-900">Terms</Link>
                <Link href="/privacy" className="underline hover:text-slate-900">Privacy</Link>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
