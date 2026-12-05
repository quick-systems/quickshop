import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { r2PublicHost } from "@/lib/r2";
import { fetchImage } from "@/lib/remote-image";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "quickshop store";

const LOGO_TYPES = ["image/png", "image/jpeg"];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

async function logoDataUrl(logo) {
  const host = r2PublicHost();
  if (!logo || !host) return null;
  const image = await fetchImage(logo, { hosts: new Set([host]), types: LOGO_TYPES, maxBytes: MAX_LOGO_BYTES });
  if (!image) return null;
  return `data:${image.contentType};base64,${Buffer.from(image.bytes).toString("base64")}`;
}

export default async function OpengraphImage({ params }) {
  const { id } = await params;
  const shop = await prisma.shop.findUnique({
    where: { id },
    select: { name: true, logo: true },
  });
  const name = shop?.name || "Store";
  const logo = await logoDataUrl(shop?.logo);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(1000px 500px at 50% 0, #2a1150, #0b0b0f)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {logo ? (
          <img
            src={logo}
            width={148}
            height={148}
            style={{ borderRadius: 34, objectFit: "cover", border: "1px solid rgba(255,255,255,0.12)" }}
            alt=""
          />
        ) : null}
        <div style={{ marginTop: 40, fontSize: 68, fontWeight: 800, letterSpacing: "-2px" }}>{name}</div>
        <div style={{ marginTop: 16, fontSize: 30, color: "#c084fc" }}>Buy instantly · delivered in-game</div>
        <div style={{ marginTop: 48, fontSize: 22, color: "#9a9aa6" }}>powered by quickshop</div>
      </div>
    ),
    size
  );
}
