import { escapeHtml } from "@/lib/utils";

const PURPLE = "#a855f7";
const RED = "#f04d4d";

function layout({ eyebrow, title, lead, body = "", cta, note, accent = PURPLE }) {
  return `
  <div style="background:#0a0a0c;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#ddd;">
    <div style="max-width:520px;margin:0 auto;background:#0d0d0f;border:1px solid #1c1c22;border-radius:16px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:1px solid #1c1c22;">
        <p style="margin:0;font-size:11px;letter-spacing:3px;color:${accent};">${escapeHtml(eyebrow).toUpperCase()}</p>
        <h1 style="margin:8px 0 0;font-size:22px;color:#fff;">${escapeHtml(title)}</h1>
        ${lead ? `<p style="margin:8px 0 0;font-size:13px;line-height:20px;color:#8a8a90;">${lead}</p>` : ""}
      </div>
      <div style="padding:24px 28px;">
        ${body}
        ${cta ? button(cta.href, cta.label, accent) : ""}
        ${note ? `<p style="margin:20px 0 0;font-size:12px;line-height:18px;color:#5a5a60;">${note}</p>` : ""}
      </div>
      <div style="padding:16px 28px;border-top:1px solid #1c1c22;">
        <p style="margin:0;font-size:11px;color:#5a5a60;">quickshop &middot; <a href="https://quickshop.kotelek.dev" style="color:#5a5a60;">quickshop.kotelek.dev</a></p>
      </div>
    </div>
  </div>`;
}

function button(href, label, accent) {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;margin-top:20px;padding:12px 22px;background:${accent};color:#fff;font-weight:700;font-size:14px;text-decoration:none;border-radius:12px;">${escapeHtml(label)}</a>`;
}

function rows(pairs) {
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;">${pairs
    .filter(([, value]) => value != null && value !== "")
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 0;color:#8a8a90;">${escapeHtml(label)}</td><td style="padding:6px 0;color:#fff;font-weight:600;text-align:right;">${escapeHtml(value)}</td></tr>`
    )
    .join("")}</table>`;
}

export function renderShopInvite({ shopName, inviterName, link, expiresInDays }) {
  return layout({
    eyebrow: shopName,
    title: "You have been invited to manage a shop",
    lead: `<b style="color:#fff;">${escapeHtml(inviterName || "A shop owner")}</b> invited you to help run <b style="color:#fff;">${escapeHtml(shopName)}</b> on quickshop.`,
    body: `<p style="margin:0 0 4px;font-size:14px;line-height:21px;color:#8a8a90;">Accepting gives you the same view of this shop as its owner: products, server modes, promo codes, vouchers and orders. It does not touch your own account, your own shops or their payouts.</p>`,
    cta: { href: link, label: "Accept the invitation" },
    note: `The link is single use and expires in ${expiresInDays} days. You will be asked to sign in with Discord first. If you were not expecting this, ignore this email - nothing happens until you accept.`,
  });
}

export function renderInviteAccepted({ shopName, memberName, shopLink }) {
  return layout({
    eyebrow: shopName,
    title: "Your invitation was accepted",
    lead: `<b style="color:#fff;">${escapeHtml(memberName)}</b> now manages <b style="color:#fff;">${escapeHtml(shopName)}</b> with you.`,
    body: `<p style="margin:0;font-size:14px;line-height:21px;color:#8a8a90;">They can edit the shop, its products and its orders. They cannot delete the shop, change who else is on the team, or see anything about your account or your other shops.</p>`,
    cta: { href: shopLink, label: "Manage the team" },
    note: "Did not expect this? Remove them from the shop's team page and the access is gone immediately.",
  });
}

export function renderAccessRemoved({ shopName }) {
  return layout({
    eyebrow: shopName,
    title: "Your access has been removed",
    lead: `You no longer manage <b style="color:#fff;">${escapeHtml(shopName)}</b>.`,
    body: `<p style="margin:0;font-size:14px;line-height:21px;color:#8a8a90;">Your own account and any shops of your own are untouched. If this looks like a mistake, ask the shop's owner to invite you again.</p>`,
  });
}

export function renderWelcome({ name, link }) {
  return layout({
    eyebrow: "quickshop",
    title: `Welcome${name ? `, ${name}` : ""}`,
    lead: "Your account is ready. A shop takes about five minutes to put together.",
    body: `<p style="margin:0 0 4px;font-size:14px;line-height:21px;color:#8a8a90;">Create a shop, add the products you sell or import them from Tebex or CraftingStore, connect Stripe so the money reaches you, install a theme to open the store, then install the Minecraft plugin so purchases are delivered in game without you being online.</p>`,
    cta: { href: link, label: "Open your dashboard" },
    note: "You are getting this because an account was created with this email address on quickshop.kotelek.dev.",
  });
}

