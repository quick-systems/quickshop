import { Suspense } from "react";
import SignInClient from "./SignInClient";

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="text-white text-center mt-20">Loading...</div>}>
      <SignInClient />
    </Suspense>
  );
}
