import { formatMoney } from "@/lib/currencies";
import { siteUrl } from "@/lib/custom-domain-server";
import { publicMotd } from "@/lib/motd";
import { SHOWCASE_LOCALE_CODES } from "@/lib/showcase-locales";
import { PREVIEW_SHOP_ID } from "@/lib/theme-preview";

// The demo store the homepage runs inside the real storefront: the theme preview
// sample with product art, descriptions, a sale price and a per-order limit, in a
// few storefront languages. Checkout and vouchers stay off, as in every preview.

const CURRENCY = { en: "USD", pl: "PLN", de: "EUR", es: "EUR", fr: "EUR", pt: "BRL" };

// Prices per currency: VIP, MVP, Legend, vote keys, epic key, trail, and the MVP price before the sale.
const PRICES = {
  USD: [4.99, 9.99, 19.99, 1.49, 2.99, 3.49, 12.99],
  PLN: [19.99, 39.99, 79.99, 5.99, 11.99, 14.99, 49.99],
  EUR: [4.49, 8.99, 17.99, 1.29, 2.79, 3.29, 11.99],
  BRL: [24.9, 49.9, 99.9, 7.9, 14.9, 17.9, 64.9],
};

const ART = ["vip-rank", "mvp-rank", "legend-rank", "vote-key", "epic-key", "particle-trail"];

const TEXT = {
  en: {
    categories: ["Ranks", "Crate keys", "Cosmetics"],
    names: ["VIP rank", "MVP rank", "Legend rank", "Vote key x5", "Epic key", "Particle trail"],
    descriptions: [
      "Coloured chat, /hat and two extra homes.",
      "Everything in VIP, plus /fly in the lobby and a monthly crate.",
      "Every perk on the network, for good.",
      "Five keys for the vote crate.",
      "One spin of the epic crate.",
      "An emerald trail that follows you around spawn.",
    ],
    motd: {
      title: "Summer season is live",
      body: "New **skyblock** islands and a fresh *survival* map are open.",
      highlight: "Double vote rewards all weekend",
    },
  },
  pl: {
    categories: ["Rangi", "Klucze", "Kosmetyki"],
    names: ["Ranga VIP", "Ranga MVP", "Ranga Legenda", "Klucz głosowania x5", "Epicki klucz", "Ślad cząsteczek"],
    descriptions: [
      "Kolorowy czat, /hat i dwa dodatkowe domy.",
      "Wszystko z VIP, do tego /fly w lobby i skrzynka co miesiąc.",
      "Każdy bonus na serwerze, na zawsze.",
      "Pięć kluczy do skrzynki za głosy.",
      "Jedno otwarcie epickiej skrzynki.",
      "Szmaragdowy ślad, który ciągnie się za tobą na spawnie.",
    ],
    motd: {
      title: "Sezon letni wystartował",
      body: "Nowe wyspy **skyblock** i świeża mapa *survival* już czekają.",
      highlight: "Podwójne nagrody za głosy przez cały weekend",
    },
  },
  de: {
    categories: ["Ränge", "Kistenschlüssel", "Kosmetik"],
    names: ["VIP-Rang", "MVP-Rang", "Legenden-Rang", "Vote-Schlüssel x5", "Episch-Schlüssel", "Partikelspur"],
    descriptions: [
      "Farbiger Chat, /hat und zwei zusätzliche Homes.",
      "Alles aus VIP, dazu /fly in der Lobby und eine Kiste pro Monat.",
      "Jeder Vorteil im Netzwerk, für immer.",
      "Fünf Schlüssel für die Vote-Kiste.",
      "Eine Drehung der epischen Kiste.",
      "Eine Smaragdspur, die dir am Spawn folgt.",
    ],
    motd: {
      title: "Die Sommersaison läuft",
      body: "Neue **Skyblock**-Inseln und eine frische *Survival*-Map sind offen.",
      highlight: "Doppelte Vote-Belohnungen am ganzen Wochenende",
    },
  },
  es: {
    categories: ["Rangos", "Llaves", "Cosméticos"],
    names: ["Rango VIP", "Rango MVP", "Rango Leyenda", "Llave de voto x5", "Llave épica", "Estela de partículas"],
    descriptions: [
      "Chat con color, /hat y dos casas extra.",
      "Todo lo de VIP, más /fly en el lobby y un cofre al mes.",
      "Todas las ventajas de la red, para siempre.",
      "Cinco llaves para el cofre de votos.",
      "Una tirada del cofre épico.",
      "Una estela esmeralda que te sigue por el spawn.",
    ],
    motd: {
      title: "La temporada de verano ya está aquí",
      body: "Nuevas islas de **skyblock** y un mapa de *survival* recién abierto.",
      highlight: "Recompensas de voto dobles todo el fin de semana",
    },
  },
  fr: {
    categories: ["Grades", "Clés", "Cosmétiques"],
    names: ["Grade VIP", "Grade MVP", "Grade Légende", "Clé de vote x5", "Clé épique", "Traînée de particules"],
    descriptions: [
      "Chat en couleur, /hat et deux homes en plus.",
      "Tout le VIP, plus /fly au lobby et une caisse par mois.",
      "Tous les avantages du réseau, pour toujours.",
      "Cinq clés pour la caisse de vote.",
      "Un tirage de la caisse épique.",
      "Une traînée d'émeraude qui vous suit au spawn.",
    ],
    motd: {
      title: "La saison d'été est lancée",
      body: "De nouvelles îles **skyblock** et une carte *survie* toute neuve sont ouvertes.",
      highlight: "Récompenses de vote doublées tout le week-end",
    },
  },
  pt: {
    categories: ["Cargos", "Chaves", "Cosméticos"],
    names: ["Cargo VIP", "Cargo MVP", "Cargo Lenda", "Chave de voto x5", "Chave épica", "Rastro de partículas"],
    descriptions: [
      "Chat colorido, /hat e duas casas extras.",
      "Tudo do VIP, mais /fly no lobby e uma caixa por mês.",
      "Todas as vantagens da rede, para sempre.",
      "Cinco chaves para a caixa de votos.",
      "Um giro na caixa épica.",
      "Um rastro de esmeralda que te segue pelo spawn.",
    ],
    motd: {
      title: "A temporada de verão começou",
      body: "Novas ilhas de **skyblock** e um mapa de *sobrevivência* novinho estão abertos.",
      highlight: "Recompensas de voto em dobro o fim de semana todo",
    },
  },
};

