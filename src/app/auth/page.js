import { Suspense } from "react";
import SignInClient from "./SignInClient";

// The sign-in page is not content: never indexed.
export const metadata = { robots: { index: false, follow: false } };

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-black">
          <span className="loader" aria-label="Loading" />
        </div>
      }
    >
      <SignInClient />
    </Suspense>
  );
}
