"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faCopy, faCrown, faEnvelope, faTrash, faUserPlus } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import Loader from "@/components/Loader";
import { useToast } from "@/components/ToastContext";
import { usePopup } from "@/components/PopUpContext";

/** A person on the team, owner or member. */
function PersonRow({ name, email, image, badge, action }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
      {image ? (
        <Image src={image} width={40} height={40} alt="" className="h-10 w-10 rounded-full object-cover" unoptimized />
      ) : (
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white/40">
          {(name || email || "?").slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-white">{name || email || "Unknown"}</p>
        {email && <p className="truncate font-mono text-xs text-white/30">{email}</p>}
      </div>
      {badge}
      {action}
    </div>
  );
}

export default function TeamPage() {
  const { data: session, status } = useSession();
  const { id } = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { showPopup } = usePopup();

  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [identifier, setIdentifier] = useState("");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
  }, [status]);

  const load = () => {
    fetch(`/api/shops/${id}/members`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) router.push("/app");
        else setTeam(d);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
        router.push("/app");
      });
  };

  useEffect(() => {
    if (status === "authenticated" && id) load();
  }, [status, id]);

  const invite = async (event) => {
    event.preventDefault();
    if (inviting || !identifier.trim()) return;
    setInviting(true);

    try {
      const res = await fetch(`/api/shops/${id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();

      if (data.error) {
        toast("Couldn't send the invitation", data.message || "Please try again.", { type: "error" });
      } else if (data.emailed) {
        toast("Invitation sent", `${data.invite.label} has an email with the link.`, { type: "success" });
        setIdentifier("");
        load();
      } else {
        // No address to send to - a Discord handle with no account here yet.
        // The invitation exists; the owner just has to pass the link on.
        navigator.clipboard?.writeText(data.invite.link).catch(() => {});
        toast(
          "Invitation created",
          "We had no email address for them, so the link is on your clipboard - send it over.",
          { type: "success" }
        );
        setIdentifier("");
        load();
      }
    } catch {
      toast("Couldn't send the invitation", "Please try again.", { type: "error" });
    }

    setInviting(false);
  };

  const removeMember = (member) => {
    const mine = member.isYou;
    const doRemove = () => {
      fetch(`/api/shops/${id}/members/${member.id}`, { method: "DELETE" })
        .then((r) => r.json())
        .then((d) => {
          if (d.error) return toast("Couldn't remove them", d.message || "", { type: "error" });
          if (d.left) router.push("/app");
          else {
            toast("Removed", `${member.name || member.email} no longer manages this shop.`);
            load();
          }
        })
        .catch(() => toast("Couldn't remove them", "", { type: "error" }));
    };

    showPopup(
      mine ? "Leave this shop?" : "Remove this person?",
      mine
        ? "You will lose access to this shop straight away. The owner can invite you back."
        : `${member.name || member.email} loses access to this shop straight away.`,
      null,
      null,
      doRemove,
      mine ? "Leave shop" : "Remove them",
      "Cancel",
      true
    );
  };

  const revokeInvite = (inviteId) => {
    fetch(`/api/shops/${id}/invites/${inviteId}`, { method: "DELETE" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) return toast("Couldn't revoke it", d.message || "", { type: "error" });
        toast("Invitation revoked", "That link no longer works.");
        load();
      })
      .catch(() => toast("Couldn't revoke it", "", { type: "error" }));
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex h-screen items-center justify-center md:pl-72">
        <Loader />
      </div>
    );
  }

  if (!team) return null;

  return (
    <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <div>
          <Link
            href={`/app/shop/${id}`}
            className="text-sm font-bold text-white/40 transition-colors duration-200 hover:text-purple-500"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back to shop
          </Link>
          <h1 className="mt-4 text-3xl font-black text-white">Team</h1>
          <p className="mt-2 text-sm font-medium text-white/40">
            Everyone here manages this shop: its products, modes, codes, vouchers and orders. Only
            you can delete the shop, change this list, or touch your own account.
          </p>
        </div>

        {team.isOwner && (
          <form onSubmit={invite} className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
            <h2 className="text-lg font-bold text-white">Invite someone</h2>
            <p className="mt-2 text-sm font-medium text-white/40">
              By email address, or by their Discord username - the @handle, not their display name.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="teammate@example.com or username"
                className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/60"
              />
              <button
                type="submit"
                disabled={inviting}
                className="cursor-pointer rounded-xl bg-purple px-5 py-2.5 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FontAwesomeIcon icon={faUserPlus} className="mr-2 text-xs" />
                {inviting ? "Sending..." : "Invite"}
              </button>
            </div>
          </form>
        )}

        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
          <h2 className="text-lg font-bold text-white">People</h2>
          <div className="mt-5 grid gap-2">
            <PersonRow
              name={team.owner.name}
              email={team.owner.email}
              image={team.owner.image}
              badge={
                <span className="flex shrink-0 items-center gap-2 rounded-full border border-purple-500/40 px-3 py-1 text-xs font-bold text-purple-400">
                  <FontAwesomeIcon icon={faCrown} className="text-[10px]" />
                  Owner
                </span>
              }
            />

            {team.members.map((member) => (
              <PersonRow
                key={member.id}
                name={member.name}
                email={member.email}
                image={member.image}
                badge={
                  member.isYou ? (
                    <span className="shrink-0 rounded-full border border-white/10 px-3 py-1 text-xs font-bold text-white/40">
                      You
                    </span>
                  ) : null
                }
                action={
                  team.isOwner || member.isYou ? (
                    <button
                      onClick={() => removeMember(member)}
                      aria-label={member.isYou ? "Leave this shop" : "Remove this member"}
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500"
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  ) : null
                }
              />
            ))}

            {team.members.length === 0 && (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm font-medium text-white/30">
                Nobody else manages this shop yet.
              </p>
            )}
          </div>
        </div>

        {team.invites.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
            <h2 className="text-lg font-bold text-white">Pending invitations</h2>
            <div className="mt-5 grid gap-2">
              {team.invites.map((invite) => (
                <div
                  key={invite.id}
                  className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4"
                >
                  <FontAwesomeIcon
                    icon={invite.email ? faEnvelope : faDiscord}
                    className="text-white/30"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-white">{invite.label}</p>
                    <p className="font-mono text-xs text-white/30">
                      expires {new Date(invite.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  {invite.link && (
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(invite.link);
                        toast("Copied", "Invitation link copied to your clipboard.");
                      }}
                      aria-label="Copy the invitation link"
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                      <FontAwesomeIcon icon={faCopy} />
                    </button>
                  )}
                  {team.isOwner && (
                    <button
                      onClick={() => revokeInvite(invite.id)}
                      aria-label="Revoke this invitation"
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500"
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