const CATEGORY_IDS = ["cat_ranks", "cat_keys", "cat_cosmetics"];
const CATEGORY_ART = ["mvp-rank", "epic-key", "particle-trail"];
const PRODUCT_IDS = ["prod_vip", "prod_mvp", "prod_legend", "prod_key_vote", "prod_key_epic", "prod_trail"];
const PRODUCT_CATEGORY = [0, 0, 0, 1, 1, 2];
const BUYERS = [
  ["Steve", 84.5],
  ["Alex", 61.2],
  ["Notch", 40],
  ["Herobrine", 22.75],
  ["Jeb_", 9.99],
];

export function showcaseLocale(value) {
  return SHOWCASE_LOCALE_CODES.includes(value) ? value : null;
}

export function showcaseSample(locale = "en", origin = siteUrl()) {
  const code = showcaseLocale(locale) ?? "en";
  const text = TEXT[code];
  const currency = CURRENCY[code];
  const prices = PRICES[currency];
  const art = (name) => `${origin}/demo/items/${name}.png`;
  const rate = prices[1] / PRICES.USD[1];

  return {
    shop: { id: PREVIEW_SHOP_ID, name: "Blockhaven Network", logo: "/logo.png", currency, locale: code, networkIp: "play.example.net" },
    categories: CATEGORY_IDS.map((id, index) => ({ id, name: text.categories[index], icon: art(CATEGORY_ART[index]) })),
    products: PRODUCT_IDS.map((id, index) => ({
      id,
      name: text.names[index],
      icon: art(ART[index]),
      categoryId: CATEGORY_IDS[PRODUCT_CATEGORY[index]],
      price: prices[index],
      priceLabel: formatMoney(prices[index], currency),
      description: text.descriptions[index],
      compareAtLabel: id === "prod_mvp" ? formatMoney(prices[6], currency) : null,
      maxPerOrder: id === "prod_key_epic" ? 10 : null,
    })),
    topBuyers: BUYERS.map(([nickname, total]) => ({ nickname, total: formatMoney(Math.round(total * rate * 100) / 100, currency) })),
    players: { online: 128 },
    motd: publicMotd({
      enabled: true,
      title: text.motd.title,
      body: text.motd.body,
      highlight: { text: text.motd.highlight, tone: "success" },
    }),
  };
}
