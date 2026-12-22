import { jsonLdString } from "@/lib/marketing-seo";

/** Structured data in a script element, escaped so no value can end the element early. */
export default function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
