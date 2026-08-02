import LegalPage from "@/components/LegalPage";
import { terms } from "@/content/legal";

export const metadata = { title: "Terms of service • quickshop" };

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="TERMS OF SERVICE"
      title="Terms of service"
      subtitle="How quickshop works, what you are responsible for, and what we are. Based on Polish law."
      blocks={terms}
    />
  );
}
