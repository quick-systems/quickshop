"use client";

import Image from "next/image";

import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { secondaryButton } from "@/components/dash/ui";
import { faUpload, faImage } from "@fortawesome/free-solid-svg-icons";
import { useT } from "@/components/i18n/I18nProvider";
import { msg } from "@/lib/msg";

const LABELS = {
  logos: { upload: msg("Upload logo"), replace: msg("Replace logo") },
  products: { upload: msg("Upload image"), replace: msg("Replace image") },
  modes: { upload: msg("Upload icon"), replace: msg("Replace icon") },
};

export default function LogoUpload({ value, onChange, kind = "logos", shopId, onError }) {
  const t = useT();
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
      if (shopId) body.append("shop_id", shopId);

      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await res.json();

      if (!res.ok || data.error) {
        onError?.(t.api(data.message, "Upload failed"));
      } else {
        setBroken(false);
        onChange(data.url);
      }
    } catch {
      onError?.(t("Upload failed"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/5">
        {value && !broken ? (
          <Image unoptimized width={64} height={64}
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
          className={secondaryButton}
        >
          {uploading ? (
            <span className="loader-sm" aria-hidden="true" />
          ) : (
            <FontAwesomeIcon icon={faUpload} className="text-xs" aria-hidden="true" />
          )}
          {uploading ? t("Uploading...") : t(value ? (LABELS[kind] ?? LABELS.products).replace : (LABELS[kind] ?? LABELS.products).upload)}
        </button>
        <p className="mt-2 text-xs font-medium text-white/30">{t("PNG, JPG, WEBP or GIF, up to 2 MB.")}</p>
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
