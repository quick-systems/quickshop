import { Suspense } from "react";
import SignInClient from "./SignInClient";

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
