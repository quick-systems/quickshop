import { msg } from "@/lib/msg";

export const STRIPE_PAYMENT_METHODS_URL = "https://dashboard.stripe.com/settings/payment_methods";

const LABELS = {
  acss_debit: msg("Pre-authorized debit"),
  affirm: "Affirm",
  afterpay_clearpay: msg("Afterpay and Clearpay"),
  alipay: "Alipay",
  alma: "Alma",
  amazon_pay: "Amazon Pay",
  apple_pay: "Apple Pay",
  au_becs_debit: msg("BECS Direct Debit"),
  bacs_debit: msg("Bacs Direct Debit"),
  bancontact: "Bancontact",
  billie: "Billie",
  blik: "BLIK",
  boleto: "Boleto",
  card: msg("Cards"),
  cartes_bancaires: "Cartes Bancaires",
  cashapp: "Cash App Pay",
  customer_balance: msg("Bank transfer"),
  eps: "EPS",
  fpx: "FPX",
  giropay: "giropay",
  google_pay: "Google Pay",
  grabpay: "GrabPay",
  ideal: "iDEAL",
  jcb: "JCB",
  kakao_pay: "Kakao Pay",
  klarna: "Klarna",
  konbini: "Konbini",
  kr_card: msg("Korean cards"),
  link: "Link",
  mb_way: "MB WAY",
  mobilepay: "MobilePay",
  multibanco: "Multibanco",
  naver_pay: "Naver Pay",
  nz_bank_account: msg("NZ bank account"),
  oxxo: "OXXO",
  p24: "Przelewy24",
  pay_by_bank: msg("Pay by Bank"),
  payco: "PAYCO",
  paynow: "PayNow",
  paypal: "PayPal",
  payto: "PayTo",
  pix: "Pix",
  promptpay: "PromptPay",
  revolut_pay: "Revolut Pay",
  samsung_pay: "Samsung Pay",
  satispay: "Satispay",
  sepa_debit: msg("SEPA Direct Debit"),
  sofort: "Sofort",
  swish: "Swish",
  twint: "TWINT",
  us_bank_account: msg("ACH Direct Debit"),
  wechat_pay: "WeChat Pay",
  zip: "Zip",
};

export const METHOD_CURRENCIES = Object.freeze({ blik: ["PLN"], p24: ["EUR", "PLN"], ideal: ["EUR"], bancontact: ["EUR"] });

const FIRST = ["card", "apple_pay", "google_pay", "link"];

export function paymentMethodLabel(type) {
  if (Object.hasOwn(LABELS, type)) return LABELS[type];
  const words = String(type).replace(/_/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : msg("Unknown");
}

function rank(a, b) {
  const ai = FIRST.indexOf(a.type);
  const bi = FIRST.indexOf(b.type);
  if (ai !== -1 || bi !== -1) return (ai === -1 ? FIRST.length : ai) - (bi === -1 ? FIRST.length : bi);
  return a.label.localeCompare(b.label, "en");
}

export function paymentMethodsView(config) {
  const methods = Object.entries(config ?? {})
    .filter(([, value]) => value && typeof value === "object" && typeof value.available === "boolean" && value.display_preference)
    .map(([type, value]) => ({
      type,
      label: paymentMethodLabel(type),
      available: value.available,
      on: value.display_preference.value === "on",
      locked: value.display_preference.overridable === false,
      currencies: METHOD_CURRENCIES[type] ?? null,
    }));
  const pick = (test) => methods.filter(test).sort(rank).map(({ type, label, locked, currencies }) => ({ type, label, locked, currencies }));
  return {
    active: pick((method) => method.available),
    waiting: pick((method) => !method.available && method.on),
    off: methods.filter((method) => !method.available && !method.on).length,
  };
}

export function shopPaymentMethodConfiguration(env = process.env) {
  const id = String(env.STRIPE_SHOP_PAYMENT_METHOD_CONFIGURATION ?? "").trim();
  return /^pmc_[A-Za-z0-9]{8,64}$/.test(id) ? id : null;
}

export function checkoutPaymentMethodParams(env = process.env) {
  const id = shopPaymentMethodConfiguration(env);
  return id ? { payment_method_configuration: id } : {};
}

export function pickConfiguration(configs, { parent = null, application = null } = {}) {
  const usable = (Array.isArray(configs) ? configs : []).filter((config) => config && config.active !== false);
  if (parent) return usable.find((config) => config.parent === parent) ?? null;
  const ours = application ? usable.filter((config) => config.application === application) : [];
  const pool = ours.length ? ours : usable;
  return pool.find((config) => config.is_default && config.parent) ?? pool.find((config) => config.is_default) ?? null;
}

export async function accountPaymentMethods(stripe, accountId, env = process.env) {
  const list = await stripe.paymentMethodConfigurations.list({ limit: 100 }, { stripeAccount: accountId });
  const application = /^ca_[A-Za-z0-9]+$/.test(String(env.STRIPE_CONNECT_APPLICATION_ID ?? "")) ? env.STRIPE_CONNECT_APPLICATION_ID : null;
  const config = pickConfiguration(list?.data, { parent: shopPaymentMethodConfiguration(env), application });
  if (!config) return null;
  return paymentMethodsView(config);
}
