import JsonLd from "@/components/marketing/JsonLd";
import { ldGraph, organizationLd, softwareApplicationLd, websiteLd } from "@/lib/marketing-seo";

/** The homepage's structured data: the site, who runs it and the product with its real plan prices. */
export default function HomeJsonLd({ lang = "en" }) {
  return <JsonLd data={ldGraph(organizationLd(), websiteLd(), softwareApplicationLd(lang === "pl" ? "pl" : "en"))} />;
}