export function renderOrderAlert({ shopName, title, lead, details, link }) {
  return layout({
    eyebrow: shopName,
    title,
    lead: escapeHtml(lead),
    body: rows(details),
    cta: link ? { href: link, label: "Open the order" } : null,
    accent: RED,
  });
}

function documentLinks({ receiptUrl, invoiceUrl, invoicePdf, invoiceNumber, creditNotePdf } = {}) {
  const links = [
    invoicePdf ? [invoicePdf, `Invoice${invoiceNumber ? ` ${invoiceNumber}` : ""} (PDF)`] : null,
    !invoicePdf && invoiceUrl ? [invoiceUrl, `Invoice${invoiceNumber ? ` ${invoiceNumber}` : ""}`] : null,
    creditNotePdf ? [creditNotePdf, "Credit note (PDF)"] : null,
    receiptUrl ? [receiptUrl, "Stripe receipt"] : null,
  ].filter(Boolean);
  if (!links.length) return "";
  return `<p style="margin:16px 0 0;font-size:13px;line-height:20px;color:#8a8a90;">${links
    .map(([href, label]) => `<a href="${escapeHtml(href)}" style="color:${PURPLE};font-weight:600;">${escapeHtml(label)}</a>`)
    .join(" &middot; ")}</p>`;
}

function sellerLine(shopName) {
  return `<p style="margin:16px 0 0;font-size:12px;line-height:18px;color:#8a8a90;">Sold by <b style="color:#fff;">${escapeHtml(shopName)}</b>, paid to the shop's own Stripe account. For an invoice or any question about the order, contact the shop.</p>`;
}

export function renderReceipt({ shopName, orderId, nickname, items, total, documents }) {
  const list =
    items && items.length
      ? items
          .map(
            (it) =>
              `<tr><td style="padding:8px 0;color:#fff;font-weight:600;">${escapeHtml(it.name)}${
                it.qty > 1 ? ` <span style="color:#8a8a90;">x${escapeHtml(String(it.qty))}</span>` : ""
              }</td></tr>`
          )
          .join("")
      : `<tr><td style="padding:8px 0;color:#8a8a90;">Your order</td></tr>`;

  return layout({
    eyebrow: shopName,
    title: "Thanks for your purchase",
    lead: `Your items are delivered in-game automatically${
      nickname ? ` to <b style="color:#fff;">${escapeHtml(nickname)}</b>` : ""
    }. Hop on and enjoy.`,
    body: `
      <p style="margin:0 0 8px;font-size:11px;letter-spacing:2px;color:#8a8a90;">ITEMS</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">${list}</table>
      <div style="margin-top:16px;padding-top:16px;border-top:1px solid #1c1c22;">
        ${rows([["Total paid", total]])}
      </div>
      ${documentLinks(documents)}
      ${sellerLine(shopName)}`,
    note: `Order ${escapeHtml(orderId)}. Keep this email as your receipt.`,
  });
}

export function renderRefund({ shopName, orderId, total, documents }) {
  return layout({
    eyebrow: shopName,
    title: "Your order was refunded",
    lead: `<b style="color:#fff;">${escapeHtml(shopName)}</b> refunded your order. The money goes back to the card or account you paid with, usually within 5 to 10 business days.`,
    body: `
      ${rows([["Order", orderId], ["Refunded", total]])}
      ${documentLinks(documents)}
      ${sellerLine(shopName)}`,
    note: "Items that were already delivered in game may be removed by the shop.",
  });
}

export function renderDeleteConfirmation({ name, link, expiresInMinutes = 30 }) {
  return layout({
    eyebrow: "account",
    title: "Confirm account removal",
    lead: `Hello ${escapeHtml(name || "there")} - this removes your quickpay and quickshop accounts, with every shop, product and order.`,
    body: `<p style="margin:0;font-size:14px;line-height:21px;color:#8a8a90;">There is no undo, and the data cannot be recovered afterwards.</p>`,
    cta: { href: link, label: "Delete my account" },
    note: `The link expires in ${expiresInMinutes} minutes. If you did not ask for this, ignore this email and nothing happens.`,
    accent: RED,
  });
}
