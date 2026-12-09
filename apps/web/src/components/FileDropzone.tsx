"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { MAX_HASH_FILE_BYTES } from "../lib/hash/hashFile";
import { formatBytes } from "../lib/format";

interface FileDropzoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
  label?: string;
}

export function FileDropzone({
  onFile,
  disabled = false,
  label = "Drop any file here, or press Enter / click to choose",
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);

  function handleSelected(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_HASH_FILE_BYTES) {
      setSizeError(`File is ${formatBytes(file.size)}; maximum supported size is 500 MiB.`);
      return;
    }
    setSizeError(null);
    onFile(file);
  }

  function onDrop(ev: DragEvent<HTMLDivElement>) {
    ev.preventDefault();
    setOver(false);
    if (disabled) return;
    handleSelected(ev.dataTransfer.files?.[0]);
  }

  function onKeyDown(ev: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      inputRef.current?.click();
    }
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={onKeyDown}
        onDragOver={(ev) => {
          ev.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition focus:outline-none focus:ring-2 focus:ring-blue-500 ${
          over
            ? "border-blue-500 bg-blue-50/60"
            : "border-slate-300 bg-slate-50 hover:border-slate-400"
        } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
      >
        <p className="text-sm font-medium text-slate-800">{label}</p>
        <p className="mt-1 text-xs text-slate-600">
          Hashed locally in your browser (4 MiB chunks, max 500 MiB). File bytes never leave your device.
        </p>
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
        >
          Choose file
        </button>
        <input
          ref={inputRef}
          type="file"
          aria-label="Choose file"
          className="sr-only"
          disabled={disabled}
          onChange={(ev) => {
            handleSelected(ev.target.files?.[0]);
            ev.target.value = "";
          }}
        />
      </div>
      {sizeError && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-700">
          {sizeError}
        </p>
      )}
    </div>
  );
}
