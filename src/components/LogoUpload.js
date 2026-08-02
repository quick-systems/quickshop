"use client";

import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faUpload, faImage } from "@fortawesome/free-solid-svg-icons";

/**
 * Uploads an image to R2 and reports back the public URL. Replaces the old
 * "paste a direct link" flow so sellers do not have to host images elsewhere.
 * `kind` is forwarded to the upload route so the same component can handle
 * theme assets later.
 */
export default function LogoUpload({ value, onChange, kind = "logos", onError }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [broken, setBroken] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // let the same file be picked again after an error
    if (!file) return;

    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("kind", kind);

      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await res.json();

      if (!res.ok || data.error) {
        onError?.(data.message || "Upload failed");
      } else {
        setBroken(false);
        onChange(data.url);
      }
    } catch {
      onError?.("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/5">
        {value && !broken ? (
          <img
            src={value}
            alt=""
            className="h-16 w-16 object-cover"
            onError={() => setBroken(true)}
          />
        ) : (
          <FontAwesomeIcon icon={faImage} className="text-white/25" />
        )}
      </div>

      <div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? (
            <span className="loader-sm mr-2" />
          ) : (
            <FontAwesomeIcon icon={faUpload} className="mr-2 text-xs" />
          )}
          {uploading ? "Uploading..." : value ? "Replace logo" : "Upload logo"}
        </button>
        <p className="mt-2 text-xs font-medium text-white/30">PNG, JPG, WEBP or GIF, up to 2 MB.</p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  );
}
