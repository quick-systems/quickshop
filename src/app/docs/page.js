import Image from "next/image";

import DocsShell from "@/components/docs/DocsShell";
import { DOCS } from "@/content/docs";

export const metadata = {
  title: "Documentation",
  description:
    "Learn how to set up a quickshop item shop for your game server: create a shop, connect Stripe, add products, install the plugin and get paid.",
};

export default function DocsPage() {
  return (
    <DocsShell
      docs={DOCS}
      name="quickshop"
      accent="#a855f7"
      homeHref="/"
      logo={<Image key="logo" src="/logo.png" width={28} height={28} alt="quickshop" />}
    />
  );
}
