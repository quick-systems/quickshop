'use client';

import { useSession, signIn } from 'next-auth/react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEnvelope, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";

export default function DeletePage() {
  const { data: session, status: authStatus } = useSession();
  const [status, setStatus] = useState('Sending confirmation email...');
  const [emailSent, setEmailSent] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const sendDeleteRequest = async () => {
      if (authStatus === 'loading') return;

      if (!session?.user?.email) {
        signIn('discord', { callbackUrl: window.location.href });
        return;
      }

      try {
        // The token is minted and mailed server-side; it deliberately never
        // reaches the browser, so a session alone cannot delete the account.
        const res = await fetch('/api/account/delete-request', { method: 'POST' });
        const result = await res.json();

        if (!result.error) {
          setStatus('Check your inbox');
          setEmailSent(true);
        } else {
          setStatus(result.message || "Couldn't send the email");
          setFailed(true);
        }
      } catch (error) {
        console.error('Error while trying to send email: ', error);
        setStatus("Couldn't send the email");
        setFailed(true);
      }
    };

    sendDeleteRequest();
  }, [session, authStatus]);

  const pending = !emailSent && !failed;

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-20 md:pl-72">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-8 text-center">
        <span
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl border text-lg ${
            failed
              ? "border-red-500/30 bg-red-500/10 text-red-400"
              : "border-white/10 bg-white/5 text-purple-500"
          }`}
        >
          <FontAwesomeIcon icon={failed ? faTriangleExclamation : faEnvelope} />
        </span>

        <h1 className="mt-6 text-xl font-bold text-white">{status}</h1>

        {pending && <div className="loader mx-auto mt-6"></div>}

        {emailSent && (
          <p className="mt-3 text-sm font-medium text-white/40">
            We sent a confirmation link to your email. The account is only removed after you click it.
          </p>
        )}

        {failed && (
          <p className="mt-3 text-sm font-medium text-white/40">
            Nothing was deleted. Try again in a moment, or contact support if it keeps failing.
          </p>
        )}

        {(emailSent || failed) && (
          <Link
            href="/app/account"
            className="mt-8 inline-flex rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
          >
            Back to account
          </Link>
        )}
      </div>
    </div>
  );
}
