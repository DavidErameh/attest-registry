import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConnectGate } from "../../src/components/ConnectGate";

const mockAccount = vi.fn(() => ({ isConnected: false }));
const mockChainId = vi.fn(() => 84532);

vi.mock("wagmi", () => ({
  useAccount: () => mockAccount(),
  useChainId: () => mockChainId(),
  useSwitchChain: () => ({ switchChain: vi.fn(), isPending: false }),
  useConnect: () => ({ connect: vi.fn(), connectors: [] }),
}));

vi.mock("@rainbow-me/rainbowkit", () => ({
  ConnectButton: () => <button type="button">RainbowKit Connect</button>,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Issue ConnectGate (W-C5)", () => {
  it("shows ConnectGate when disconnected", () => {
    mockAccount.mockReturnValue({ isConnected: false });
    render(
      <ConnectGate>
        <div>Issue form</div>
      </ConnectGate>,
    );
    expect(screen.getByText("Connect your wallet")).toBeInTheDocument();
    expect(screen.queryByText("Issue form")).not.toBeInTheDocument();
  });

  it("shows Switch network prompt on wrong chain", () => {
    mockAccount.mockReturnValue({ isConnected: true });
    mockChainId.mockReturnValue(1);
    render(
      <ConnectGate>
        <div>Issue form</div>
      </ConnectGate>,
    );
    expect(screen.getByText("Wrong network")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch network" })).toBeInTheDocument();
  });

  it("renders children when connected on target chain", () => {
    mockAccount.mockReturnValue({ isConnected: true });
    mockChainId.mockReturnValue(84532);
    render(
      <ConnectGate>
        <div>Issue form</div>
      </ConnectGate>,
    );
    expect(screen.getByText("Issue form")).toBeInTheDocument();
  });
});
