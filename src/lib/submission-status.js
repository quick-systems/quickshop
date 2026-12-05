export const STATUS_LABELS = {
  draft: "Draft",
  submitted: "Submitted",
  in_review: "In review",
  approved: "Approved",
  merging: "Merging",
  merged: "Merged",
  merge_failed: "In review",
  publishing: "Publishing",
  publish_failed: "Merged",
  rejected: "Rejected",
  published: "Published",
  withdrawn: "Withdrawn",
  error: "Error",
};

export const STATUS_STYLES = {
  draft: "border-white/10 text-white/50",
  submitted: "border-sky-500/30 text-sky-400",
  in_review: "border-amber-500/30 text-amber-400",
  approved: "border-emerald-500/30 text-emerald-400",
  merging: "border-emerald-500/30 text-emerald-400",
  merged: "border-emerald-500/30 text-emerald-400",
  merge_failed: "border-amber-500/30 text-amber-400",
  publishing: "border-emerald-500/30 text-emerald-400",
  publish_failed: "border-emerald-500/30 text-emerald-400",
  rejected: "border-red-500/30 text-red-400",
  published: "border-purple-500/40 text-purple-400",
  withdrawn: "border-white/10 text-white/30",
  error: "border-red-500/40 text-red-400",
};

export const PR_STATE_LABELS = { open: "PR open", closed: "PR closed", merged: "PR merged" };

export const TIMELINE_STEPS = Object.freeze([
  { key: "submitted", label: "Submitted" },
  { key: "in_review", label: "In review" },
  { key: "approved", label: "Approved" },
  { key: "published", label: "Published" },
]);

const TIMELINE_STEP_OF = { merge_failed: "in_review", merging: "approved", merged: "approved", publishing: "approved", publish_failed: "approved" };

const ENDINGS = {
  rejected: { label: "Changes requested", state: "failed" },
  withdrawn: { label: "Withdrawn", state: "stopped" },
  error: { label: "Error", state: "failed" },
};

const STATUS_HINTS = {
  submitted: "Waiting for a reviewer to pick it up.",
  in_review: "A reviewer is checking the theme.",
  approved: "Approved. It goes live once the pull request is merged and published.",
  merging: "Approved. The pull request is being merged.",
  merged: "Approved and merged. It goes live in a moment.",
  merge_failed: "A reviewer is checking the theme.",
  publishing: "Approved and merged. It is being published.",
  publish_failed: "Approved and merged. It goes live in a moment.",
  published: "Live in the theme store.",
  rejected: "The reviewer asked for changes. Your draft is editable again.",
  withdrawn: "This submission was withdrawn and will not be reviewed.",
  error: "Something went wrong with this submission. Refresh the status or submit again.",
};

export function statusHint(status) {
  return STATUS_HINTS[status] ?? null;
}

export function submissionTimeline(item) {
  const status = item?.status;
  const created = item?.createdAt ?? null;
  const updated = item?.updatedAt ?? null;
  const ending = ENDINGS[status];
  if (ending) {
    return [
      { key: "submitted", label: "Submitted", state: "done", at: created },
      { key: status, label: ending.label, state: ending.state, at: updated },
    ];
  }
  const reached = Math.max(0, TIMELINE_STEPS.findIndex((step) => step.key === (TIMELINE_STEP_OF[status] ?? status)));
  return TIMELINE_STEPS.map((step, index) => {
    let state = "upcoming";
    if (index < reached || (index === reached && status === "published")) state = "done";
    else if (index === reached) state = "current";
    const at = index === 0 ? created : index === reached && index > 0 ? updated : null;
    return { key: step.key, label: step.label, state, at };
  });
}

export const GITHUB_RESULTS = {
  connected: { type: "success", title: "GitHub connected", text: "You can now submit themes for review." },
  denied: { type: "error", title: "GitHub not connected", text: "The GitHub authorisation was cancelled." },
  invalid: { type: "error", title: "GitHub not connected", text: "The connection request expired or did not match. Try again." },
  scope: { type: "error", title: "GitHub not connected", text: "quickshop needs the public_repo permission to open pull requests." },
  busy: { type: "error", title: "GitHub is busy", text: "GitHub rate limit reached. Try again in a few minutes." },
  unavailable: { type: "error", title: "GitHub not available", text: "GitHub connection is not configured on this server." },
  signin: { type: "error", title: "Sign in first", text: "Sign in to quickshop, then connect GitHub again." },
  error: { type: "error", title: "GitHub not connected", text: "Something went wrong while connecting GitHub. Try again." },
};
