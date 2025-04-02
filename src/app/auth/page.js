"use client";

import { useState, useEffect } from "react";

import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

export default function SignInPage() {
  const { data: session, status } = useSession();

  const router = useRouter();
  var params = useSearchParams(); 
  var error = params.get("error");

  useEffect(() => {
    if (error === "OAuthCallback") {
      const newParams = new URLSearchParams(params.toString());
      newParams.delete("error");
      router.replace("/auth" + (newParams.toString() ? "?" + newParams.toString() : ""));
    }

    if (session) {
      router.push('/app');
    } 
  }, [error, session]);

  const [signInLoaded, setSignInLoaded] = useState(false);
  const [descriptionLoaded, setDescriptionLoaded] = useState(false);
  const [btnLoaded, setBtnLoaded] = useState(false);

  useEffect(() => {
    setTimeout(() => setSignInLoaded(true), 100);
    setTimeout(() => setDescriptionLoaded(true), 300);
    setTimeout(() => setBtnLoaded(true), 500);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-black text-white">
      <div className="p-6 bg-[#11111175] backdrop-blur-xl rounded-3xl shadow-lg text-center">
        <h1 className={`${signInLoaded ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-500 text-4xl font-black mb-4`}>Sign In</h1>
        <p className={`${descriptionLoaded ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-500 mb-4 font-bold text-lg`}>In order to continue please sign in!</p>

        {error && <p className={`${descriptionLoaded ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-500 mb-5 text-red-500`}>Error when trying to sign in: <br/><b className="font-black">{error}</b></p>}

        <button
          onClick={() => signIn("discord")}
          className={`${btnLoaded ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} duration-500 bg-purple text-white items-center justify-center px-4 py-2 rounded-xl font-bold hover:scale-110 cursor-pointer`}
        >
          <FontAwesomeIcon className="mr-2" icon={faDiscord} /> Sign In
        </button>
      </div>
    </div>
  );
}
