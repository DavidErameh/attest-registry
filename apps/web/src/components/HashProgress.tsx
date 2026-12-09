"use client";

import { formatBytes } from "../lib/format";

interface HashProgressProps {
  loaded: number;
  total: number;
  onCancel?: () => void;
}

export function HashProgress({ loaded, total, onCancel }: HashProgressProps) {
  const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;

  return (
    <div
      aria-live="polite"
      className="mt-4 rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
        <span>
          Hashing locally… {formatBytes(loaded)} / {formatBytes(total)} ({pct}%)
        </span>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
        )}
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full bg-blue-600 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
