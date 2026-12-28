// Danish documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Danish versions show them.
import { ANALYTICS_DAYS, PLATFORM_FEE_PERCENT } from "@/lib/config";
import { CURRENCIES, formatMoney, minimumOrder } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { MOTD_LIMITS } from "@/lib/motd";
import { COMMAND_PRESETS, COMMAND_VARIABLES } from "@/lib/product-commands";
import { PRODUCT_LIMITS, productPriceLimits } from "@/lib/product-input";
import { MAX_CODE_LENGTH, MAX_USAGE_LIMIT } from "@/lib/promo-code-form";
import { MAX_NETWORK_ADDRESS, MAX_SHOP_NAME } from "@/lib/shop-settings";
import { PLAN_CURRENCIES, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";
import { API_REQUESTS_PER_MINUTE, MAX_API_KEYS } from "@/lib/api-limits";
import { ORDER_PAGE_DEFAULT, ORDER_PAGE_MAX } from "@/lib/order-cursor";
import { MAX_PALETTES } from "@/lib/theme-contract";
import { customDomainPlans, customDomainsEnabled, proxyHost } from "@/lib/custom-domain-server";
import { domainConnectConfig } from "@/lib/domain-connect";
import { MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";

export const CURRENCY_NAMES_DA = Object.freeze({
  PLN: "polsk zloty",
  EUR: "euro",
  USD: "amerikansk dollar",
  GBP: "britisk pund",
  CAD: "canadisk dollar",
  AUD: "australsk dollar",
  CHF: "schweizerfranc",
  SEK: "svensk krone",
  NOK: "norsk krone",
  DKK: "dansk krone",
  CZK: "tjekkisk koruna",
  BRL: "brasiliansk real",
  JPY: "japansk yen",
});

export const LANGUAGE_NAMES_DA = Object.freeze({
  en: "engelsk",
  pl: "polsk",
  de: "tysk",
  fr: "fransk",
  es: "spansk",
  it: "italiensk",
  pt: "portugisisk (Brasilien)",
  nl: "hollandsk",
  sv: "svensk",
  nb: "norsk",
  da: "dansk",
  fi: "finsk",
  cs: "tjekkisk",
  sk: "slovakisk",
  hu: "ungarsk",
  ro: "rumænsk",
  tr: "tyrkisk",
  uk: "ukrainsk",
  ja: "japansk",
});

export const VARIABLE_DESCRIPTIONS_DA = Object.freeze({
  player: "Købers Minecraft-brugernavn",
  product: "Navnet på dette produkt",
  price: "Prisen for ét stk. i din butik, før rabatkoder",
  currency: "Din butiks valutakode",
  shop: "Din butiks navn",
  order_id: "Ordre-ID, nyttigt i logs og når du hjælper en køber",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Ingen" : formatPercent(PLANS[id].feePercent));
const SHOP_LIMIT = PLANS.BASIC.maxShops;
// The plan table reads every limit and feature from the catalog, Free, Pro and Network in that order.
const PLAN_ORDER = ["BASIC", "PRO", "NETWORK"];
const planHas = (feature, yes, no) => PLAN_ORDER.map((id) => (PLANS[id].features[feature] ? yes : no));
const planCount = (key, unlimited) => PLAN_ORDER.map((id) => (PLANS[id].limits[key] == null ? unlimited : String(PLANS[id].limits[key])));
const planSeats = (none, withRoles) =>
  PLAN_ORDER.map((id) => {
    const seats = PLANS[id].limits.teamMembers;
    if (!seats) return none;
    return PLANS[id].features.advancedRoles ? withRoles.replace("{n}", seats) : String(seats);
  });
const FREE_LIMITS = PLANS.BASIC.limits;
const PRO_LIMITS = PLANS.PRO.limits;
const NETWORK_LIMITS = PLANS.NETWORK.limits;
const currencyName = (currency) => CURRENCY_NAMES_DA[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_DA[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("da-DK");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("da-DK")} til ${max.toLocaleString("da-DK")}`];
});

const CUSTOM_DOMAIN = {
  section: "Salg",
  slug: "custom-domain",
  title: "Eget domæne",
  summary: "Åbn din butik på dit eget domæne, for eksempel shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Din butik kan køre på et domæne, du ejer, for eksempel shop.example.com, i stedet for på et quickshop-link. Betaling, plugin og levering fungerer på samme måde. Efter betalingen hos Stripe vender købere tilbage til dit domæne, og quickshop-linket virker stadig.",
    },
    { type: "heading", text: "Opsætning" },
    {
      type: "steps",
      items: [
        "Åbn butikkens »Indstillinger«, find »Eget domæne«, skriv dit domæne og klik på »Tilføj domæne«. Dashboardet viser, hvor du styrer domænets DNS, for eksempel hos Cloudflare.",
        DOMAIN_CONNECT
          ? "Hvis dashboardet tilbyder »Forbind med Cloudflare«, så klik på det, log ind hos Cloudflare om nødvendigt, og godkend ændringen. Cloudflare tilføjer begge records med »DNS only« og sender dig tilbage til »Indstillinger«, hvor DNS tjekker sig selv. Ellers, eller hvis du foretrækker det, klik på »Tilføj records manuelt«."
          : "Log ind der, hvor du styrer domænets DNS (hos din registrator, Cloudflare, OVH og så videre).",
        `${DOMAIN_CONNECT ? "For at tilføje records manuelt skal du oprette" : "Opret"} hver af dem præcis som i tabellen i dashboardet: type, navn, værdi og, i Cloudflare, »Proxy status« sat til »DNS only«.`,
        "Vent et par minutter, og klik på »Check DNS«. Når begge tjek er bestået, får domænet status »Live«.",
        "Åbn domænet. Det første besøg kan tage et par sekunder, fordi HTTPS-certifikatet udstedes da.",
      ],
    },
    { type: "heading", text: "Records" },
    {
      type: "table",
      columns: ["Dit domæne", "Record", "Værdi", "Proxy"],
      rows: [
        ["Subdomæne, f.eks. shop.example.com", "CNAME med navnet shop", PROXY_HOST, "DNS only"],
        ["Rodomæne, f.eks. example.com", "A-record med navnet @", "IP-adressen vist i dashboardet", "DNS only"],
        ["Alle", "TXT med navnet _quickshop.shop (eller _quickshop for et rodomæne)", "quickshop-verify= og koden vist i dashboardet", "Ingen proxy"],
      ],
    },
    {
      type: "p",
      text: "TXT-recorden bekræfter, at domænet er dit, og binder det til denne butik, så ingen andre kan forbinde det. Slet den ikke. Navnene skrives relativt til dit domæne, som de fleste DNS-udbydere ønsker det: shop, @ eller _quickshop.shop. Hvis din udbyder kræver det fulde navn, for eksempel _quickshop.shop.example.com, så brug det grå navn, dashboardet viser under hver record.",
    },
    {
      type: "note",
      text: "I Cloudflare skal CNAME- eller A-recorden stå på »DNS only« (grå sky), aldrig »Proxied« (orange sky). Den orange sky skjuler quickshop-adressen, så »Check DNS« bliver ikke bestået, og domænet får ikke HTTPS-certifikat. Dashboardet skriver »DNS only« ved hver record, der har en proxy-kontakt.",
    },
    {
      type: "note",
      text: `Et subdomæne er det enkleste. Hos de fleste udbydere kan et rodomæne ikke have en CNAME-record, så det bruger en A-record. ALIAS, ANAME eller CNAME flattening på rodomænet, der peger på ${PROXY_HOST}, virker også. En butik kan bruge dit domæne (example.com) eller ét subdomæne af det (shop.example.com), ikke et dybere som a.shop.example.com.`,
    },
    { type: "heading", text: "Hvor lang tid det tager" },
    {
      type: "p",
      text: "De fleste udbydere publicerer nye records på få minutter, nogle på få timer, og i sjældne tilfælde tager det op til 48 timer. »Check DNS« slår recordsene op påny hver gang, så hvis et tjek ikke er bestået endnu, kan du klikke på det senere. En ændret record kan blive i cache, så længe dens gamle TTL var, så en TTL på 300 sekunder hjælper under opsætningen.",
    },
    { type: "heading", text: "Planer og team" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Eget domæne virker på alle planer."
        : "Eget domæne findes på Pro- og Network-planerne. Hvis butikkens ejer går tilbage til Free, åbner domænet ikke længere butikken, men det forbliver gemt og virker igen, så snart ejeren har Pro eller Network.",
    },
    { type: "p", text: "Kun butikkens ejer kan tilføje, forbinde, tjekke eller fjerne et domæne. Login, dashboard og juridiske dokumenter åbner altid på selve quickshop." },
    { type: "heading", text: "Fjern et domæne" },
    { type: "p", text: "Klik på »Fjern« i »Indstillinger«. Butikken holder med det samme op med at virke på domænet. Slet derefter recordsene hos din DNS-udbyder." },
    { type: "heading", text: "Fejlfinding" },
    {
      type: "table",
      columns: ["Det du ser", "Løsning"],
      rows: [
        ["»Not pointing to quickshop yet: No CNAME record / No A record«", "Recorden mangler eller er ikke publiceret endnu. Tjek navnet, og vent et par minutter."],
        ["»Via Cloudflares proxy«", "Recorden er sat til »Proxied« (orange sky). Redigér den i Cloudflare, og sæt »Proxy status« til »DNS only« (grå sky)."],
        ["»Peger et andet sted hen«", "CNAME- eller A-recorden har en anden værdi. Ret den til værdien fra dashboardet."],
        ["»En anden record er i vejen«", "En ekstra A-record eller en AAAA-record (IPv6) peger et andet sted hen, så nogle besøgende ikke når butikken. Slet den record, beskeden nævner."],
        ["»TXT for ejerskab er endnu ikke fundet«", "Opret TXT-recorden med navn og værdi fra dashboardet, og vent så et par minutter."],
        ["»TXT for ejerskab har en anden værdi«", "Kopiér værdien fra dashboardet igen, uden anførselstegn og mellemrum."],
        [
          "»Dette domæne er forbundet til en anden quickshop-butik«",
          "Én har tilføjet det før dig. Hvis domænet er dit, så tilføj den viste TXT-record, slet alle andre quickshop-verify= TXT-records med samme navn, vent et par minutter, og tilføj domænet igen: det flytter til din butik.",
        ],
        ["»Rodomæner er endnu ikke tilgængelige«", "Brug et subdomæne, for eksempel shop.example.com."],
        [
          "En certifikat- eller privatlivsadvarsel i browseren",
          "Vent et minut, og genindlæs siden. Certifikatet udstedes ved det første besøg. Bliver advarslen ved, så klik på »Check DNS«: domænet skal have status »Live«.",
        ],
        ["En almindelig »Ikke fundet«-side på domænet", "Domænet har ikke status »Live«: det er ikke verificeret endnu, butikken er ikke åben endnu, eller ejeren har hverken Pro eller Network."],
      ],
    },
  ],
};

export const DOCS_DA = [
  {
    section: "Kom i gang",
    slug: "introduction",
    title: "Introduktion",
    summary: "Hvad quickshop er, og hvordan salget fungerer.",
    blocks: [
      {
        type: "p",
        text: "Med quickshop sælger du varer på din spilserver - ranks, nøgler, kits og alt andet - og de leveres automatisk i det øjeblik, en spiller har betalt. I dag understøttes Minecraft Java Edition-servere på Spigot og Paper fra 1.8.8, Folia fra 1.20.1 samt BungeeCord-, Waterfall- og Velocity-netværk. Flere spil kommer senere. Detaljerne står i artiklen [Understøttede platforme](#platforms).",
      },
      {
        type: "p",
        text: "Det hele består af tre dele. I dashboardet opretter du butikker, produkter og betalinger. På butikkens side køber spillerne. quickshop-pluginet på din server henter betalte ordrer og kører deres kommandoer i konsollen.",
      },
      {
        type: "p",
        text: "Pengene bliver hos dig. Betalinger oprettes på din egen Stripe-konto, quickshop holder aldrig din saldo, og Stripe udbetaler til din bankkonto efter sin sædvanlige tidsplan. Start gratis, og skift til Pro eller Network, når du får brug for et lavere gebyr eller flere butikker.",
      },
      {
        type: "note",
        text: "Du skal bruge en Discord-konto til login, en Stripe-konto, der kan modtage betalinger i dit land, og en Minecraft-server, hvor du kan installere plugins. Dashboardet findes også på dansk; knapnavne står her i anførselstegn.",
      },
      {
        type: "p",
        text: "Er du helt ny? Læs [Opret en butik](#create-a-shop), [Forbind Stripe](#connect-stripe) og [Tjekliste før åbning](#go-live) i den rækkefølge. [Fejlfinding](#troubleshooting) samler de mest almindelige beskeder og siger, hvad du kan gøre ved dem.",
      },
    ],
  },
  {
    section: "Kom i gang",
    slug: "create-a-shop",
    title: "Opret en butik",
    summary: "Åbn din første butik på et minut.",
    blocks: [
      { type: "p", text: "Log ind med Discord, åbn dashboardet, og klik på »Ny butik«. Guiden spørger om fem ting, og ved siden af vises et live-eksempel på butikken:" },
      {
        type: "table",
        columns: ["Trin", "Hvad du vælger"],
        rows: [
          ["»Name«", `Navnet i butikkens header, op til ${MAX_SHOP_NAME} tegn.`],
          ["»Spil«", "Minecraft. Flere spil kommer senere."],
          ["»Valuta«", "Valutaen, spillerne betaler i. Du sætter produktpriser i den, og Stripe opkræver i den. Se [Valutaer og sprog](#currencies-languages)."],
          [
            "»Sprog«",
            "Sproget i butikken, kurven, beskederne og Stripe-betalingen. Det starter som din browsers sprog, og når du vælger en valuta som PLN eller JPY, foreslås et passende sprog, indtil du selv vælger et.",
          ],
          ["»Gennemgang«", "Tjek det hele, og klik på »Opret butik«. »Rediger« går tilbage til et vilkårligt trin."],
        ],
      },
      { type: "p", text: "Du kan ændre navn, valuta og sprog senere i butikkens »Indstillinger«." },
      { type: "heading", text: "Efter oprettelsen" },
      {
        type: "p",
        text: "Du lander på butikkens side. Den viser din samlede indtjening, et salgsdiagram, omsætningen de seneste 24 timer, 7 og 30 dage og gitteret »Administrer«: »Produkter«, »Servertilstande«, »Rabatkoder«, »Vouchere«, »Ordrer«, »Team«, »MOTD« og »Indstillinger«. »Rediger« åbner indstillingerne, og »Se« åbner butikkens side i en ny fane.",
      },
      {
        type: "note",
        text: "En ny butik er ikke åben endnu. Dens side svarer »not found«, og en betaling afvises, indtil du installerer et tema. Banneret »Vælg et tema« fører dig derhen. Se [Tjekliste før åbning](#go-live).",
      },
      { type: "heading", text: "Hvor mange butikker" },
      {
        type: "p",
        text: `Free rummer ${SHOP_LIMIT} butik, som du ejer, Pro op til ${PRO_LIMITS.shops}, og Network har ingen grænse i planen inden for rimelig brug. Butikker, som andre har delt med dig, tæller ikke med. Normalt opretter man én butik pr. server eller netværk. Butikker, du allerede har, bliver ved med at virke efter et skift til en mindre plan; du kan bare ikke oprette en ny.`,
      },
      {
        type: "p",
        text: "Hvis quickshop beder dig acceptere de aktuelle dokumenter, så læs de nævnte dokumenter, sæt flueben, og fortsæt. Browsing, dataeksport og sletning af kontoen kræver det aldrig.",
      },
    ],
  },
  {
    section: "Kom i gang",
    slug: "connect-stripe",
    title: "Forbind Stripe",
    summary: "Sæt betalinger op, før du begynder at sælge.",
    blocks: [
      {
        type: "p",
        text: "Åbn »Tegnebog« i dashboardets menu, og klik på »Forbind Stripe«. Stripe beder på sine egne sider om virksomheds- og bankoplysninger og sender dig derefter tilbage. Uden det kan du ikke sælge noget, fordi betalinger går direkte til din konto.",
      },
      {
        type: "table",
        columns: ["Status", "Hvad det betyder"],
        rows: [
          ["»Ikke forbundet«", "Du har ingen Stripe-konto endnu. Klik på »Forbind Stripe«."],
          ["»Opsætning ikke færdig«", "Stripe mangler stadig oplysninger. Klik på »Gør Stripe-opsætningen færdig«. Siden viser, hvor mange punkter Stripe venter på."],
          [
            "»Til gennemgang«",
            "Oplysningerne er sendt, og Stripe gennemgår dem. Det tager som regel op til en dag, og du behøver ikke gøre noget. En konto i testtilstand kan blive stående her, indtil du skifter den til live-tilstand.",
          ],
          ["»Forbundet«", "Du kan sælge. Siden viser dit land og din udbetalingsvaluta."],
        ],
      },
      {
        type: "p",
        text: "Listen under statussen følger »Virksomhedsoplysninger sendt«, »Kortbetalinger slået til« og »Udbetalinger til din bank slået til«. »Stripe-dashboard« åbner din Stripe-konto, hvor du ser betalinger, refunderinger, tvister og udbetalinger. Når du er forbundet, slår kontakten »FAKTURAER TIL KØBERE« nedenfor Stripe-fakturaer til for dit salg (se [Fakturaer og kvitteringer](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop ser aldrig kortoplysninger eller Stripe API-nøgler. Én Stripe-konto dækker alle dine butikker. Butikker, du kun hjælper med som teammedlem, modtager betalinger på ejerens Stripe-konto, ikke din.",
      },
    ],
  },
  {
    section: "Kom i gang",
    slug: "go-live",
    title: "Tjekliste før åbning",
    summary: "Alt, din butik skal have, før spillerne begynder at købe.",
    blocks: [
      {
        type: "steps",
        items: [
          "Siden »Tegnebog« viser Stripe som »Forbundet«.",
          "Butikken har et tema. Åbn »Temaer«, vælg et tema, og installér det på butikken - det er det, der åbner butikken.",
          "Der er mindst ét produkt med kommandoer og »Vis i butikken« slået til.",
          "Pluginet er installeret, butikkens ID og API-nøgle står i dets konfiguration, og /quickshop test svarer »Connected to the API successfully.«",
          "Butikkens »Indstillinger« viser »Plugin forbundet« under »FORBIND DIN SERVER«.",
          "Lav en testlevering: generér én kupon, indløs den på butikkens side med dit eget brugernavn, og se kommandoerne køre. Det koster ikke noget, og den dukker op i »Ordrer« som en gratis ordre.",
        ],
      },
      {
        type: "p",
        text: "Del derefter linket fra knappen »Se« på butikkens side: https://quickshop.kotelek.dev/shop/<din butiks ID>. Link-eksempler på Discord og andre steder viser dit logo og butiksnavn.",
      },
    ],
  },

  {
    section: "Din butik",
    slug: "shop-settings",
    title: "Butiksindstillinger",
    summary: "Hver indstilling på siden »Indstillinger«.",
    blocks: [
      {
        type: "p",
        text: "Åbn butikken, og klik på »Indstillinger« (eller »Rediger«). Ændringer samles i en bjælke nederst på skærmen: »Gem ændringer« (eller Ctrl+S / Cmd+S) gemmer dem, »Kassér« kasserer dem, og hvis du forlader siden med ugemte ændringer, bliver du spurgt.",
      },
      {
        type: "table",
        columns: ["Indstilling", "Hvad den gør", "Grænser"],
        rows: [
          ["»Butikkens navn«", "Vises i butikkens header og i link-eksempler.", `Op til ${MAX_SHOP_NAME} tegn.`],
          ["»Logo«", "Vises i butikkens header og i link-eksempler.", "PNG, JPG, WEBP eller GIF, op til 2 MB."],
          ["»Valuta«", "Valutaen, spillerne betaler i. Når du gemmer en ny, omregnes alle produktpriser, se detaljerne nedenfor.", `Én af de ${CURRENCIES.length} understøttede valutaer.`],
          [
            "»Butikssprog«",
            "Spillerne ser butikken, kurven og Stripe-betalingen på dette sprog. Produktnavne og beskrivelser forbliver, som du skriver dem.",
            `Ét af de ${LOCALES.length} understøttede sprog.`,
          ],
          [
            "»Netværksadresse«",
            "Den offentlige adresse, spillerne joiner med, for eksempel play.example.net. Butikken viser så antallet af spillere live og en knap »Kopiér IP«. Lad feltet stå tomt for at skjule begge dele.",
            `Op til ${MAX_NETWORK_ADDRESS} tegn.`,
          ],
        ],
      },
      { type: "heading", text: "Skift valuta" },
      {
        type: "p",
        text: "Når du gemmer en ny valuta, skal du bekræfte, og så omregnes alle produktpriser og oprindelige (overstregede) priser til dagens kurs, afrundet til den mindste enhed (hele yen for JPY). Spillerne ser de nye priser med det samme. Tidligere ordrer beholder deres valuta. Procentvise rabatkoder behøver ingen ændring. Priser på valgmuligheder, faste tilbudspriser, koder med et fast beløb, mindstebeløb for kurven og det månedlige mål omregnes også.",
      },
      {
        type: "note",
        text: "Hvis dagens kurs ikke kan hentes, gemmes der ingenting, og dashboardet viser »Today's exchange rate could not be loaded, so nothing was changed.« Prøv igen om et par minutter.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "Panelet »TEMA« viser det installerede tema. Har temaet mere end én farvepalet, kan ejeren skifte palet her, og butikken bruger de nye farver med det samme. »Skift tema« åbner temabutikken, og »Tilpas udseendet« åbner butikkens side Look. Se [Temaer](#themes) og [Look](#look).",
      },
      { type: "heading", text: "Forbind din server" },
      {
        type: "p",
        text: "Dette afsnit fører dig gennem pluginopsætningen: »Opret en nøgle til denne butik«, »Kopiér ID«, indsæt begge værdier i pluginets konfiguration, og kommandoen /quickshop test. Statussen nedenunder skifter, når pluginet har forbundet til quickshop. Se [Installér pluginet](#install-plugin).",
      },
      { type: "heading", text: "Slet butikken" },
      {
        type: "p",
        text: "Kun ejeren ser »FAREZONE«. »Slet butik« sletter butikken permanent sammen med dens produkter, servermodes, rabatkoder, kuponer, ordrer og uploadede billeder. Vil du beholde ordrehistorikken, så brug først »Anmod om dine data« på siden »Konto«. Sletningen afvises, når:",
      },
      {
        type: "list",
        items: [
          "en ordre har en åben tvist hos Stripe - vent, til Stripe lukker den;",
          "en ordre fra de seneste 120 dage, betalt eller gratis, hverken er leveret eller refunderet - lever den først, markér den som leveret, eller refundér den;",
          "en Stripe-betaling i denne butik stadig er åben eller venter på en forsinket betaling, for eksempel en bankoverførsel - vent, til den er betalt eller udløber (betalinger udløber efter cirka 30 minutter).",
        ],
      },
    ],
  },
  {
    section: "Din butik",
    slug: "currencies-languages",
    title: "Valutaer og sprog",
    summary: "Hvad spillerne betaler i, og hvilket sprog de læser.",
    blocks: [
      { type: "heading", text: "Valutaer" },
      {
        type: "p",
        text: `En butik har én valuta: ${CURRENCY_LIST}. Spillerne betaler altid i den - butikken har ingen valutaskifter. Afviger den fra din udbetalingsvaluta, omregner Stripe den.`,
      },
      {
        type: "p",
        text: "Hver betalt ordre skal efter rabatkoder mindst nå Stripes minimum for valutaen. Kurven viser minimum, så længe totalen er lavere, og betalingen svarer »Mindste ordreværdi er ...« med beløbet. En gratis ordre (en 100 %-kode eller en kupon) har intet minimum. Prisen på ét produkt skal ligge inden for intervallerne i tabellen.",
      },
      {
        type: "table",
        columns: ["Valuta", "Mindste betalte ordre", "Pris på ét produkt"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY har ingen brøkdele: priserne er i hele yen.",
          "Hvis du får Stripe-udbetalinger i en anden valuta, omregner Stripe totalen, og den skal også opfylde den valutas minimum (for eksempel 2.00 PLN eller 15.00 CZK). En for lille total får beskeden »Denne ordre er lavere end den mindste betaling, butikken kan modtage. Tilføj flere varer.« Priser i din udbetalingsvaluta undgår det.",
        ],
      },
      { type: "heading", text: "Sprog" },
      { type: "p", text: `Butikken taler det sprog, du har sat i »Indstillinger«: ${LANGUAGE_LIST}. Spillerne kan ikke skifte det.` },
      {
        type: "p",
        text: "Oversat er: knapper, kurven, beskeder og fejl samt Stripes betalingsside (for ukrainsk vælger Stripe selv sproget). Ikke oversat er: alt, hvad du selv skriver (butiksnavn, produkter, servermodes, MOTD), bekræftelsesmails og link-eksempler. De juridiske dokumenter findes på engelsk og polsk. De øvrige sprog linker til den engelske version.",
      },
    ],
  },
  {
    section: "Din butik",
    slug: "team",
    title: "Inviter folk til din butik",
    summary: "Lad dit team styre butikken uden at dele login.",
    blocks: [
      {
        type: "p",
        text: `Åbn butikken, og klik på »Team« (i butikkens menu eller i gitteret »Administrer«) for at invitere en hjælper. Du inviterer med en e-mailadresse eller et Discord-brugernavn - det med @, man logger ind med, ikke visningsnavnet. Teampladserne følger butiksejerens plan: ingen på Free, op til ${PRO_LIMITS.teamMembers} personer pr. butik på Pro og ${NETWORK_LIMITS.teamMembers} på Network, ventende invitationer medregnet. De, der allerede er på teamet, bliver efter et skift til en mindre plan.`,
      },
      {
        type: "steps",
        items: [
          "Åbn butikken, og derefter »Team«.",
          "Skriv en e-mailadresse eller et Discord-brugernavn, og klik på »Inviter«.",
          "Den inviterede får en e-mail med et link. Hvis der ikke er nogen adresse at sende til, kopieres linket til din udklipsholder, og du sender det selv. »Ventende invitationer« viser hvert link med en kopiknap.",
          "Personen logger ind med Discord og accepterer invitationen. Butikken dukker så op i vedkommendes dashboard med mærket »Delt med dig«.",
        ],
      },
      {
        type: "p",
        text: "En invitation virker kun for den person, den peger på: en e-mailinvitation for Discord-kontoen med den e-mailadresse, en invitation med brugernavn for kontoen med det Discord-brugernavn. Den er gyldig i 7 dage, til den bruges eller trækkes tilbage. Du kan sende op til 20 invitationer i timen.",
      },
      {
        type: "p",
        text: "På Pro styrer alle i teamet hele butikken: produkter, servermodes, rabatkoder, kuponer, MOTD, ordrer og refunderinger. På Network giver du hver person en rolle, der bestemmer, hvad vedkommende må, for eksempel supportpersonale, der håndterer ordrer og leveringer, men ikke produkter. En API-nøgle, et teammedlem har oprettet, virker også for denne butik, så vedkommende kan køre pluginet på sin egen server.",
      },
      {
        type: "note",
        text: "Kun dig som ejer kan slette butikken, ændre dens tema, palet eller Look, markere ordrer som leveret manuelt og invitere eller fjerne folk - din plan, dine øvrige butikker og dine Stripe-udbetalinger forbliver dine. Når du fjerner nogen på siden »Team«, ophører vedkommendes adgang, inklusive vedkommendes API-nøgler til denne butik, med det samme. Et teammedlem kan også selv forlade butikken.",
      },
      { type: "heading", text: "Når en invitation afvises" },
      {
        type: "table",
        columns: ["Besked", "Hvad du kan gøre"],
        rows: [
          ["»This invitation was sent to ...«", "Personen er logget ind på en anden Discord-konto. Vedkommende skal logge ind på den inviterede konto."],
          ["»Sign out and sign in with Discord again ...«", "quickshop kunne ikke læse vedkommendes aktuelle Discord-brugernavn. Et nyt login opdaterer det."],
          ["»Mere end én konto matcher dette Discord-brugernavn«", "Inviter personen med en e-mailadresse."],
          ["»Denne invitation er ikke længere gyldig«", "Invitationen er udløbet, brugt eller trukket tilbage. Send en ny."],
        ],
      },
    ],
  },
  {
    section: "Din butik",
    slug: "motd",
    title: "Dagens besked (MOTD)",
    summary: "Nyheder og links øverst i butikken.",
    blocks: [
      {
        type: "p",
        text: "Åbn butikken, og klik på »MOTD«. Slå »Vis i min butik« til, udfyld de felter, du har brug for, og gem (Ctrl+S / Cmd+S). Eksemplet viser beskeden på computer og mobil. Der vises intet, når kontakten er slået fra, eller alle felter er tomme.",
      },
      {
        type: "table",
        columns: ["Felt", "Hvad det er", "Grænse"],
        rows: [
          ["»Fremhævning«", "En kort linje på banneret med en tone: »Info«, »Succes«, »Advarsel« eller »Fare«.", `${MOTD_LIMITS.highlight} tegn`],
          ["»Titel«", "En overskrift på én linje.", `${MOTD_LIMITS.title} tegn`],
          [
            "»BESKED«",
            "Hovedteksten. Understøtter **fed**, *kursiv*, [etiket](https://example.com) og linjeskift. Alt andet vises som almindelig tekst.",
            `${MOTD_LIMITS.body} tegn`,
          ],
          ["»MEDDELELSE«", "En mindre note, for eksempel tidspunkter for vedligeholdelse. Understøtter fed, kursiv og links.", `${MOTD_LIMITS.notice} tegn`],
          ["»Links«", "Knapper, for eksempel Discord eller Regler.", `Op til ${MOTD_LIMITS.links}, etiketter op til ${MOTD_LIMITS.linkLabel} tegn`],
        ],
      },
      { type: "note", text: "Kun https://-links accepteres, uden brugernavn og adgangskode i adressen. Hvor MOTD vises på siden, afhænger af temaet." },
    ],
  },

  {
    section: "Salg",
    slug: "add-products",
    title: "Tilføj produkter",
    summary: "Opret de varer, spillerne kan købe.",
    blocks: [
      { type: "p", text: `I butikken åbner du »Produkter« og klikker på »Tilføj et produkt«. Et produkt skal have et navn, en pris og som regel de kommandoer, der leverer det. Free viser op til ${FREE_LIMITS.activeProductsPerShop} produkter i en butik og Pro op til ${PRO_LIMITS.activeProductsPerShop}; Network har ingen grænse i planen. Skjulte produkter tæller ikke med.` },
      {
        type: "table",
        columns: ["Felt", "Hvad det gør", "Grænser"],
        rows: [
          ["»Name«", "Det, spilleren ser, f.eks. »VIP-rank«.", `Påkrævet, op til ${PRODUCT_LIMITS.name} tegn.`],
          ["»Beskrivelse«", "Vises under navnet i butikken. Linjeskift bevares.", `Valgfri, op til ${PRODUCT_LIMITS.description} tegn.`],
          ["»Produktbillede«", "Vises ved siden af produktet på butikkens side.", "Valgfri. PNG, JPG, WEBP eller GIF, op til 2 MB."],
          [
            "»Servertilstand«",
            "Vises, når butikken har servermodes. Ordrer går til den servers mode. Standard er »Ingen bestemt tilstand, vises under »Alle««.",
            "Se [Server- og netværksmodes](#server-modes).",
          ],
          ["»Kommandoer«", "De konsolkommandoer, der leverer købet. Se [Kommandoer og variabler](#commands).", `Op til ${PRODUCT_LIMITS.commands} kommandoer, i alt ${PRODUCT_LIMITS.action} tegn.`],
          [
            "»Pris«",
            "Prisen for ét stk. i butikkens valuta. Skriv decimaler med punktum, f.eks. 9.99. JPY tager hele yen. Formularen advarer, når ét stk. koster mindre end den mindste betalte ordre.",
            "Fra den mindste enhed til cirka 100.000 amerikanske dollar i din valuta, se [Valutaer og sprog](#currencies-languages).",
          ],
          ["»Originalpris«", "Vises som overstreget ved siden af prisen, når der er tilbud.", "Valgfri, skal være højere end prisen."],
          [
            "»Grænse pr. ordre«",
            "Det højeste antal stk. af dette produkt i én ordre. Skriv 1 for ranks, en spiller kun skal bruge én gang.",
            `Valgfri, fra 1 til ${PRODUCT_LIMITS.maxPerOrder}. Et tomt felt tillader 64.`,
          ],
          ["»Vis i butikken«", "Slået fra skjuler produktet: spillerne kan ikke se eller købe det, men dets kuponer virker stadig.", "Slået til som standard."],
        ],
      },
      { type: "p", text: "Et produkt uden kommandoer kan sælges, men dets levering gør intet på serveren - brug det kun til ting, du leverer selv." },
      { type: "heading", text: "Administrér produkter" },
      {
        type: "list",
        items: [
          "Siden »Produkter« viser hvert produkt med pris, tilbudspris, første kommando og mærkerne »Skjult« og »Max« (grænse pr. ordre). Søgningen finder produkter på navn eller kommando.",
          "»Rediger« åbner formularen. »Dublér« øverst i formularen åbner en kopi med udfyldte felter og tilføjelsen » (kopi)« i navnet. Kopien oprettes først, når du gemmer.",
          "En prisændring går live i butikken med det samme. En spiller, der allerede har varen i kurven, betaler den nye pris på Stripe-siden.",
          "Skjuler eller sletter du et produkt, tages det af salg med det samme. En spiller, der har det i kurven, ser »Ikke længere tilgængelig og fjernet fra din kurv« og kan betale for resten.",
          "Sletter du et produkt, slettes også dets kuponer. Afgivne ordrer bliver, og de ikke-leverede leveres stadig med de kommandoer, de blev købt med.",
        ],
      },
    ],
  },
  {
    section: "Salg",
    slug: "import",
    title: "Import fra Tebex eller CraftingStore",
    summary: "Flyt kategorier og pakker over på få minutter.",
    blocks: [
      {
        type: "p",
        text: "Flytter du fra Tebex eller CraftingStore? Åbn »Produkter« i butikken, og klik på »Importér«. quickshop læser dit katalog med din nøgle, viser, hvad det fandt, og kopierer de valgte pakker ind i butikken som skjulte produkter.",
      },
      {
        type: "steps",
        items: [
          "Vælg Tebex eller CraftingStore, og indsæt nøglen. I Tebex er det »Public token« i skaberens dashboard under »Developers«, »API keys«. I CraftingStore er det token'en for en af dine servere under »Servers« i dens dashboard.",
          "Klik på »Indlæs pakker«. Listen viser navn, pris, beskrivelse og billede for hver pakke, grupperet efter kategori, sammen med det, quickshop ikke kan kopiere.",
          "Vælg de pakker, du vil have, og klik på »Importér«. Pakker med samme navn som et produkt, der allerede findes i butikken, er fravalgt fra start.",
          "Næste side viser, hvad hvert produkt stadig mangler. Åbn hvert af dem, tilføj kommandoer, tjek prisen, og slå »Vis i butikken« til.",
        ],
      },
      { type: "heading", text: "Hvad der kopieres" },
      {
        type: "table",
        columns: ["I din gamle butik", "I quickshop"],
        rows: [
          ["Pakkens navn", `Produktets navn, op til ${PRODUCT_LIMITS.name} tegn.`],
          ["Pris", "Samme tal. Det omregnes ikke, hvis den gamle butik brugte en anden valuta, så tjek det."],
          ["Beskrivelse", `Almindelig tekst uden formatering (linjeskift og punktopstillinger bevares), op til ${PRODUCT_LIMITS.description} tegn.`],
          ["Billede", "Kopieres ind i quickshop, når Tebex eller CraftingStore selv hoster det, og det er en PNG, JPG, WEBP eller GIF på op til 2 MB."],
          [
            "Kategori",
            "En servermode med samme navn (op til 40 tegn) og uden intern adresse, så enhver server kan levere den. En underkategori bliver til en mode »Kategori / Underkategori«, og en eksisterende mode med samme navn genbruges. En butik kan have op til 30 modes. Produkter ud over grænsen lander uden mode. Slå denne indstilling fra for at importere uden modes.",
          ],
          ["Slået fra mængde (Tebex)", "En grænse pr. ordre på 1."],
        ],
      },
      { type: "heading", text: "Hvad du udfylder manuelt" },
      {
        type: "list",
        items: [
          "Kommandoer. Hverken Tebex eller CraftingStore giver pakkernes kommandoer til andre apps, så hvert produkt kommer uden dem. Se [Kommandoer og variabler](#commands). Købers brugernavn er {player}.",
          "Abonnementer. quickshop sælger enkeltkøb, så Tebex-pakker, der kun findes som abonnement, importeres ikke. Pakker, der sælges begge veje, kommer som enkeltkøb.",
          "Gratis pakker, pakker uden pris og priser uden for din butiks interval importeres ikke. Giv gratis varer væk med en kupon eller en 100 %-rabatkode.",
          "Valgmuligheder, variabler, grænser pr. spiller, tilbud og rabatter kopieres ikke.",
          "Billeder, der hostes et andet sted, kopieres ikke. Upload dem i produktformularen.",
          "Pakker fra Tebex' dynamiske kategorier, som Tebex ikke viser til andre apps.",
        ],
      },
      {
        type: "note",
        text: `Nøglen bruges kun til dette import. quickshop gemmer eller logger den ikke og ændrer intet i din gamle butik. Importerede produkter er skjulte, indtil du slår »Vis i butikken« til, så spillerne aldrig ser et produkt uden kommandoer. Op til ${MAX_IMPORT_PACKAGES} pakker pr. import.`,
      },
    ],
  },
  {
    section: "Salg",
    slug: "commands",
    title: "Kommandoer og variabler",
    summary: "Hvad der kører på serveren, når en ordre leveres.",
    blocks: [
      {
        type: "p",
        text: `Et produkt har op til ${PRODUCT_LIMITS.commands} konsolkommandoer. De kører oppefra og ned i serverens konsol, én gang pr. købt stk.: en kurv med 3 kasse-nøgler kører nøglekommandoen 3 gange. Udelad skråstregen foran - editoren markerer den og foreslår at fjerne den.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variabler" },
      { type: "p", text: "Skriv { i en kommando, eller åbn »Variabler«, for at indsætte en variabel. Under hver kommando viser editoren, hvordan den kører med eksempelværdier." },
      {
        type: "table",
        columns: ["Variabel", "Bliver til", "Eksempel"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_DA[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} udfyldes af pluginet på din server. {{player}} og %player% virker også. De øvrige udfylder quickshop, når ordren oprettes, så de virker med enhver pluginversion. {price} har to decimaler (ingen for JPY). Alt andet i tuborgparenteser sendes præcis, som du skriver det, og editoren advarer om det.",
      },
      { type: "heading", text: "Skabeloner" },
      {
        type: "p",
        text: "Skabeloner (»Skabeloner«) indsætter en færdig kommando med den del markeret, du som regel ændrer, så du bare kan begynde at skrive. De kræver pluginet, der står ved siden af dem, på din server. Navnene er som i dashboardet.",
      },
      {
        type: "table",
        columns: ["Skabelon", "Plugin", "Kommando"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Genveje i editoren" },
      {
        type: "list",
        items: [
          "Enter tilføjer en ny kommando nedenunder og deler linjen ved markøren. Backspace i en tom kommando fjerner den.",
          "Alt+pil op og Alt+pil ned flytter en kommando. Pileknapperne gør det samme.",
          "Indsætter du flere linjer, bliver det til én kommando pr. linje.",
          "Ctrl+Enter eller Cmd+Enter gemmer produktet.",
          "Tabulatorer og andre kontroltegn afvises.",
        ],
      },
      { type: "note", text: "Kommandoerne kopieres ind i hver ordre, når den oprettes. En senere redigering af produktet ændrer ikke ordrer, der allerede venter på levering." },
    ],
  },
  {
    section: "Salg",
    slug: "promo-codes",
    title: "Rabatkoder",
    summary: "Giv rabat med koder.",
    blocks: [
      { type: "p", text: "Åbn »Rabatkoder« i butikken. Udfyld »Kode«, »Rabat %« og, hvis du vil, »Maks. brug«, og opret derefter koden. Den virker i butikken med det samme." },
      {
        type: "table",
        columns: ["Felt", "Regler"],
        rows: [
          ["»Kode«", `Op til ${MAX_CODE_LENGTH} tegn, uden mellemrum, unik i butikken. Gemmes med store bogstaver. Spillerne kan skrive den med vilkårlige bogstaver.`],
          ["»Rabat %«", "Et helt tal fra 1 til 100."],
          ["»Maks. brug«", `Tomt betyder ingen grænse, ellers fra 1 til ${MAX_USES}. En brug tælles, når en betaling med koden går i gang, og gives tilbage, hvis betalingen udløber ubetalt.`],
        ],
      },
      {
        type: "p",
        text: "Hver kode har status »Aktiv« eller »Brugt op« og en brugsbjælke. »Rediger« ændrer rabatten og brugsgrænsen. Sletter du koden, slås den fra med det samme. En kode kan have en slutdato; har den ingen, så slet den, når tilbuddet er slut.",
      },
      { type: "heading", text: "I kassen" },
      {
        type: "list",
        items: [
          "Spillerne skriver koden i feltet »Rabatkode (valgfri)« i kurven. Rabatten vises på Stripes betalingsside.",
          "Procenten trækkes fra hvert produkt i kurven, afrundet pr. stk. På Pro og Network kan en kode også trække et fast beløb fra eller kun gælde bestemte produkter eller kategorier.",
          "En 100 %-kode gør ordren gratis: den springer Stripe over, har intet minimum og går med det samme til levering.",
          "I alle andre tilfælde skal totalen efter rabat stadig nå den mindste betalte ordre for din valuta.",
        ],
      },
      { type: "heading", text: "Koder med brugsgrænse" },
      {
        type: "p",
        text: "Når en spiller starter en betaling med en kode, reserveres én brug til vedkommende i cirka 30 minutter, så koden aldrig bruges oftere, end grænsen tillader. En opgivet betaling giver brugen tilbage, når Stripe lader den udløbe. Med en kode med grænse kan én køber, genkendt på sin netværksadresse, starte én betaling med koden pr. halve time (to for koder med mindst 20 brug), betalt eller ej. Næste forsøg ser »Du har allerede en åben kasse med denne kode. Gør den færdig, eller prøv igen senere.« Betalinger med en kode med grænse tilbyder kun metoder, der bekræftes med det samme, ikke overførsler eller kuponer, der tager flere dage at afregne.",
      },
      { type: "note", text: "Derfor kan en kode med 1 brug se brugt ud i op til en halv time, når nogen sidder på Stripe-siden uden at betale." },
    ],
  },
  {
    section: "Salg",
    slug: "vouchers",
    title: "Kuponer",
    summary: "Engangskoder, der giver et produkt gratis.",
    blocks: [
      { type: "p", text: "En kupon er en engangskode, der giver ét stk. af et produkt gratis. Den er nyttig til konkurrencer, events og når du hjælper spillere." },
      {
        type: "steps",
        items: [
          "Åbn »Vouchere« i butikken. Butikken skal have mindst ét produkt.",
          "Vælg »Produkt« og »Hvor mange«, op til 50 ad gangen, og klik på »Generér«.",
          "Kopiér koden eller alle de nye koder på én gang, og del dem ud. Koderne ser sådan ud: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Spillerne indløser dem på din butiks side: »Indløs en kupon«, derefter koden og deres brugernavn i spillet. Betaling er ikke nødvendig. quickshop registrerer en gratis ordre, og pluginet leverer den som alle andre og kører produktets kommandoer én gang.",
      },
      {
        type: "list",
        items: [
          "Hver kode virker én gang. Listen viser »Klar« eller »Indløst« og af hvem. Filtrér efter »Alle«, »Ikke indløst« eller »Indløst«.",
          "Kuponer virker også for skjulte produkter, så belønninger kan blive uden for butikken.",
          "Sletter du en kupon, slås den fra med det samme. Sletter du produktet, slettes dets kuponer.",
          "Butikken skal være åben (den skal have et tema), for at kuponer kan indløses.",
        ],
      },
    ],
  },
  {
    section: "Salg",
    slug: "storefront",
    title: "Din butiks side",
    summary: "Hvad spillerne ser og gør i butikken.",
    blocks: [
      {
        type: "p",
        text: `Din butik ligger på /shop/<din butiks ID>${DOMAINS ? " og kan også køre på dit eget domæne (se [Eget domæne](#custom-domain))" : ""}. Layoutet afhænger af temaet. Sektionerne er sloganet, serveradressen med spillerantal, MOTD, produkterne (med navigation efter servermodes, hvis du bruger dem) og topkøberne.`,
      },
      { type: "heading", text: "Køb" },
      {
        type: "steps",
        items: [
          "Spilleren lægger produkter i kurven. Knappen + stopper ved produktets grænse pr. ordre.",
          "I kurven skriver spilleren sit brugernavn i spillet og, hvis vedkommende har en, en rabatkode og klikker så på »Til kassen«.",
          "Vedkommende betaler på Stripes betalingsside, på din butiks sprog og i din butiks valuta, med de [betalingsmetoder](#payment-methods), som Stripe tilbyder.",
          "Når spilleren vender tilbage til butikken, ses »Kassen er gennemført. Dine varer leveres i spillet, når betalingen er bekræftet.« Ordren registreres, når Stripe bekræfter betalingen, selv hvis spilleren lukker fanen, og quickshop sender køberen en bekræftelsesmail med et link til Stripe-kvitteringen (og til fakturaen, når »FAKTURAER TIL KØBERE« er slået til).",
          "Pluginet leverer købet på din server, som regel på få sekunder. Se [Sådan fungerer levering](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Brugernavnet skal være på 3 til 16 bogstaver, tal eller understreger - ligesom Java Edition-navne. Butikken tjekker det før betaling eller indløsning af en kupon, på butikkens sprog. Bedrock-navne med mellemrum eller et punktum foran afvises.",
          "Så længe kurvens total er lavere end den mindste betalte ordre for din valuta, siger kassevinduet det.",
          "Én ordre kan indeholde op til 20 forskellige produkter og op til 64 stk. af hvert.",
          "Kurven gemmes i spillerens browser, så den er der stadig, når siden genindlæses.",
          "Når du bruger servermodes, kan én kurv indeholde produkter fra modes med forskellige serveradresser. Ordren deles så i én del pr. server, og hver servers plugin leverer kun sin egen del, så sæt serverInternalIp på hver backend.",
          "Betalinger, der bekræftes over flere dage, for eksempel direkte debitering, leveres, når Stripe bekræfter dem.",
        ],
      },
      { type: "heading", text: "Topkøbere" },
      {
        type: "p",
        text: "Sektionen »Topkøbere« viser de fem spillere, der har brugt mest i butikken, med deres skins og totaler i butikkens valuta. Refunderede ordrer og ordrer betalt i en valuta, butikken ikke længere bruger, tæller ikke med. Om sektionen vises, afhænger af temaet.",
      },
      { type: "heading", text: "Det med småt" },
      {
        type: "p",
        text: "Hver butiks footer indeholder sætningen »quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.« (på engelsk, i den ordlyd Mojang kræver) og links til vilkår, privatlivspolitik og cookiepolitik. Ved siden af betalingsknappen får spilleren at vide, at vedkommende køber fra dig, butikkens ejer, og at quickshop kører kassen.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Salg",
    slug: "themes",
    title: "Temaer",
    summary: "Skift, hvordan din butik ser ud.",
    blocks: [
      {
        type: "p",
        text: "Åbn »Temaer« i dashboardets menu for at gennemse temabutikken. Søg efter navn, forfatter, beskrivelse eller tag, filtrér efter »Alle«, »Gratis«, »Premium«, »I brug« eller et tag, og sortér efter »Anbefalet«, »Navn A til Z« eller »Nyeste version«.",
      },
      {
        type: "p",
        text: "Åbn et tema for at se skærmbilleder, et live-eksempel og en sammenligning side om side (»Sammenlign side om side«). Under »INSTALLÉR I EN BUTIK« vælger du butik og, hvis temaet har det, en farvepalet, og bekræfter derefter. Butikken ændres med det samme. Produkter, ordrer og indstillinger forbliver uændrede.",
      },
      {
        type: "list",
        items: [
          "Installerer du det første tema, åbner det en ny butik for spillerne.",
          "Kun butikkens ejer kan installere et tema eller skifte palet. Teammedlemmer kan se eksemplet, men ikke installere.",
          `En palet er et andet sæt farver til samme layout. Et tema har en standardpalet og op til ${MAX_PALETTES} ekstra. Du kan til enhver tid skifte palet i butikkens »Indstillinger«.`,
          "Et tema mærket »Udgået« virker stadig, hvor det er installeret, men når du har skiftet til et andet, kan du ikke vende tilbage til det.",
        ],
      },
      { type: "heading", text: "Premium-temaer" },
      {
        type: "p",
        text: "Temaer mærket »Premium« i temabutikken, i dag Forge, Nebula, Obsidian, Prism og Realm, hører til Pro- og Network-planerne på butiksejerens konto, betalte eller tildelte.",
      },
      {
        type: "list",
        items: [
          "Free-konti kan åbne dem, se et live-eksempel og sammenligne, men ikke installere dem.",
          "Ingen plan lader dig bruge et premium-tema som udgangspunkt i »Design dit eget«, og en kladde, der er startet fra sådan et tema, kan ikke indsendes.",
          "Look virker på premium-temaer på samme måde som på alle andre.",
          "Når ejerens betalte plan slutter, beholder vedkommendes butikker premium-temaet, men viser standardudseendet, indtil ejeren igen har Pro eller Network.",
          "Det samme sker, når en tildelt Pro eller Network slutter.",
        ],
      },
      { type: "note", text: "En butik, hvis tema forfatteren har fjernet, kører også videre med standardudseendet. Du kan til enhver tid installere et andet tema." },
    ],
  },
  {
    section: "Salg",
    slug: "look",
    title: "Udseende (Look)",
    summary: "Tilpas butikken til dig selv på ethvert tema.",
    blocks: [
      {
        type: "p",
        text: "Åbn »Udseende« i butikkens menu eller »Tilpas udseendet« i butikkens »Indstillinger«. Look ændrer netop denne butik oven på temaet, uden at du bygger dit eget tema, og virker med ethvert tema, også premium, på alle planer. Kun butikkens ejer kan ændre det. Teammedlemmer ser det kun skrivebeskyttet.",
      },
      {
        type: "list",
        items: [
          "»Farver«: temaets paletter samt dine egne accent- og fremhævningsfarver. Ved accenten kan du se, hvor læselig den er mod sidens baggrund.",
          "»Typografi«: skrifttyper til tekst og overskrifter.",
          "»Sidehoved«: headerens stil, fastgjort header og velkomstsektionens stil.",
          "»Produkter«: layout, antal kolonner, kortstil, produktkort og prismærke.",
          "»Navigation og knapper«: kategorinavigation, knappernes stil og form.",
          "»Sektioner«: rækkefølgen af butikkens sektioner.",
          "»Sidefod og bevægelse«: footerens stil og indgangsanimationer.",
        ],
      },
      {
        type: "p",
        text: "Eksemplet ved siden af indstillingerne er din rigtige butik med dine produkter, på computer eller mobil. Ændringerne ses der med det samme, og spillerne ser dem først, når du klikker på »Gem« (Ctrl+S). »Temaets standard« ved en indstilling gendanner temaets værdi. »Nulstil alt« rydder alle ændringer. Forlader du siden med ugemte ændringer, bliver du spurgt.",
      },
      { type: "note", text: "Dit Look bliver, når du skifter palet og når temaet opdateres. Det gælder det tema, butikken netop bruger, så kig på Look igen, når du har skiftet tema." },
    ],
  },
  {
    section: "Salg",
    slug: "theme-editor",
    title: "Design dit eget tema",
    summary: "Byg et tema, og indsend det til temabutikken.",
    blocks: [
      {
        type: "p",
        text: "Klik på »Design dit eget« i temabutikken. Kun du ser kladderne, og de ændrer aldrig en kørende butik. Du kan have op til 20. Start fra »Tom« eller fra et gratis tema. Premium-temaer kan ikke være udgangspunkt på nogen plan, og en kladde, der er startet fra sådan et tema, kan ikke indsendes.",
      },
      {
        type: "p",
        text: "Editoren grupperer alle indstillingerne: »Detaljer« (navn, slug, beskrivelse, version, tags), »Farver«, »Paletter«, »Typografi«, »Layout« (header, velkomstsektion, produktlayout og kolonner, rækkefølge af sektioner), »Komponenter« (knapper, felter, kort, afrunding, bevægelse), »Responsivt« og »Eget CSS«. Eksemplet ved siden af bruger eksempelprodukter i computer-, tablet- og mobilbredde. Ændringer gemmes af sig selv, Ctrl+S / Cmd+S gemmer med det samme, og »Nulstil til basis« går tilbage til det tema, kladden blev startet fra.",
      },
      { type: "heading", text: "Regler for eget CSS" },
      {
        type: "list",
        items: [
          "Hver selector begynder med .qs-store og bruger butikkens egne klasser. Ingen id, ingen * og ingen !important.",
          "Ikke tilladt: url(), @import, @font-face, position fixed eller sticky, content i anførselstegn og alt andet, der indlæser filer.",
          "@media er den eneste @-regel, med højst 4 forespørgsler i én regel. @-regler kan ikke indlejres.",
          "Op til 64 KB CSS. Fejl står under editoren sammen med det, du skal rette.",
        ],
      },
      { type: "heading", text: "Sådan kommer du i temabutikken" },
      {
        type: "p",
        text: "En kladde kan ikke installeres direkte på en butik. Forbind GitHub (»Forbind GitHub«), og klik derefter på »Indsend til gennemgang«: quickshop åbner en pull request til det offentlige repository quickshop-themes under dit GitHub-navn. Temaet går gennem »Indsendt«, »Til gennemgang«, »Godkendt« og »Udgivet«. En afvisning kommer med en note og låser kladden op til ændringer. Efter udgivelsen er det et gratis tema i butikken, som alle, også dig, kan installere. »Opdatér status« i »Mine indsendelser« tjekker pull requesten. Lukker du den på GitHub, trækkes indsendelsen tilbage.",
      },
      {
        type: "p",
        text: "For at tage et tema ned sletter du det fra kladderne eller bruger »Anmod om sletning« i »Mine indsendelser«. Et udgivet tema forsvinder med det samme fra temabutikken og slettes, når en administrator har bekræftet det. Butikker, der bruger det, går over til standardudseendet.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Understøttede platforme",
    summary: "Hvilke servere, proxyer og versioner pluginet virker på.",
    blocks: [
      {
        type: "p",
        text: "Én plugin-JAR dækker alle understøttede platforme. Den er bygget til Java 8, så den indlæses på både gamle og nye servere. Kun Velocity-delen kræver Java 17. Kun Minecraft Java Edition understøttes.",
      },
      {
        type: "table",
        columns: ["Platform", "Versioner", "Hvor den installeres"],
        rows: [
          ["Spigot og Paper og deres forks", "Minecraft 1.8.8 og nyere", "På hver server, der leverer ordrer."],
          ["Folia", "1.20.1 og nyere", "På hver server, der leverer ordrer. Pluginet registrerer selv Folia og bruger dens schedulere."],
          ["Velocity", "Bygget til Velocity API 3.4, Java 17", "Valgfrit, på proxyen, til produkter, hvis kommandoer er proxykommandoer. Backend-serverne har stadig brug for pluginet."],
          ["BungeeCord og Waterfall", "Intet plugin på proxyen", "Ikke på proxyen. Installér det på hver backend-server."],
        ],
      },
      {
        type: "p",
        text: "Butikken accepterer kun Java Edition-brugernavne: 3 til 16 bogstaver, tal eller understreger. Navne med mellemrum eller et punktum foran, som Bedrock-spillere ofte har, afvises.",
      },
      { type: "heading", text: "BungeeCord- og Waterfall-netværk" },
      {
        type: "steps",
        items: [
          "Lad proxyen være, som den er. Der findes ingen pluginversion til BungeeCord eller Waterfall.",
          "Læg den samme JAR-fil i mappen plugins på hver backend-server, der skal levere ordrer, med det samme shopId og den samme API-nøgle på dem alle.",
          "Tilføj i butikken en servermode for hver backend med dens interne adresse, og sæt serverInternalIp på hver backend til den adresse.",
          "Giv hvert produkt en mode, så hver ordre kører på sin egen backend. Se [Server- og netværksmodes](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Kommandoer kører altid i backend-serverens konsol. En belønning til alle netværkets servere kræver en kommando, der virker fra en backend, for eksempel en LuckPerms-kommando, når LuckPerms deler data mellem dine backends.",
      },
      { type: "heading", text: "Velocity-netværk" },
      {
        type: "p",
        text: "Installér pluginet på hver backend som ovenfor. Den samme JAR-fil kan du også lægge på Velocity-proxyen til produkter, hvis kommandoer er proxykommandoer, og give proxyen sin egen mode. Se [Installér pluginet](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Installér pluginet",
    summary: "Forbind din server til quickshop.",
    blocks: [
      {
        type: "p",
        text: "Pluginet kører på din server, spørger jævnligt quickshop efter betalte ordrer og kører deres kommandoer. Én JAR-fil virker på Spigot, Paper og deres forks fra Minecraft 1.8.8, på Folia fra 1.20.1 og på Velocity-proxyer (bygget til Velocity API 3.4, Java 17). På BungeeCord og Waterfall installerer du det på backend-serverne, ikke på proxyen (se [Understøttede platforme](#platforms)). Du henter det med knappen »Download« på butikkens side eller fra pluginets udgivelser på GitHub.",
      },
      {
        type: "steps",
        items: [
          "Læg JAR-filen i serverens mappe plugins, og start serveren én gang, så den opretter plugins/quickshop/config.yml.",
          "Opret en API-nøgle: »Opret en nøgle til denne butik« på butikkens side »Indstillinger« (virker kun for denne butik) eller »Ny nøgle« på siden »Konto« (virker for alle butikker, du ejer eller hjælper med). Kopiér den med det samme - den vises kun én gang.",
          "Kopiér butikkens ID med knappen »Kopiér ID« på samme side »Indstillinger«.",
          "Indsæt begge i config.yml som shopId og apiKey.",
          "Skriv /quickshop reload, eller genstart serveren.",
          "Skriv /quickshop test. Svaret »Connected to the API successfully.« betyder, at det er klart.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<den kopierede nøgle>'" },
      {
        type: "p",
        text: "/quickshop test kræver tilladelsen quickshop.test, som operatorer har som standard, og virker også fra konsollen. »Couldn't connect. Check your shopId and apiKey.« betyder, at quickshop afviste parret: nøglen er forkert eller slettet, butikkens ID har en tastefejl, eller nøglen hører til en anden butik. Samme besked kommer, når quickshop svarer med en fejl, så hvis begge er rigtige, så prøv igen lidt senere. Mere end 20 tests i minuttet for én butik giver »quickshop is rate limiting this shop right now.« med besked om, hvor længe du skal vente.",
      },
      {
        type: "p",
        text: "»Indstillinger« og siden »Konto« viser, hvornår pluginet sidst forbandt til quickshop: »Plugin connected, last seen ...«, »Last contact ...« (mere end en dag siden, så serveren er nok slukket) eller »Intet plugin har forbundet endnu«. En nøgle mærket »Aldrig brugt« har aldrig nået quickshop.",
      },
      {
        type: "note",
        text: "Hold API-nøglen hemmelig. quickshop gemmer kun dens fingeraftryk, derfor vises hele nøglen kun én gang. Mister du den, så slet den på siden »Konto«, og opret en ny.",
      },
      { type: "heading", text: "På en Velocity-proxy" },
      {
        type: "p",
        text: "Den samme JAR-fil virker også på proxyen, til produkter, hvis kommandoer er proxykommandoer, for eksempel lpv user {player} parent add vip til LuckPerms på Velocity. Backend-serverne leverer stadig deres ordrer med JAR-filen i deres egen mappe plugins.",
      },
      {
        type: "steps",
        items: [
          "Læg JAR-filen i proxyens mappe plugins, og start proxyen én gang, så den opretter plugins/quickshop/config.yml.",
          "Udfyld shopId og apiKey på samme måde. Proxyen kan bruge samme nøgle som backends.",
          "Skriv /quickshopv reload og derefter /quickshopv test.",
        ],
      },
      { type: "p", text: "Proxyen kører hver kommando i sin egen konsol. Når backends også leverer ordrer, så giv proxyen sin egen servermode, se [Server- og netværksmodes](#server-modes)." },
      {
        type: "note",
        text: "På Folia skal du ikke sætte noget ekstra op: pluginet registrerer selv Folia og bruger dens region-schedulere. Folia kører hver konsolkommando i den globale region, så en produktkommando, der ændrer noget hos en spiller, skal selv håndtere Folia.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Pluginkonfiguration",
    summary: "Hver indstilling i config.yml og hver kommando.",
    blocks: [
      {
        type: "p",
        text: "Konfigurationen ligger i plugins/quickshop/config.yml. Manglende eller forkert skrevne nøgler går tilbage til standardværdierne ved start og efter /quickshop reload, som også straks tager et nyt tjekinterval i brug. På Velocity overskriver pluginet aldrig config.yml, så dine kommentarer bliver: en manglende eller forkert nøgle skrives i loggen ved start og efter /quickshopv reload, og pluginet bruger standardværdien.",
      },
      {
        type: "table",
        columns: ["Nøgle", "Hvad den gør", "Standard"],
        rows: [
          ["shopId", "Butikken, som denne server leverer ordrer for. Kopiér den fra butikkens »Indstillinger«.", "tom"],
          ["apiKey", "API-nøglen til denne butik. Så længe en af dem er tom, spørger pluginet ikke om noget.", "tom"],
          [
            "serverInternalIp",
            "Kun i netværk: den interne adresse for denne servers mode, præcis som i modet, f.eks. 10.0.0.5:25565, eller proxy på en Velocity-proxy, der leverer ordrer. På en enkelt server lader du den stå tom.",
            "tom",
          ],
          ["checkIntervalSeconds", "Hvor ofte der spørges efter nye ordrer, i sekunder.", "5, minimum 3"],
          [
            "deliverToOfflinePlayers",
            "true leverer også, når køberen er offline. false holder ordren tilbage, til køberen er online: på Spigot, Paper og Folia på denne server, på Velocity på en vilkårlig server i netværket. Se [Sådan fungerer levering](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true annoncerer købet for alle, på Velocity for alle spillere i netværket. false giver kun køberen besked, og er vedkommende offline, ingen.", "true"],
          ["boughtMessage", "De linjer, der sendes ved et køb. %player% er køberen, og %item% er produktet. En tom liste sender intet.", "en besked på 4 linjer"],
          ["debug", "Flere detaljer i serverloggen.", "false"],
          ["update-check.enabled", "Leder efter en nyere pluginudgivelse på GitHub. Resultater går kun til konsollen.", "true"],
          ["update-check.interval-hours", "Timer mellem tjek. 0 tjekker kun ved start.", "24, i intervallet 1 til 720"],
          ["update-check.download", "Henter og tjekker desuden en nyere JAR-fil til plugins/quickshop/updates/. Du udskifter den manuelt.", "false"],
        ],
      },
      { type: "heading", text: "Kommandoer" },
      {
        type: "table",
        columns: ["Kommando", "Hvad den gør", "Tilladelse"],
        rows: [
          ["/quickshop help", "Viser kommandoerne. /qs er et kortere alias for /quickshop.", "ingen"],
          ["/quickshop test", "Tjekker, om shopId og apiKey udgør et gyldigt par.", "quickshop.test (operatorer)"],
          ["/quickshop reload", "Indlæser config.yml påny.", "quickshop.reload (operatorer)"],
          ["/quickshopv help, test, reload", "De samme kommandoer på Velocity-proxyen, så de aldrig skygger for /quickshop på backends. /qsv er et kortere alias.", "de samme tilladelser"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin giver begge tilladelser. Velocity har ingen operatorer, så giv dem der med et tilladelsesplugin, for eksempel LuckPerms. Proxyens konsol kan altid køre disse kommandoer. Pluginet forbinder altid til https://quickshop.kotelek.dev. Der er ingen adresse at indstille. Den gamle nøgle apiBaseUrl ignoreres, og Spigot, Paper og Folia fjerner den desuden fra konfigurationen.",
      },
      { type: "heading", text: "Opdateringer" },
      {
        type: "p",
        text: "Når update-check.enabled er slået til, spørger pluginet GitHub efter den nyeste udgivelse af quickshop-pluginet, springer testudgivelser over og skriver kun i konsollen, når der findes en nyere. Intet ændres af sig selv.",
      },
      {
        type: "p",
        text: "Med update-check.download: true henter pluginet desuden den nye JAR-fil til plugins/quickshop/updates/ og tjekker den: SHA-256 mod den kontrolsum, GitHub offentliggør for udgivelsen (springes over, når udgivelsen ikke har en), størrelsen og om det er en ægte pluginfil. Den udskifter aldrig den kørende JAR-fil. For at opdatere skal du stoppe serveren, udskifte JAR-filen i mappen plugins og starte serveren igen.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Sådan fungerer levering",
    summary: "Hvad der sker efter et køb.",
    blocks: [
      {
        type: "p",
        text: "Når Stripe bekræfter betalingen, registrerer quickshop ordren sammen med dens kommandoer. Med få sekunders mellemrum (checkIntervalSeconds) spørger pluginet efter ikke-leverede ordrer, overtager hver af dem (quickshop markerer den med det samme som leveret, så ingen anden server tager den) og kører derefter dens kommandoer i konsollen. En betalt ordre når som regel spillet på få sekunder.",
      },
      {
        type: "list",
        items: [
          "Serveren er slukket, da købet skete: ordren venter hos quickshop og leveres, næste gang pluginet spørger.",
          "Køberen er offline: som standard leveres ordren alligevel. Se »Når køberen er offline« nedenfor.",
          "Hver kommando i hvert produkt kører én gang pr. købt stk., efter hinanden, højst 50 kommandoer pr. servertick. En kommando, der fejler, skrives i loggen, og resten kører alligevel.",
          "Efter købet sender pluginet boughtMessage til alle eller kun til køberen.",
          "På en Velocity-proxy kører ordrer efter hinanden i proxyens konsol, og en kommando, der tager mere end 30 sekunder, skrives i loggen, før den næste går i gang.",
          "En ordre, hvis brugernavn ikke er et gyldigt Minecraft-navn, kører aldrig og forbliver ikke-leveret. Den skrives i loggen én gang.",
          "Refunderede ordrer leveres aldrig. En ordre med en åben tvist holdes tilbage, til Stripe lukker tvisten.",
        ],
      },
      { type: "heading", text: "Når køberen er offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, standardindstillingen, kører kommandoerne, selv når køberen ikke er online. En kommando, der kræver en spiller i spillet, for eksempel give, virker ikke, når vedkommende er offline, så brug kommandoer, der virker for offline-spillere, for eksempel LuckPerms-kommandoer.",
          "Med false tjekker pluginet det, før det overtager: en ordre fra en offline-køber bliver hos quickshop som »Venter« og tjekkes ved de næste forespørgsler. Den leveres, når pluginet rammer den, mens køberen er online.",
          "På Spigot, Paper og Folia betyder online på denne server, så i et netværk skal køberen være på den backend, der leverer ordren. På en Velocity-proxy betyder det på en vilkårlig server i netværket.",
          "Indstillingen gælder pr. server, i dens config.yml, og dækker hver ordre, serveren leverer. Den kan ikke sættes for et enkelt produkt.",
          "Hvis køberen går mellem overtagelsen og kommandoerne, venter ordren i pluginets leveringsjournal, selv om dashboardet allerede viser »Leveret«, og kører, når køberen er tilbage. Når 256 sådanne ordrer fylder journalen, leveres de ældste alligevel, med en advarsel i konsollen.",
        ],
      },
      { type: "heading", text: "Overtages én gang" },
      {
        type: "p",
        text: "Hver overtagelse har et token, som pluginet gemmer i plugins/quickshop/delivery-journal.json, før det spørger. Hvis svaret på overtagelsen går tabt undervejs, overtager pluginet ordren igen med det samme token. Går serveren ned midt i en ordre, fortsætter pluginet fra den sidst gemte kommando, og en kommando, der kørte under nedbruddet, køres ikke igen: den står i serverens log, så du kan tjekke den og køre den selv. En ordre, hvis journal går tabt efter overtagelsen, bliver markeret som leveret, men kører ikke, så hold plugins/quickshop på et drev, der overlever en genstart. En anden server eller en overtagelse uden token får svar om, at ordren allerede er leveret. Redigér ikke journalen, mens serveren kører.",
      },
      {
        type: "note",
        text: "Pluginet læser ordrer i sider på højst 50 stk. og højst 512 KiB. En ordre, der er for stor til én side, skrives uden kommandoer og overtages aldrig: kør dens kommandoer selv, og brug derefter »Markér som leveret« i ordren. Ordrerne efter den leveres normalt.",
      },
      { type: "p", text: "Ordresiden i dashboardet viser »Leveret« med tidspunkt eller »Ikke leveret«, den server, ordren sendes til, og de præcise kommandoer, den indeholder." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Server- og netværksmodes",
    summary: "Send ordrer til de rigtige servere i et BungeeCord-, Waterfall- eller Velocity-netværk.",
    blocks: [
      {
        type: "p",
        text: "Har du et netværk med flere backend-servere - SkyBlock, BedWars og så videre - bag BungeeCord, Waterfall eller Velocity? Åbn »Servertilstande« i butikken, og tilføj en mode for hver af dem: logo, »Tilstandens navn« og »Intern adresse« for den backend-server.",
      },
      {
        type: "steps",
        items: [
          "Tilføj én mode pr. backend-server, hver med sin interne adresse, for eksempel 10.0.0.5:25565.",
          "Installér pluginet på hver backend-server med samme shopId.",
          "Sæt serverInternalIp i hver servers konfiguration til den servers adresse. Den skal passe præcis til moden - samme tekst, samme store og små bogstaver, samme port.",
          "Giv hvert produkt en »Servertilstand«.",
        ],
      },
      {
        type: "p",
        text: "Hver ordre sendes til adressen på dens produkters mode, og en backend kører kun de ordrer, der er sendt til den. I butikken vælger spillerne en mode og ser dens produkter. Modes uden produkter vises ikke. Én kurv kan indeholde produkter fra flere modes; ordren deles så i én del pr. server.",
      },
      {
        type: "p",
        text: "Hvis en mode ændres midt i en betaling, kan en betalt ordre indeholde produkter til flere servere. quickshop deler den så: hver server får kun kommandoerne for sine egne produkter, som en separat levering, og ordren får status »Leveret«, når hver del er leveret. Ordresiden viser delene under »LEVERINGER«. Det virker med enhver pluginversion.",
      },
      { type: "heading", text: "Levering på en Velocity-proxy" },
      {
        type: "p",
        text: "På Velocity kan pluginet også køre på selve proxyen, til produkter, hvis kommandoer er proxykommandoer, for eksempel lpv user {player} parent add vip. Tilføj en mode for proxyen med en intern adresse, for eksempel proxy, sæt serverInternalIp: 'proxy' i proxyens config.yml, og giv hvert produkt en mode. Uden det kan proxyen overtage en ordre, der er beregnet til en backend, og en kommando som give findes ikke i proxyens konsol.",
      },
      {
        type: "p",
        text: "Proxyen kører kun ordrer for sin egen mode og ordrer uden mode, og den regner køberen for online, når vedkommende er på en vilkårlig server i netværket. Backends beholder deres modes som ovenfor.",
      },
      { type: "heading", text: "Regler, det er godt at kende" },
      {
        type: "list",
        items: [
          "Et produkt uden mode (»Ingen bestemt tilstand, vises under »Alle««) har ingen adresse. Dets ordrer går til den backend, der overtager dem først. I et netværk skal du give hvert produkt en mode, medmindre en vilkårlig server kan levere det.",
          "En backend med tom serverInternalIp kører hver ordre, også dem, der er sendt til andre servere. I et netværk skal du sætte den på hver backend.",
          "En mode uden intern adresse virker som ingen mode: dens ordrer leveres af en vilkårlig server. Brug det til at gruppere produkter i butikken uden at styre ordrer.",
          "Ændrer du en modes adresse, flyttes dens ventende ordrer til den nye adresse, og dashboardet siger, hvor mange der var. Ordrer, pluginet allerede har overtaget, bliver, hvor de kørte. Sæt også serverInternalIp på serveren til den nye adresse. Bruger en anden mode stadig den gamle adresse, flyttes kun ordrer, der udelukkende består af produkter fra denne mode.",
          "Sletter du en mode, flyttes dens produkter til »Alle«, uden mode.",
          "Op til 30 modes pr. butik, navne op til 40 tegn, adresser op til 100.",
        ],
      },
      { type: "note", text: "En enkelt server har ikke brug for noget af dette - lad »Servertilstande« være tomt og serverInternalIp tom, så leveres hver ordre på den ene server." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Live spillerantal",
    summary: "Vis, hvor mange spillere der er online.",
    blocks: [
      {
        type: "p",
        text: "Sæt »Netværksadresse« i butikkens »Indstillinger« - den offentlige adresse, spillerne joiner med (i et netværk din proxy, for eksempel play.dinserver.dk). Butikkens side viser så, hvor mange spillere der er online, og en knap »Kopiér IP«. Lad feltet stå tomt for at skjule begge dele.",
      },
      {
        type: "p",
        text: "Tallet kommer fra en offentlig statustjeneste for Minecraft-servere, gemmes i cache i cirka et minut og opdaterer sig selv, mens siden er åben. Når serveren ikke kan nås, skjules tallet, og kun adressen vises.",
      },
      { type: "note", text: "Det er den offentlige adresse, ikke en servermodes interne adresse." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "API-nøgler",
    summary: "Hvad en nøgle kan, og hvilken API der ligger bag pluginet.",
    blocks: [
      {
        type: "table",
        columns: ["Nøgle", "Hvor", "Virker for"],
        rows: [
          ["Butiksnøgle", "Butikkens »Indstillinger«, »Opret en nøgle til denne butik«", "Kun denne butik."],
          ["Kontonøgle", "»Konto«, »Nøgler«, »Ny nøgle«", "Hver butik, du ejer eller hjælper med, nu og fremover."],
        ],
      },
      {
        type: "list",
        items: [
          "Du kan have op til 10 nøgler og oprette op til 10 i timen. En nøgle har 64 tegn. quickshop gemmer kun dens fingeraftryk og de første 8 tegn, derfor ser du den kun hel én gang.",
          "Siden »Konto« viser hver nøgle med dens område (»Alle dine butikker« eller »Kun« og butiksnavnet) og datoen for sidste brug. En nøgle, du sletter dér, holder op med at virke med det samme.",
          "En nøgle kan kun vise ikke-leverede ordrer, overtage dem, melde en mislykket kommando og teste forbindelsen. Den ændrer ikke produkter, refunderer ikke og ser ikke udbetalinger.",
          "Adgang tjekkes ved hver forespørgsel: en nøgle holder op med at virke for en butik, du forlader. Nøgler slettes sammen med kontoen og butiksnøgler sammen med butikken.",
        ],
      },
      { type: "heading", text: "Til dine egne værktøjer" },
      { type: "p", text: "Pluginet bruger fire endpoints, og du kan også kalde dem. Send nøglen i headeren x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Hvad det gør"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Tjekker nøglen og butikkens ID. Svarer med butiksnavnet."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Ikke-leverede, ikke-refunderede ordrer uden tvist, ældste først: id, product, nickname, server og actions (kommandoer). Valgfrit limit (fra 1 til 50), ip (kun ordrer til denne adresse eller uden adresse samt denne servers del af ordrer til flere servere) og cursor (next_cursor fra forrige side).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Overtager en ordre: JSON { shop_id, order_id, claim_token }. Svarer claimed: true, 409 already_delivered, refunded, disputed eller oversized, 404 Order not found eller 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "En ordre, hvis produkter går til flere servere, vises som én post pr. server, med ID'et <order id>~<part>. Du overtager hver af dem som en almindelig ordre. At overtage selve ordre-ID'et afvises med kode 409.",
      },
      {
        type: "p",
        text: "Fejl: 400 for manglende eller forkert shop_id, order_id eller claim_token, 401 Missing API key eller Invalid API key, 404 No shop with that id for this key og 429 med headeren Retry-After (i sekunder), når butikken spørger for ofte: 20 tests, 180 ordrelister og 300 overtagelser i minuttet, fælles for alle butikkens servere. Sidste brug og sidste kontakt ændres kun for forespørgsler, der består tjekket af nøgle og grænse.",
      },
      { type: "heading", text: "Rapporter fra nyere pluginversioner" },
      { type: "p", text: "Nyere versioner af pluginet kan fortælle quickshop lidt mere. Det hele er valgfrit: pluginversioner ældre end 1.10.0 sender intet af det og virker uændret. Når pluginet henter ordrer, kan det tilføje disse parametre, som quickshop gemmer højst én gang i minuttet pr. server og viser på butikkens side »Servere«. En værdi, quickshop ikke kan læse, droppes, og forespørgslen besvares som normalt." },
      {
        type: "table",
        columns: ["Parameter", "Værdi"],
        rows: [
          ["players", `Spillere online, et heltal op til ${(100000).toLocaleString("da-DK")}.`],
          ["max_players", `Antal spillerpladser, et heltal op til ${(100000).toLocaleString("da-DK")}. Er players højere, droppes players.`],
          ["platform", "Serversoftwaren, for eksempel Paper 1.21.4: op til 40 bogstaver, cifre, mellemrum og . _ ( ) + / -"],
          ["version", "Pluginversionen: op til 32 bogstaver, cifre og . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail melder, at det mislykkedes at køre en ordre: JSON { shop_id, order_id, claim_token, error }, hvor order_id kan være en post <order id>~<part>. Med tokenet fra overtagelsen af en ordre eller en del går ordren tilbage til ikke leveret med fejlen og køres ikke igen, før sælgeren prøver leveringen igen eller markerer ordren som leveret. Uden token forbliver en ordre, der ikke er overtaget, ventende, så pluginet prøver igen ved en senere hentning. Sælgeren ser fejlen på ordresiden som »SIDSTE FEJL« og i dens historik. Den samme fejl meldt igen registreres kun én gang. Svaret er recorded: true eller false, 409 already_delivered, refunded eller disputed, eller 404 Order not found, og der tillades 120 meldinger i minuttet pr. butik." },
    ],
  },

  {
    section: "Ordrer og penge",
    slug: "orders",
    title: "Ordrer",
    summary: "Følg hvert salg fra betaling til levering.",
    blocks: [
      {
        type: "p",
        text: "Åbn »Ordrer« i butikken for at se dens ordrer med de nyeste først, eller »Seneste ordrer« på dashboardets forside for alle dine butikker. Der indlæses 100 ad gangen. »Indlæs ældre ordrer« nederst på listen henter de næste 100. Søg efter produkt, spiller eller ordre-ID, og filtrér efter tilstand blandt de indlæste ordrer. Felterne tæller ordrerne på listen, og »Beholdt omsætning på denne liste« summerer de ikke-refunderede, for hver valuta for sig.",
      },
      {
        type: "table",
        columns: ["Tilstand", "Betydning"],
        rows: [
          ["»Venter«", "Betalt, venter på, at pluginet leverer."],
          ["»Leveret«", "Pluginet har overtaget ordren og kører dens kommandoer i spillet."],
          ["»Fejlet«", "En kommando mislykkedes på serveren. Ret årsagen, og brug derefter »Prøv levering igen«, eller markér ordren som leveret."],
          ["»Tilbageholdt«", "Holdt tilbage, fordi betalingen er i tvist. Pluginet leverer den ikke, før Stripe lukker tvisten."],
          ["»Refunderet«", "Pengene er gået tilbage til køberen. Tæller ikke med i totalerne og bliver aldrig leveret."],
        ],
      },
      {
        type: "p",
        text: "Ordresiden viser brugernavnet i spillet, købers e-mail fra Stripe, totalen, tidspunkt for ordre og levering, den server, ordren sendes til, ordre-ID'et og leveringskommandoerne. Gratis ordrer fra en 100 %-kode eller kupon har totalen 0 og ingen e-mail.",
      },
      { type: "heading", text: "Markér som leveret" },
      {
        type: "p",
        text: "Butikkens ejer kan afregne en ventende ordre manuelt: når vedkommende selv har givet varerne, eller pluginet ikke kan levere den (for stor til pluginet, eller en ordre til flere servere fra før opdelingen af ordrer). »Markér som leveret« beder om bekræftelse og registrerer derefter ordren som »Leveret manuelt«, med dato og person. Pluginet kører den aldrig bagefter, heller ikke hvis det allerede havde den i køen, og ordren holder op med at blokere sletningen af butikken. Det kan ikke fortrydes, og refunderede ordrer og ordrer med en åben tvist kan ikke markeres sådan.",
      },
      { type: "note", text: "En ordre, der sidder fast som »Venter«, har sit eget afsnit i [Fejlfinding](#troubleshooting)." },
    ],
  },
  {
    section: "Ordrer og penge",
    slug: "refunds-disputes",
    title: "Refunderinger og tvister",
    summary: "Giv penge tilbage, og håndtér chargebacks.",
    blocks: [
      {
        type: "p",
        text: "På ordresiden refunderer »Refundér ordre« hele beløbet til køberen fra din Stripe-konto, og quickshop giver dig sit gebyr af beløbet tilbage. Det kan ikke fortrydes. En ikke-leveret ordre leveres aldrig mere. Varer, der er givet i spillet, tages ikke automatisk tilbage, så fjern dem selv, hvis det er nødvendigt.",
      },
      {
        type: "list",
        items: [
          "En fuld refundering lavet i Stripe-dashboardet markerer også ordren som refunderet her, men giver ikke platformgebyret tilbage. Refundér fra quickshop for at få gebyret tilbage. En delvis refundering lavet i Stripe lader ordren være uændret.",
          "Efter en fuld refundering får køberen en e-mail om, at pengene er på vej tilbage. Har betalingen en faktura, får hver refundering en kreditnota, også en delvis og en lavet i Stripe-dashboardet, og e-mailen linker til den.",
          "Gratis ordrer har ingen betaling, så der er intet at refundere.",
          "Hvis Stripe afviser, refunderes intet, og beskeden angiver årsagen, for eksempel en tvist om betalingen eller en for lav Stripe-saldo.",
          "Teammedlemmer kan refundere ordrer i de butikker, de hjælper med.",
        ],
      },
      { type: "heading", text: "Tvister" },
      {
        type: "p",
        text: "Når en køber anfægter betalingen i sin bank, får ordren status »I tvist« og, hvis den ikke var leveret endnu, holdes den tilbage, så intet gives ud, mens pengene er i tvist. Svar i Stripe-dashboardet inden Stripes frist. Vinder du, eller lukkes den som en forespørgsel, frigives den tilbageholdte ordre og leveres. Taber du, tæller ordren som refunderet. En leveret ordre forbliver leveret i begge tilfælde.",
      },
      { type: "note", text: "Du er sælger af alt, hvad din butik sælger, så refunderinger og chargebacks håndterer du selv, på din egen Stripe-konto." },
    ],
  },
  {
    section: "Ordrer og penge",
    slug: "fees-and-payouts",
    title: "Gebyrer og udbetalinger",
    summary: "Hvad du betaler, og hvordan du får pengene.",
    blocks: [
      {
        type: "p",
        text: `Det er gratis at åbne en butik. quickshop tager et platformgebyr af hvert salg efter butiksejerens plan: ${FEE} på Free, ${PRO_FEE} på Pro og ${PLANS.NETWORK.feePercent === 0 ? "intet" : NETWORK_FEE} på Network. Stripe lægger sit eget behandlingsgebyr oveni, trukket fra din Stripe-saldo. Siden »Tegnebog« viser det gebyr, der gælder for dig, også en individuel sats, hvis der er aftalt en med dig.`,
      },
      {
        type: "p",
        text: "Stripe tager platformgebyret i det øjeblik, salget sker, så der er ikke noget at betale bagefter. Refunderer du en ordre fra quickshop, får du gebyret tilbage. Gratis ordrer har ingen gebyrer. Hver måned får du ét dokument med de gebyrer, du betalte måneden før. Se [Fakturaer og kvitteringer](#invoices).",
      },
      {
        type: "p",
        text: "Stripe udbetaler automatisk saldoen til din bankkonto efter sin sædvanlige tidsplan. Der er ingen udbetalingsanmodninger og ingen ventetid på quickshop. »Tegnebog« viser din indtjening i hver valuta efter refunderinger og dine seneste 30 dage.",
      },
      { type: "note", text: "Du er sælger af alt, hvad din butik sælger, så moms og afgifter, refunderinger og chargebacks klarer du selv, på din side og i dit Stripe-dashboard." },
    ],
  },
  {
    section: "Ordrer og penge",
    slug: "invoices",
    title: "Fakturaer og kvitteringer",
    summary: "Hvilke dokumenter du og dine købere får.",
    blocks: [
      {
        type: "p",
        text: "Dokumenterne dækker tre slags betalinger: det, spillerne betaler til dine butikker, hvor du er sælger, og det, du betaler for en plan og for gebyrerne på dit salg, hvor quickshop er sælger.",
      },
      { type: "heading", text: "Kvitteringer til købere" },
      {
        type: "list",
        items: [
          "Hver betalt ordre får en bekræftelsesmail fra quickshop til den adresse, køberen har angivet hos Stripe: varerne, totalen, ordre-ID'et og et link til Stripe-kvitteringen, som viser din virksomheds navn og de offentlige oplysninger fra din Stripe-konto.",
          "Stripe kan også sende sin egen kvittering. Slå »Successful payments« og »Refunds« til i Stripe-dashboardet under »Settings«, »Customer emails«, og sæt branding og offentlige virksomhedsoplysninger op. Det er dem, køberne ser.",
          "Gratis ordrer har ingen betaling, så de har ingen kvittering.",
        ],
      },
      { type: "heading", text: "Fakturaer til købere" },
      { type: "p", text: "Slået fra som standard. Slå »FAKTURAER TIL KØBERE« til på siden »Tegnebog«, så udsteder Stripe en betalt faktura fra din Stripe-konto til hver betaling." },
      {
        type: "list",
        items: [
          "Betalingen beder så om en faktureringsadresse og lader køberen købe som virksomhed, med virksomhedsnavn og momsnummer, som kommer på fakturaen.",
          "Fakturaen bruger dine fakturaindstillinger i Stripe: nummerering og præfiks, footer, branding og dit skattenummer. Sæt dem op i Stripe-dashboardet under »Settings«, »Billing«, »Invoices«, før du slår det til.",
          "Bekræftelsesmailen linker til faktura-PDF'en. Stripe sender også selv fakturaen, når »Successful payments« er slået til.",
          "Stripe opkræver et gebyr for hver faktura, der udstedes på den måde, fra din Stripe-saldo.",
          "Indstillingen hører til din Stripe-konto, så den gælder også salg i quickpay, og den virker for betalinger, der startes et minut efter ændringen.",
          "Når den er slået fra, beder en køber, der har brug for en faktura, dig om den, og du udsteder den i dit regnskabsprogram eller i Stripe-dashboardet. Ordren viser vedkommendes e-mail.",
        ],
      },
      { type: "heading", text: "Refunderinger og kreditnotaer" },
      {
        type: "p",
        text: "En fuld refundering sender køberen en e-mail om, at pengene er på vej tilbage, med Stripe-kvitteringen. Har betalingen en faktura, udsteder quickshop på din Stripe-konto en kreditnota for hver refundering, også dem lavet i Stripe-dashboardet, og refunderings-e-mailen linker til den. Delvise refunderinger får en kreditnota på det refunderede beløb, uden e-mail. En kreditnota, der ikke kunne udstedes, skrives i loggen og kan udstedes fra fakturaen i Stripe-dashboardet.",
      },
      { type: "heading", text: "Fakturaer for din plan" },
      {
        type: "list",
        items: [
          "Hver betaling for Pro eller Network får en faktura i den valuta, du valgte ved betalingen: PLN, EUR eller USD. »Konto«, »Fakturaer« viser dem med PDF og et link til Stripes fakturaside og desuden en kreditnota for hvert refunderet beløb, også et delvist.",
          "Skift mellem Pro og Network afregner Stripe forholdsmæssigt, og fakturaen viser det.",
          "Betalingen beder om dit navn og din faktureringsadresse. Virksomhedsnavn og skattenummer er valgfrie: som privatperson lader du dem stå tomme, og dokumenterne viser kun dit navn og din adresse. »Faktureringsoplysninger« åbner Stripes faktureringsside, hvor du ændrer dem til de næste dokumenter.",
        ],
      },
      { type: "heading", text: "Dokumenter med platformgebyrer" },
      {
        type: "list",
        items: [
          "Den 2. i hver måned får hver sælger, der har betalt gebyrer måneden før, et dokument, der viser dem for sig for hver app, quickshop og quickpay, og hver valuta.",
          "Gebyrerne er allerede trukket fra hvert salg, så dokumentet udstedes som betalt. Der er intet at betale.",
          "Et Stripe-dokument dækker én valuta, så sælger du i flere valutaer, får du ét dokument for hver.",
          "Du finder dem under »Fakturaer« på siden »Konto«, under planfakturaerne, med PDF.",
        ],
      },
      {
        type: "p",
        text: "Planfakturaer, dokumenter med gebyrer og kreditnotaer til dem indeholder udsteders navn og adresse og oplysningen om, at udsteder er momsfritaget i henhold til art. 113 stk. 1 i den polske momslov, så de viser ikke moms, og den beregnes ikke.",
      },
      {
        type: "note",
        text: "Du er sælger i dine butikker, så moms og andre afgifter på dit salg er på din side, og quickshop lægger ikke afgifter oven i dine betalinger. Platformgebyret vises ved hver betaling i Stripe-dashboardet som applikationsgebyr (application fee).",
      },
    ],
  },
  {
    section: "Ordrer og penge",
    slug: "analytics",
    title: "Salg og statistik",
    summary: "Sådan læser du salgsdiagrammerne.",
    blocks: [
      {
        type: "p",
        text: "Butikkens side viser et salgsdiagram for de seneste 7, 30, 90 eller 365 dage med omsætning, antal ordrer (inklusive gratis) og ændringen af begge i forhold til det samme antal dage før. Refunderede ordrer udelades overalt.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Salgsdiagrammer", `${ANALYTICS_DAYS.BASIC} dage`, `${ANALYTICS_DAYS.PRO} dage`, `${ANALYTICS_DAYS.NETWORK} dage`],
          ["Intervaller", "7d og 30d", "7d, 30d og 90d", "7d, 30d, 90d og 365d"],
          ["Sammenligning med forrige periode", "7d", "7d og 30d", "7d, 30d og 90d"],
        ],
      },
      {
        type: "p",
        text: "Felterne under diagrammet - de seneste 24 timer, 7 dage, 30 dage og samlet indtjening - afhænger ikke af planen. Dashboardets forside summerer de butikker, du ejer, uden dem, der er delt med dig: antal butikker, solgte produkter (ordrer, der ikke er refunderet), indtjening og dine seneste 30 dage. Historikken begrænser kun diagrammerne. Ingen plan sletter ordrer.",
      },
    ],
  },
  {
    section: "Ordrer og penge",
    slug: "payment-methods",
    title: "Betalingsmetoder",
    summary: "Hvilke betalingsmetoder købere ser, og hvordan du tilføjer flere.",
    blocks: [
      {
        type: "p",
        text: "Betalingen kører på din egen Stripe-konto, og Stripe vælger de metoder, der vises for hver køber: dem, der er slået til på din konto, og som passer til købers land, butikkens valuta og beløbet. Kort, Apple Pay og Google Pay virker næsten overalt. Lokale metoder som BLIK, Przelewy24, iDEAL, Bancontact og EPS vises, hvor de passer.",
      },
      {
        type: "p",
        text: "Siden »Tegnebog« viser de metoder, der er aktive på din konto, og dem, der er slået til, men stadig venter på Stripe. »Slå flere til hos Stripe« åbner Stripe-dashboardet under »Settings«, »Payment methods«. Nogle metoder kræver ekstra oplysninger fra dig, før Stripe aktiverer dem.",
      },
      {
        type: "table",
        columns: ["Metode", "Butikkens valuta", "Godt at vide"],
        rows: [
          ["Kort, Apple Pay, Google Pay, Link", "Enhver", "Apple Pay og Google Pay vises på de enheder og i de browsere, hvor køberen har sat dem op."],
          ["BLIK", "PLN", "Købere i Polen bekræfter betalingen med en kode fra bankens app."],
          ["Przelewy24", "PLN eller EUR", "Hurtige onlineoverførsler i Polen."],
          ["iDEAL", "EUR", "Online bankbetalinger i Holland."],
          ["Bancontact", "EUR", "Betaling med kort og i app i Belgien."],
          ["EPS", "EUR", "Online bankbetalinger i Østrig."],
          [
            "SEPA-direkte debitering og andre direkte debiteringer",
            "Afhænger af metoden",
            "Betalingen afregnes over flere dage. Ordren registreres og leveres først da. Betalingen skjuler disse metoder, når en rabatkode med brugsgrænse er brugt.",
          ],
        ],
      },
      { type: "heading", text: "Ikke tilgængelige" },
      {
        type: "list",
        items: [
          "PayPal. Via Stripe er PayPal kun tilgængelig for marketplaces, der selv modtager betalinger. Stripe tilbyder det ikke til platforme som quickshop, hvor hver sælger modtager betalinger direkte på sin egen konto.",
          "paysafecard. Stripe understøtter ikke paysafecard. Det ville kræve en særskilt aftale med paysafecard og en betalingsvej uden for Stripe, som quickshop ikke har.",
        ],
      },
      { type: "heading", text: "Refunderinger" },
      {
        type: "p",
        text: "En refundering går tilbage til den metode, køberen betalte med. Ved andre metoder end kort kræver Stripe en tilstrækkelig tilgængelig saldo på din konto, ellers mislykkes refunderingen i stedet for at vente. BLIK, Przelewy24, iDEAL, Bancontact og EPS bekræfter betalingen med det samme, så leveringen er lige så hurtig som med kort.",
      },
    ],
  },
  {
    section: "Sælgerguide",
    slug: "healthy-stripe-account",
    title: "Hold din Stripe-konto sund",
    summary: "Små indstillinger, der holder udbetalingerne i gang og tvisterne få.",
    blocks: [
      {
        type: "p",
        text: "Stripe holder øje med konti, der sælger digitale varer. De fleste problemer begynder med en køber, der ikke genkender betalingen eller ikke kan kontakte dig. Disse indstillinger tager få minutter i Stripe-dashboardet og forhindrer de fleste af dem.",
      },
      {
        type: "list",
        items: [
          "Tekst på kontoudtoget. Sæt under »Settings«, »Business details« det navn, dine spillere kender, for eksempel serverens navn. Købere ser det på bankudtoget, og et navn, ingen genkender, er en hyppig årsag til tvister.",
          "Kontakt-e-mail og website. Tilføj en kontakt-e-mail, et telefonnummer, hvis du har et, og et link til butikken i de offentlige oplysninger. Stripe viser dem på kvitteringer. Mojangs retningslinjer kræver også, at købere kan kontakte dig på anden måde end via en chat eller et link til et forum.",
          "Tydelige produkter. Skriv præcis, hvad pakken giver, på hvilken server og i hvor lang tid. »VIP i 30 dage på Survival: /hat og guldfarvet brugernavn« er bedre end »VIP«.",
          "Regler for refundering. Læg dem i butikken og i serverens regler, og hold dig til dem. Se [Mindreårige og refunderinger](#minors-and-refunds).",
          "Leveringsspor. Hver ordre gemmer spillerens brugernavn, købers e-mail, leveringstidspunktet og de kørte kommandoer. Gem også serverlogs. Det er dine beviser, når en betaling havner i en tvist.",
          "Svar Stripe. Når Stripe beder om dokumenter eller oplysninger, så svar hurtigt. Siden »Tegnebog« viser, hvornår Stripe venter på noget.",
          "Hold tvisterne sjældne. Kortorganisationerne tager virksomheder med mange tvister ind i overvågningsprogrammer. Refundér for en ærlig fejl, før køberen går til banken.",
        ],
      },
      { type: "note", text: "Stripe-kontoen er din, og Stripes vilkår gælder direkte for den. quickshop kan ikke løfte en begrænsning, Stripe lægger på den." },
    ],
  },
  {
    section: "Sælgerguide",
    slug: "disputes",
    title: "Tvister og chargebacks",
    summary: "Hvad der sker, når en køber går til banken, og hvordan du svarer.",
    blocks: [
      {
        type: "p",
        text: "En tvist, også kaldet et chargeback, begynder, når en køber beder sin bank om at tilbageføre en kortbetaling. Stripe trækker straks tvistbeløbet og et eventuelt tvistgebyr fra din saldo og giver dig så besked. Derefter accepterer du tvisten eller sender beviser inden fristen, som normalt er 7 til 21 dage afhængigt af kortorganisationen. Det er købers bank, der afgør den.",
      },
      {
        type: "p",
        text: "Købere kan som regel rejse en tvist op til cirka 120 dage efter betalingen. quickshop markerer ordren som »I tvist« og, hvis den ikke var leveret endnu, holder den tilbage, til Stripe lukker tvisten.",
      },
      { type: "heading", text: "Sådan svarer du på en tvist" },
      {
        type: "steps",
        items: [
          "Åbn tvisten i Stripe-dashboardet, og notér dens årsag og frist.",
          "Åbn ordren i quickshop. Notér spillerens brugernavn, købers e-mail, tidspunkt for ordre og levering og de kørte kommandoer.",
          "Tilføj beviser for, at spilleren fik købet: serverlogs med kommandoerne, at spilleren kom ind på serveren efter købet, og at vedkommende brugte det købte.",
          "Tilføj dine regler for refundering og de beskeder, du har udvekslet med køberen.",
          "Skriv et kort, sagligt resumé, og send det. Stripe modtager kun ét svar, så vedlæg alt på én gang.",
        ],
      },
      {
        type: "table",
        columns: ["Årsag", "Hvad der hjælper"],
        rows: [
          [
            "Svindel (Fraudulent)",
            "Bevis for, at kortindehaverens spiller købte: den samme spiller kom ind på serveren før og efter købet, brugte varerne eller havde købt før uden problemer. Hvis betalingen blev bekræftet med 3D Secure, vedlægger Stripe det for dig.",
          ],
          ["Produktet blev ikke modtaget (Product not received)", "Leveringstidspunktet og kommandoerne fra ordresiden samt serverlogs, der viser, at varerne nåede frem."],
          ["Produktet er uacceptabelt (Product unacceptable)", "Produktbeskrivelsen fra købstidspunktet og det, spilleren fik."],
          ["Ikke genkendt betaling (Unrecognized)", "Din tekst på kontoudtoget, bekræftelsesmailen og ordreoplysningerne. Ofte genkendte køberen simpelthen ikke navnet."],
          ["Dublet (Duplicate)", "Bevis for, at hver betaling var en særskilt ordre, eller en refundering af dubletten."],
          ["Kredit ikke behandlet (Credit not processed)", "Dine regler for refundering og årsagen til, at ordren ikke var berettiget, eller bevis for refunderingen."],
        ],
      },
      { type: "heading", text: "Forespørgsler" },
      {
        type: "p",
        text: "Nogle tvister begynder som en forespørgsel, altså en anmodning om oplysninger før et chargeback. Svar altid på dem. En ignoreret forespørgsel bliver som regel til et chargeback, som ikke kan vindes.",
      },
      { type: "heading", text: "Hvornår du skal acceptere" },
      {
        type: "p",
        text: "Hvis køberen har ret, eller beløbet ikke er din tid værd, så accepter tvisten. En tabt tvist tæller her som en refundering, og en tilbageholdt ordre bliver da aldrig leveret. En refundering, du laver, før køberen rejser en tvist, undgår tvistgebyret helt.",
      },
    ],
  },
  {
    section: "Sælgerguide",
    slug: "minors-and-refunds",
    title: "Mindreårige og refunderinger",
    summary: "Mange spillere er under 18. Vær forberedt.",
    blocks: [
      {
        type: "p",
        text: "Mange Minecraft-spillere er børn eller teenagere, og nogle betaler med en forælders kort uden at spørge. Når forælderen ser trækket, ringer vedkommende ofte til banken, og du får en svindeltvist, der er svær at vinde. Tydelige regler og en hurtig refundering koster mindre end en tabt tvist.",
      },
      {
        type: "list",
        items: [
          "Skriv dine regler for refundering ned, og vis dem i butikken og i serverens regler. Skriv, hvornår du refunderer, for eksempel for en betaling uden kortindehaverens samtykke, en ordre, der aldrig nåede frem, eller en dublet.",
          "Skriv, at spillere under 18 har brug for en forælders eller værges samtykke, før de køber.",
          "Når en forælder fortæller dig om et køb, vedkommende ikke har givet samtykke til, så refundér ordren, og fjern derefter varerne i spillet. En hurtig refundering stopper som regel tvisten.",
          "Svar hurtigt på refunderingsanmodninger, pr. e-mail. Mojangs retningslinjer kræver også, at købere har adgang til deres betalings- og købshistorik. Siden »Ordrer« finder hver spillers ordrer ud fra brugernavnet.",
          "I nogle lande har forbrugere fortrydelsesret ved onlinekøb med særlige regler for digitalt indhold, der leveres med det samme. Hvad der gælder, afhænger af, hvor du og dine købere befinder jer, så tjek de lokale forbrugerregler.",
        ],
      },
      {
        type: "note",
        text: "»Refundér ordre« på ordresiden refunderer hele beløbet til køberen, og quickshop giver dig sit gebyr tilbage. Det kan ikke fortrydes, og varer, der allerede er leveret, bliver i spillet, medmindre du fjerner dem.",
      },
    ],
  },
  {
    section: "Sælgerguide",
    slug: "fraud",
    title: "Svindel, Radar og 3D Secure",
    summary: "Hold stjålne kort ude af din butik.",
    blocks: [
      {
        type: "p",
        text: "Digitale varer, der leveres på få sekunder, tiltrækker stjålne kort. En svindeltvist koster dig betalingen, varerne og et gebyr, så det betaler sig at standse svindel tidligt.",
      },
      { type: "heading", text: "Hvad Stripe gør" },
      {
        type: "list",
        items: [
          "Radar, Stripes system til at opdage svindel, tjekker kortbetalinger og blokerer de mest risikable. Betalinger i quickshop kører direkte på din konto, så dine egne Radar-indstillinger og -regler gælder.",
          "3D Secure beder køberen bekræfte betalingen i sin bank, som regel i bankens app. Betalingen bruger det, når banken eller reglerne kræver det, for eksempel den europæiske stærke kundeautentificering (SCA), og når Radar beder om det.",
          "Når en betaling, der er bekræftet med 3D Secure, senere havner i en tvist som svindel, går tabet som regel over til kortets bank. Stripe garanterer det ikke for en enkelt betaling.",
          "Med Radar for Fraud Teams, et betalt tilføjelsesprodukt fra Stripe, kan du skrive egne regler, for eksempel kræve 3D Secure over et vist beløb eller blokere lande, du aldrig sælger til.",
        ],
      },
      { type: "heading", text: "Tegn på et stjålet kort" },
      {
        type: "list",
        items: [
          "Flere ordrer i træk til én spiller, hver med et andet kort eller en anden e-mail.",
          "En helt ny spiller, der med det samme køber de dyreste pakker.",
          "Mange små betalinger, som kan betyde, at nogen tester kort.",
          "En e-mail, der intet har med spilleren at gøre, eller en engangsadresse.",
        ],
      },
      { type: "heading", text: "Hvad du kan gøre" },
      {
        type: "list",
        items: [
          "Refundér en betaling, du mener er svindel, før den havner i en tvist, og fjern varerne. En refundering koster mindre end en tvist.",
          "Gennemgå de betalinger, Radar har markeret, i Stripe-dashboardet.",
          "Udeluk spillere, der bliver ved. En ordre i tvist, der ikke var leveret endnu, holdes tilbage, til Stripe lukker tvisten.",
        ],
      },
    ],
  },
  {
    section: "Sælgerguide",
    slug: "minecraft-rules",
    title: "Hvad Minecraft-servere må sælge",
    summary: "Mojangs retningslinjer med enkle ord.",
    blocks: [
      {
        type: "p",
        text: "Hvis du sælger noget på en Minecraft-server, gælder Mojangs Minecraft Usage Guidelines for dig, og det er Mojang, der afgør, om en given indtjeningsmåde er i overensstemmelse med dem. Dette er et kort resumé. Læs de fulde retningslinjer på minecraft.net/usage-guidelines, for de ændres fra tid til anden.",
      },
      { type: "heading", text: "Du må sælge" },
      {
        type: "list",
        items: [
          "Adgang til serveren, til samme pris for alle og med samme adgang for enhver, der betaler.",
          "Kosmetik som hatte, kæledyr, partikler, chatfarver eller mærker ved brugernavnet. Ikke kapper og intet, der ligner en Minecraft-kappe.",
          "Tilføjelser, der påvirker spillet, så længe de ikke ødelægger spillet for andre spillere og ikke giver en fordel i konkurrence.",
          "Valuta i spillet, hvis den ikke kan hæves, overføres til andre servere eller veksles til rigtige penge og ikke ligner Minecoins.",
          "Donationer, så længe donoren ikke får noget, som kun vedkommende kan bruge. Belønninger til hele serveren, når et indsamlingsmål er nået, er i orden.",
        ],
      },
      { type: "heading", text: "Du må ikke" },
      {
        type: "list",
        items: [
          "Sælge en fordel over andre spillere, altså såkaldt pay-to-win: for eksempel stærkere våben, rustning eller PvP-kits eller fremskridt, andre ikke kan nå uden at betale.",
          "Sælge kapper eller noget, der skal ligne dem.",
          "Sælge noget, der ikke er passende for alle aldersgrupper. Retningslinjerne nævner pengespil som upassende, så tænk dig godt om, før du sælger betalte tilfældige belønninger som kassenøgler.",
          "Gøre adgang til serveren afhængig af, at man har et andet produkt eller en anden tjeneste.",
          "Få butikken til at se officiel ud eller knyttet til Mojang eller Microsoft.",
        ],
      },
      { type: "heading", text: "Hvad du skal vise" },
      {
        type: "list",
        items: [
          "En meddelelse som »NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT« i butikken, på websitet og i opslag. En quickshop-butik viser den i footeren. Tilføj den også på dine egne sider.",
          "Hvem der driver serveren og sælger varerne, og hvordan man kontakter dig om køb. Et link til en chat eller et forum er ikke nok, så oplys en e-mail.",
          "Alt indhold og alle priser, før en spiller kommer ind på serveren eller registrerer sig.",
          "Betalings- og købshistorik for enhver, der har betalt dig. Det sørger bekræftelsesmailene og din side »Ordrer« for.",
          "At du er ansvarlig for dine spilleres data og privatliv.",
        ],
      },
    ],
  },
  {
    section: "Sælgerguide",
    slug: "taxes",
    title: "Skat og sælgerrollen",
    summary: "Du er sælgeren. Hvad det betyder, i store træk.",
    blocks: [
      {
        type: "p",
        text: "quickshop giver dig en butik, betaling og levering, men sælgeren er dig. Betalinger kører på din egen Stripe-konto, købere køber af dig, og skat på dit salg er på din side. quickshop lægger ikke afgifter oven i dine betalinger og indberetter eller afregner intet for dig.",
      },
      { type: "heading", text: "Salg som privatperson" },
      {
        type: "p",
        text: "Mange serverejere starter uden en virksomhed, og Stripe lader dig registrere dig som privatperson. I mange lande er regelmæssigt salg for at tjene penge dog erhvervsmæssig virksomhed, selv når det er småt. Det kan betyde registrering, bogføring, indkomstskat af indtjeningen eller at skulle opkræve moms eller salgsafgift. I nogle lande er der beløbsgrænser, under hvilke en del af forpligtelserne ikke gælder, og for digitale varer kan reglerne afhænge af, hvor køberen bor.",
      },
      {
        type: "list",
        items: [
          "Om regelmæssigt salg gør dig til erhvervsdrivende, der hvor du bor, og om du skal registrere dig.",
          "Hvordan din indtjening beskattes, og hvilke regnskaber du skal føre. Stripes rapporter og din side »Ordrer« hjælper med det.",
          "Om du skal opkræve moms, GST eller salgsafgift, fra hvilket beløb og for hvilke købere.",
          "Om købere skal have en faktura eller kvittering i en bestemt form. »FAKTURAER TIL KØBERE« på siden »Tegnebog« får Stripe til at udstede fakturaer for dig.",
          "Hvis du er under 18, så tal først med en forælder eller værge. Om du kan have en Stripe-konto eller drive virksomhed, afhænger af Stripes vilkår og lokal lovgivning.",
        ],
      },
      {
        type: "note",
        text: "Det er generelle oplysninger og ikke juridisk eller skattemæssig rådgivning, og reglerne varierer fra land til land. Spørg din lokale skattemyndighed eller en revisor, før du begynder at sælge, og gem deres svar skriftligt.",
      },
    ],
  },

  {
    section: "Konto",
    slug: "plans",
    title: "Planer: Free, Pro og Network",
    summary: "Start gratis, og gå op, når du vokser.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Pris pr. måned", "Gratis, for altid", planPrices("PRO"), planPrices("NETWORK")],
          ["Platformgebyr på salg", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripes behandlingsgebyrer", "Betales til Stripe", "Betales til Stripe", "Betales til Stripe"],
          ["Dine butikker", ...planCount("shops", "Ubegrænset")],
          ["Servere pr. butik", ...planCount("serversPerShop", "Ubegrænset")],
          ["Synlige produkter pr. butik", ...planCount("activeProductsPerShop", "Ubegrænset")],
          ["Teammedlemmer pr. butik", ...planSeats("Kun ejeren", "{n}, med roller")],
          ["Salgsdiagrammer", `${ANALYTICS_DAYS.BASIC} dage`, `${ANALYTICS_DAYS.PRO} dage`, `${ANALYTICS_DAYS.NETWORK} dage`],
          ["Produkter, betaling, levering via plugin, kuponer og rabatkoder", "Ja", "Ja", "Ja"],
          ["Varianter, pakker og lager", ...planHas("advancedProducts", "Ja", "Nej")],
          ["Planlagte kampagner og udgivelse", ...planHas("scheduledPromotions", "Ja", "Nej")],
          ["Avancerede rabatkoder", ...planHas("advancedCoupons", "Ja", "Nej")],
          ["Premium-temaer", ...planHas("premiumThemes", "Ja", "Nej")],
          ...(DOMAINS ? [["Eget domæne", DOMAINS_ON_BASIC ? "Ja" : "Nej", "Ja", "Ja"]] : []),
          ["Butikswidgets og avanceret udseende", ...planHas("advancedAppearance", "Ja", "Nej")],
          ["Skjul »Powered by quickshop«", ...planHas("branding", "Ja", "Nej")],
          ["Avancerede rapporter, CSV-eksport og backup af butikken", ...planHas("exports", "Ja", "Nej")],
          ["Egen CSS", ...planHas("customCss", "Ja", "Nej")],
          ["Teamroller", ...planHas("advancedRoles", "Ja", "Nej")],
          ["Skrivebeskyttet REST API", ...planHas("apiAccess", "Ja", "Nej")],
          ["Oversigt over alle butikker og servere", ...planHas("networkManagement", "Ja", "Nej")],
          ["Prioriteret support", ...planHas("prioritySupport", "Ja", "Nej")],
        ],
      },
      {
        type: "p",
        text: "Ubegrænset betyder ingen grænse i planen inden for rimelig brug. Synlige produkter er dem, der ikke er skjult, en server er én intern adresse i dine servermodes, og ventende invitationer tæller som teammedlemmer. Stripes behandlingsgebyrer er ikke en del af nogen plan: Stripe trækker dem fra din egen Stripe-saldo.",
      },
      { type: "heading", text: "Hvad hver plan indeholder" },
      {
        type: "p",
        text: `Med Free åbner du ${FREE_LIMITS.shops} butik med ${FREE_LIMITS.serversPerShop} server og op til ${FREE_LIMITS.activeProductsPerShop} synlige produkter. Du sælger ranks, kits og nøgler, som pluginet leverer, giver rabatkoder med procentrabat, brugsgrænse og slutdato, bruger standardtemaerne, en meddelelsesbjælke og en community-widget og ser ${ANALYTICS_DAYS.BASIC} dages salgsdiagrammer. Alle planer har siden »Servere« og en leveringstidslinje på hver ordre, fra betalingen til den server, der udførte leveringen. Kun du styrer butikken.`,
      },
      {
        type: "p",
        text: `Pro er til voksende servere: op til ${PRO_LIMITS.shops} butikker, ${PRO_LIMITS.serversPerShop} servere og ${PRO_LIMITS.activeProductsPerShop} synlige produkter pr. butik, ${PRO_LIMITS.teamMembers} teammedlemmer pr. butik, ${ANALYTICS_DAYS.PRO} dages salgsdiagrammer og et platformgebyr på ${PRO_FEE}. Pro tilføjer:`,
      },
      {
        type: "list",
        items: [
          "Varianter og pakker: sælg VIP i 30, 90 og 365 dage som valgmuligheder i ét produkt, saml produkter i pakker, og stop salget ved den lagerbeholdning, du angiver.",
          "Planlagte kampagner og udgivelse: en kampagne eller et nyt produkt starter og slutter på de tidspunkter, du vælger.",
          "Avancerede rabatkoder: et fast beløb i rabat, en startdato, en mindste kurv, koder kun til bestemte produkter eller kategorier og en grænse pr. spiller.",
          DOMAINS
            ? "Premium-temaer, et eget domæne, butikswidgets til et salgsmål og seneste køb samt avancerede indstillinger for udseendet."
            : "Premium-temaer, butikswidgets til et salgsmål og seneste køb samt avancerede indstillinger for udseendet.",
          "Avancerede rapporter, CSV-eksport af dine ordrer og dit salg og en backup af hele butikken.",
          "Indstillinger for branding, for eksempel at skjule »Powered by quickshop« i din butik.",
        ],
      },
      {
        type: "p",
        text: `Network er til netværk med mange servere og meget personale: intet platformgebyr (${NETWORK_FEE}), ingen grænse i planen for butikker, servere eller produkter, ${NETWORK_LIMITS.teamMembers} teammedlemmer pr. butik og ${ANALYTICS_DAYS.NETWORK} dages salgsdiagrammer. Network indeholder alt i Pro og tilføjer:`,
      },
      {
        type: "list",
        items: [
          "Teamroller, så supportpersonale kan håndtere ordrer og leveringer uden at røre produkter eller udbetalinger.",
          "Et skrivebeskyttet REST API til dine egne værktøjer og dashboards.",
          "Egen CSS oven på ethvert tema.",
          "Én oversigt over alle dine butikker og servere.",
          "Prioriteret support.",
        ],
      },
      {
        type: "p",
        text: "En administrator kan også give en konto Pro eller Network, med slutdato eller uden. Siden »Konto« viser så planen som tildelt og til hvornår. Du får den højeste af den plan, du betaler for, og den tildelte, og når tildelingen slutter, gælder igen den plan, du betaler for.",
      },
      {
        type: "p",
        text: "Du betaler for en betalt plan i PLN, EUR eller USD. Betalingen foreslår en valuta ud fra browserens sprog, og du kan ændre den. Abonnementet og dets fakturaer bliver i den valuta. Stripes behandlingsgebyrer gælder på alle planer, og et individuelt gebyr aftalt med dig erstatter planens sats.",
      },
      {
        type: "p",
        text: "Betaling, udbetalinger, pluginet, servermodes, kuponer, MOTD og siden Look virker på samme måde på alle planer. Ingen plan sletter ordrer; diagramhistorikken begrænser kun, hvad diagrammerne viser.",
      },
      { type: "heading", text: "Skift plan" },
      {
        type: "p",
        text: "Åbn »Konto« og derefter »Se planer« eller »Administrer plan«. Fra Free åbner valget af Pro eller Network en Stripe-betaling, der beder om en faktureringsadresse. Virksomhedsnavn og skattenummer er valgfrie. Planen skifter, når betalingen er bekræftet, og fornyes hver måned, til du opsiger den.",
      },
      {
        type: "p",
        text: "På en betalt plan åbner »Skift til Pro« eller »Skift til Network« en Stripe-side, der før bekræftelsen viser det forholdsmæssige beløb for resten af faktureringsperioden. Abonnementet beholder sin valuta. For at betale i en anden skal du opsige planen og starte en ny, når den gamle er slut.",
      },
      { type: "p", text: "»Skift til Free« åbner Stripes faktureringsside, hvor du opsiger planen. Planen virker til udgangen af den betalte periode, og siden »Konto« viser, til hvornår." },
      { type: "p", text: "Hver betaling får en faktura, som du ser under »Fakturaer« på siden »Konto« med PDF. Se [Fakturaer og kvitteringer](#invoices)." },
      {
        type: "p",
        text: `Et skift til en mindre plan sletter intet. Butikker, servere, produkter og teammedlemmer over de nye grænser bliver ved med at virke; du kan bare ikke tilføje flere, så længe du er over en grænse. Når du går tilbage til Free, har nyt salg et gebyr på ${FEE}, de længere salgsdiagrammer låses${DOMAINS && !DOMAINS_ON_BASIC ? ", egne domæner holder op med at åbne butikken, men forbliver gemt" : ""}, butikker med et premium-tema går over til standardudseendet, og egen CSS holder op med at gælde. Planlagte kampagner, som du allerede har sat op, kører videre.`,
      },
      { type: "note", text: "quickshop og quickpay deler en konto, så én plan dækker begge." },
    ],
  },
  {
    section: "Konto",
    slug: "api",
    title: "REST-API",
    summary: "Læs dine ordrer, produkter og salg fra dine egne værktøjer.",
    blocks: [
      { type: "p", text: "Network-planen indeholder en skrivebeskyttet REST-API til de butikker, du ejer. Brug den til at fodre en Discord-bot, et regneark eller dit eget dashboard. Den ændrer aldrig noget i dine butikker." },
      { type: "heading", text: "API-nøgler" },
      { type: "p", text: `Åbn »Konto« i dashboardet, og find »Network-API«. Vælg »Alle dine butikker« eller én butik, og klik på »Ny API-nøgle«. Nøglen begynder med qsa_ og vises kun hel én gang, så kopiér den med det samme. Du kan have op til ${MAX_API_KEYS} API-nøgler, se hvornår hver af dem sidst blev brugt, og tilbagekalde enhver af dem.` },
      { type: "note", text: "API-nøgler og plugin-nøgler er adskilt. En plugin-nøgle virker aldrig på REST-API'en, og en API-nøgle virker aldrig i pluginet. Behandl API-nøgler som adgangskoder." },
      { type: "p", text: "Kun ejeren af en butik kan oprette en nøgle til den. Butikker, du kun hjælper med som teammedlem, er ikke en del af API'en. Nøglen tjekker din plan ved hver forespørgsel: hvis din plan ikke længere indeholder API-adgang, afvises forespørgsler med 403 og koden plan_feature, indtil du er tilbage på Network. Det virker på alle planer at tilbagekalde en nøgle." },
      { type: "heading", text: "Sådan sender du forespørgsler" },
      { type: "p", text: "Send nøglen i headeren Authorization som Bearer-token. Hvert svar er JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Hvad det returnerer"],
        rows: [
          ["GET /api/v1/shops", "De butikker, nøglen kan læse, ældste først: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Ordrer, nyeste først. limit (fra 1 til ${ORDER_PAGE_MAX}, standard ${ORDER_PAGE_DEFAULT}), cursor (next_cursor fra forrige side) og since (en ISO 8601-dato eller unix-sekunder; ordrer oprettet på eller efter det tidspunkt).`],
          ["GET /api/v1/shops/{id}/products", `Alle produkter, også skjulte, i en fast rækkefølge. limit (fra 1 til ${ORDER_PAGE_MAX}, standard ${ORDER_PAGE_DEFAULT}) og cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Omsætning og antal ordrer pr. UTC-døgn for de seneste days dage, i dag medregnet, uden refunderede ordrer. days fra 1 til ${PLANS.NETWORK.analyticsDays}, standard 30.`],
        ],
      },
      { type: "p", text: "Ordrer og produkter kommer i sider som { \"data\": [...], \"next_cursor\": \"...\" }. Send next_cursor tilbage som cursor for at få næste side; når den er null, er der ikke flere sider. Butikker kommer som { \"data\": [...] } og salg som ét objekt { \"data\": {...} }. Tidspunkter er unix-sekunder, salgsdage er datoer på formen YYYY-MM-DD, og beløb er almindelige tal." },
      {
        type: "list",
        items: [
          "En ordre har id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed og created_at. Købernes e-mailadresser er aldrig en del af API'en.",
          "Et produkt har id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at og updated_at.",
          "Salg har currency, days, revenue, orders og series, med én post { day, revenue, orders } pr. dag.",
        ],
      },
      { type: "heading", text: "Fejl og grænser" },
      { type: "p", text: "En fejl er JSON med error: true og en message, og de fleste fejl har også en code." },
      {
        type: "table",
        columns: ["Status", "Betydning"],
        rows: [
          ["400", "En parameter er ugyldig (koden bad_request), for eksempel en værdi for cursor, since eller days. Beskeden siger hvilken."],
          ["401", "Nøglen mangler, er forkert, er tilbagekaldt eller er ikke en API-nøgle (koden unauthorized)."],
          ["403", "Din plan indeholder ikke API-adgang (koden plan_feature)."],
          ["404", "Ingen butik med det id for denne nøgle (koden not_found): butikken er ikke din, eller nøglen hører til en anden butik."],
          ["429", `For mange forespørgsler. Hver nøgle må sende ${API_REQUESTS_PER_MINUTE} forespørgsler i minuttet; vent det antal sekunder, Retry-After angiver.`],
        ],
      },
    ],
  },
  {
    section: "Konto",
    slug: "account",
    title: "Din konto",
    summary: "Login, nøgler, dataeksport og sletning af kontoen.",
    blocks: [
      {
        type: "p",
        text: "Du logger ind med Discord. Der er ingen adgangskode. Siden »Konto« rummer din plan, planfakturaer, dokumenter med gebyrer og kreditnotaer under »Fakturaer«, API-nøgler under »Nøgler«, »Anmod om dine data« og »Slet konto«.",
      },
      { type: "heading", text: "Fakturaer" },
      {
        type: "p",
        text: "»Fakturaer« viser dine nyeste dokumenter, op til 24 fakturaer og 24 kreditnotaer: planfakturaer med nummer, dato, total og status (»Betalt«, »Forfalden«, »Annulleret« eller »Ubetalt«), de månedlige dokumenter under »PLATFORMSGEBYRER« og under dem kreditnotaerne, hver med PDF. »Faktureringsoplysninger« åbner Stripes faktureringsside, hvor du ændrer navn, adresse, skattenummer eller e-mail på de næste dokumenter. Virksomhedsnavn og skattenummer er valgfrie. Knappen vises, når du allerede har en faktureringsprofil, altså efter den første betaling for en plan eller det første dokument med gebyrer.",
      },
      { type: "heading", text: "Hent dine data" },
      {
        type: "p",
        text: "»Send mig mine data på mail« sender til din e-mail fra Discord en fil med alt, der er gemt om din konto i quickshop og quickpay - butikker, produkter, ordrer, servere, sider, salg og køb. Du kan bede om det to gange i timen.",
      },
      { type: "heading", text: "Slet kontoen" },
      {
        type: "p",
        text: "quickshop og quickpay deler en konto, så sletningen lukker begge og kan ikke fortrydes. Næste side viser alt, der først skal afregnes, og beder dig skrive en frase som bekræftelse.",
      },
      {
        type: "list",
        items: [
          "Slet først dine butikker. Det sletter permanent deres ordrer, så hent dine data først.",
          "Opsig Pro- eller Network-planen, og vent, til abonnementet er slut.",
          "Forhold i quickpay, som udbetalinger fra Discord-servere, abonnementer på sider, åbne tvister og ventende udbetalingsanmodninger, afregner du i quickpay.",
        ],
      },
      {
        type: "p",
        text: "Med det samme slettes: login via Discord, alle sessioner, pluginets API-nøgler, dine medlemskaber i andres butikker, invitationer sendt til dig samt dit navn, din e-mail, dit avatarbillede og dit Discord-brugernavn. Uden dit navn og din e-mail bliver: quickpays salgsposter, som regnskabsreglerne og reglerne for chargebacks kræver. Selve Stripe-kontoen slettes ikke - du styrer den i Stripe. Logger du ind igen senere, oprettes en ny, tom konto.",
      },
    ],
  },
  {
    section: "Konto",
    slug: "legal",
    title: "Vilkår, privatliv og cookies",
    summary: "Dokumenter og valg, der gælder dig og dine købere.",
    blocks: [
      {
        type: "p",
        text: "Vilkårene, Sælgervilkårene, Databehandleraftalen, Privatlivspolitikken og Cookiepolitikken er udgivet på engelsk og polsk. Når du opretter en butik, forbinder Stripe og køber en plan, bliver du bedt om at acceptere de aktuelle versioner, når de er ændret.",
      },
      { type: "p", text: "Du er sælgeren: dine købere køber af dig, og quickshop kører betalingen på din Stripe-konto. Butikken fortæller det til køberne ved siden af betalingsknappen." },
      {
        type: "p",
        text: "quickshop bruger nødvendige cookies, så login virker. Optælling af besøg med Vercel Analytics slås først til, når du klikker på »Accepter analyse«. »Afvis analyse« holder den slået fra. Du kan til enhver tid ændre dit valg med knappen »Cookie settings« på siden med cookiepolitikken.",
      },
      {
        type: "note",
        text: "quickshop er ikke et officielt Minecraft-produkt og er ikke godkendt af eller knyttet til Mojang eller Microsoft. Sørg for, at det, du sælger, er i overensstemmelse med Minecraft EULA og Mojangs retningslinjer for kommerciel brug.",
      },
    ],
  },

  {
    section: "Hjælp",
    slug: "troubleshooting",
    title: "Fejlfinding",
    summary: "Almindelige problemer og hvad du kan gøre ved dem.",
    blocks: [
      { type: "heading", text: "En ordre står som »Venter«" },
      {
        type: "list",
        items: [
          "Kører serveren, og viser butikkens »Indstillinger« »Plugin forbundet«? Hvis ikke, så tjek shopId og apiKey, og skriv /quickshop test, på Velocity /quickshopv test.",
          "Åbn butikkens side »Servere«: den viser hver server, hvis plugin henter ordrer, hvornår hver af dem sidst meldte sig, og hvilke ordrer der venter på den. Selve ordresiden viser leveringshistorikken (sendt, leveret, prøvet igen eller markeret manuelt), den seneste fejl, en nyere pluginversion meldte, og, når det er muligt, »Prøv levering igen«.",
          "I et netværk: passer ordrens SERVER præcis til serverInternalIp på en backend, med samme store og små bogstaver og samme port? En backend får kun ordrer til sin egen adresse, så et misforhold lader ordren stå som »Venter« uden en eneste linje i loggen. Ændrer du en modes adresse, flyttes dens ventende ordrer, så sæt også serverInternalIp til den nye adresse.",
          "Har deliverToOfflinePlayers værdien false, og er køberen offline? Ordren leveres, når køberen kommer ind på serveren.",
          "Er ordren »Tilbageholdt«? En betaling i tvist venter på Stripe.",
          "Se i serverloggen. Pluginet skriver én gang i loggen, at det springer en ordre over med et ugyldigt brugernavn eller en ordre, der er for stor til API'et (kør dens kommandoer selv, og brug derefter »Markér som leveret«). Ordrer, der holdes tilbage til offline-købere, kommer kun i loggen med debug: true.",
          "Siger ordresiden »LEVER MANUELT«? Ordren omfatter flere servere og blev registreret, før ordrer begyndte at blive delt. Kør dens kommandoer på de rigtige servere, og brug derefter »Markér som leveret«.",
        ],
      },
      { type: "heading", text: "Beskeder, spillerne ser" },
      { type: "p", text: "Spillerne ser beskederne på butikkens sprog. Herunder er de i den danske version." },
      {
        type: "table",
        columns: ["Besked", "Hvorfor", "Hvad du kan gøre"],
        rows: [
          ["Denne butik er ikke åbnet endnu", "Butikken har endnu ikke noget tema.", "Installér et tema på den."],
          ["Denne butik kan ikke modtage betalinger endnu", "Stripe er ikke forbundet eller ikke klar.", "Gør Stripe færdig på siden »Tegnebog«."],
          ["Mindste ordreværdi er ...", "Totalen efter rabatkoder er lavere end Stripes minimum for valutaen.", "Tilføj varer. Gratis varer går via en 100 %-kode eller en kupon."],
          [
            "Denne ordre er lavere end den mindste betaling, butikken kan modtage",
            "Efter omregning til udbetalingsvalutaen er totalen lavere end den valutas minimum.",
            "Tilføj varer, eller sæt butikkens priser i udbetalingsvalutaen.",
          ],
          ["Denne butik er lukket", "En kupon fra en butik, hvis ejer har slettet sin konto eller er ved at slette den.", "Intet at gøre. Butikken giver ikke længere varer ud."],
          ["Ikke længere tilgængelig og fjernet fra din kurv", "Et produkt blev skjult eller slettet, efter siden blev indlæst.", "Intet. Resten kan stadig købes."],
          ["Skriv dit brugernavn i spillet: 3 til 16 bogstaver, tal eller understreger", "Brugernavnet er ikke et Java Edition-navn.", "Brug det præcise Minecraft-brugernavn."],
          ["Den kode er ikke gyldig / Den kode er brugt op", "Forkert kode, eller der er ingen brug tilbage.", "Tjek den på siden »Rabatkoder«."],
          ["Du har allerede en åben kasse med denne kode", "En brug holdes tilbage til en ufærdig betaling.", "Gør den færdig, eller vent cirka 30 minutter."],
          ["Den kuponkode er ikke gyldig / Denne kupon er allerede indløst", "Forkert kode, eller den er brugt før.", "Tjek den på siden »Vouchere«."],
          ["Kunne ikke åbne kassen", "Stripe afviste betalingen.", "Prøv igen, eller tjek din Stripe-konto."],
          ["Too many requests (altid på engelsk)", "For mange forsøg på et minut.", "Vent et minut."],
        ],
      },
      { type: "heading", text: "Beskeder, du ser" },
      {
        type: "table",
        columns: ["Besked", "Hvad du kan gøre"],
        rows: [
          [
            "»Couldn't connect. Check your shopId and apiKey.« (i spillet)",
            "Kopiér begge igen fra »Indstillinger«. En slettet nøgle eller en butiksnøgle brugt til en anden butik virker heller ikke. Hvis begge er rigtige, svarede quickshop med en fejl: prøv igen lidt senere.",
          ],
          ["»quickshop is rate limiting this shop right now. Try again in ...« (i spillet)", "Mere end 20 tests i minuttet for denne butik. Vent så længe, som der står."],
          ["»Intet plugin har forbundet endnu«", "Intet plugin har endnu forbundet til quickshop for denne butik. Tjek konfigurationen, genindlæs, og test derefter."],
          ["»... includes up to ... stores. ... raises the limit.«", "Planens grænse for antal butikker. Dine butikker bliver ved med at virke; slet en butik, du ikke længere har brug for, eller skift til en større plan under »Konto«."],
          ["»Dagens valutakurs kunne ikke indlæses, så intet blev ændret«", "Når du gemmer en ny valuta, skal der bruges en kurs. Prøv igen om et par minutter."],
          ["»... have an open Stripe dispute / are not delivered yet / are still open«", "Butikken kan ikke slettes endnu. Se [Butiksindstillinger](#shop-settings)."],
          ["»Dette tema følger med planerne Pro og Network«", "Premium-temaer kræver Pro eller Network på butiksejerens konto."],
          ["»Kun butiksejeren kan ændre temaet«", "Bed ejeren om at installere det."],
          ["»You can keep at most 10 credentials«", "Slet en ubrugt nøgle på siden »Konto«."],
        ],
      },
      { type: "p", text: "Indlæses intet? Statussiden viser, om quickshop, dets API og egne domæner kører: https://status.kotelek.dev" },
      { type: "p", text: "Virker det stadig ikke? Spørg på quickshops Discord: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
