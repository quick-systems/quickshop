import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderRefund } from "@/lib/email-templates";
import { formatMoney } from "@/lib/currencies";
import { paymentDocuments, stripeDocumentUrl } from "@/lib/billing-documents";

export async function mailBuyerRefund(stripe, { order, shopName, stripeAccount, creditNotes = [] }) {
  if (!order?.customerEmail || !isMailConfigured()) return false;
  try {
    const documents = await paymentDocuments(stripe, { paymentIntentId: order.paymentIntentId, stripeAccount });
    const creditNotePdf = creditNotes.map((note) => stripeDocumentUrl(note?.pdf)).find(Boolean) ?? null;
    await sendMail({
      to: order.customerEmail,
      subject: `Your refund from ${shopName || "the shop"}`,
      html: renderRefund({
        shopName: shopName || "Shop",
        orderId: order.id,
        total: formatMoney(Number(order.price), order.currency),
        documents: { ...documents, creditNotePdf },
      }),
    });
    return true;
  } catch (error) {
    console.error(`refund email for order ${order.id} failed:`, error?.message ?? error);
    return false;
  }
}
