"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faStore } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import Loader from "@/components/Loader";
import { useToast } from "@/components/ToastContext";

/**
 * Accepting an invitation to help run a shop.
 *
 * The page reads the invitation before asking anyone to sign in - being made to
 * authenticate to find out what you are authenticating for is how invitation
 * links get ignored. The accept call still checks that the signed-in account is
 * the one that was invited, so the preview gives nothing away that the link
 * itself did not already carry.
 */
export default function InvitePage() {
  const { token } = useParams();
  const { status } = useSession();
  const router = useRouter();
  const { toast } = useToast();

  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    fetch(`/api/invites/${token}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setProblem(d.message || "This invitation is no longer valid");
        else setInvite(d.invite);
        setLoading(false);
      })
      .catch(() => {
        setProblem("This invitation could not be loaded");
        setLoading(false);
      });
  }, [token]);

  const accept = async () => {
    if (accepting) return;
    setAccepting(true);

    try {
      const res = await fetch(`/api/invites/${token}`, { method: "POST" });
      const data = await res.json();

      if (data.error) {
        toast("Couldn't accept the invitation", data.message || "Please try again.", { type: "error" });
        setAccepting(false);
        return;
      }

      toast("You're in", `You now manage ${data.shopName}.`, { type: "success" });
      router.push(`/app/shop/${data.shopId}`);
    } catch {
      toast("Couldn't accept the invitation", "Please try again.", { type: "error" });
      setAccepting(false);
    }
  };

  if (loading || status === "loading") {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-20">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
        {problem ? (
          <>
            <h1 className="text-2xl font-black text-white">Invitation unavailable</h1>
            <p className="mt-3 text-sm font-medium text-white/40">{problem}</p>
            <p className="mt-2 text-sm font-medium text-white/40">
              Invitations expire after a week, and each one can only be used once. Ask the shop
              owner to send a new one.
            </p>
            <Link
              href="/app"
              className="mt-6 inline-block rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-white/25 hover:text-white"
            >
              Go to your dashboard
            </Link>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4">
              {invite.shopLogo ? (
                <Image
                  src={`/api/image?url=${encodeURIComponent(invite.shopLogo)}`}
                  width={56}
                  height={56}
                  alt=""
                  className="h-14 w-14 rounded-full object-cover"
                  unoptimized
                />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/5 text-white/30">
                  <FontAwesomeIcon icon={faStore} />
                </span>
              )}
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.3em] text-purple-500">INVITATION</p>
                <h1 className="mt-1 truncate text-2xl font-black text-white">{invite.shopName}</h1>
              </div>
            </div>

            <p className="mt-6 text-sm font-medium text-white/60">
              {invite.invitedBy ? <b className="text-white">{invite.invitedBy}</b> : "A shop owner"}{" "}
              invited <b className="text-white">{invite.invitedWho}</b> to help manage this shop.
            </p>
            <p className="mt-3 text-sm font-medium text-white/40">
              You will be able to edit its products, server modes, promo codes, vouchers and orders.
              Your own account and your own shops stay yours alone.
            </p>

            {status === "authenticated" ? (
              <button
                onClick={accept}
                disabled={accepting}
                className="mt-7 w-full cursor-pointer rounded-xl bg-purple px-4 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FontAwesomeIcon icon={faCheck} className="mr-2 text-xs" />
                {accepting ? "Joining..." : "Accept invitation"}
              </button>
            ) : (
              <button
                onClick={() => signIn("discord", { callbackUrl: window.location.href })}
                className="mt-7 w-full cursor-pointer rounded-xl bg-purple px-4 py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
              >
                <FontAwesomeIcon icon={faDiscord} className="mr-2" />
                Sign in to accept
              </button>
            )}

            <p className="mt-4 text-center font-mono text-[11px] text-white/25">
              expires {new Date(invite.expiresAt).toLocaleDateString()}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
