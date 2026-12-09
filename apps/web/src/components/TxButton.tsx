"use client";

import type { ButtonHTMLAttributes } from "react";

interface TxButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pending?: boolean;
  label: string;
  pendingLabel?: string;
}

export function TxButton({
  pending = false,
  label,
  pendingLabel = "Confirming…",
  disabled,
  className = "",
  ...rest
}: TxButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || pending}
      className={`rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...rest}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
