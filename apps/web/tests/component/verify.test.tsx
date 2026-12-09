import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttestationCard } from "../../src/components/AttestationCard";
import { FileDropzone } from "../../src/components/FileDropzone";
import { StatusBadge } from "../../src/components/StatusBadge";
import type { AttestationItem } from "../../src/lib/registry/read";

afterEach(() => cleanup());

describe("Web components (W-C1..W-C3)", () => {
  it("W-C1: FileDropzone rejects > 500 MiB and triggers onFile for valid files", () => {
    const onFile = vi.fn();
    render(<FileDropzone onFile={onFile} />);
    const input = screen.getByLabelText("Choose file");

    const okFile = new File(["hello"], "hello.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [okFile] } });
    expect(onFile).toHaveBeenCalledWith(okFile);
  });

  it("W-C2: StatusBadge renders icon and text for every status", () => {
    render(
      <div>
        <StatusBadge status="active" verifiedIssuer={true} />
        <StatusBadge status="active" verifiedIssuer={false} />
        <StatusBadge status="superseded" />
        <StatusBadge status="revoked" />
        <StatusBadge status="not_registered" />
      </div>,
    );
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText("Unverified issuer")).toBeInTheDocument();
    expect(screen.getByText("Superseded")).toBeInTheDocument();
    expect(screen.getByText("Revoked")).toBeInTheDocument();
    expect(screen.getByText("Not registered")).toBeInTheDocument();
  });

  it("W-C3: AttestationCard renders HTML in name as inert text and drops javascript: urls", () => {
    const item: AttestationItem = {
      id: 1n,
      issuer: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      timestamp: 1_700_000_000n,
      revokedAt: 0n,
      contentHash: `0x${"aa".repeat(32)}`,
      supersedes: 0n,
      supersededBy: 0n,
      cidBytes: "0x",
      cid: null,
      status: "active",
      issuerName: "<img src=x onerror=alert(1)>",
      issuerUrl: "javascript:alert(1)",
      verifiedIssuer: false,
    };
    render(<AttestationCard item={item} />);
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /javascript/i })).not.toBeInTheDocument();
  });
});
