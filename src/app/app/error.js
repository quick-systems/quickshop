"use client";

import { useEffect } from "react";

import { ErrorState, pageClass } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";

// Keeps the menu and the dashboard's language when one of its pages fails.
export default function DashboardError({ error, retry }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={pageClass}>
      <ErrorState title={t("This page could not load")} text={t("Something went wrong. Please try again.")} onRetry={() => retry()} />
    </main>
  );
}
