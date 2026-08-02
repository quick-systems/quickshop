import LegalPage from "@/components/LegalPage";
import { privacy } from "@/content/legal";

export const metadata = { title: "Privacy policy • quickshop" };

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="PRIVACY POLICY"
      title="Privacy policy"
      subtitle="What quickshop collects, why, who it is shared with, and how long it is kept."
      blocks={privacy}
    />
  );
}
