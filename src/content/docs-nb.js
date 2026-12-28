// Norwegian (Bokmål) documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Norwegian versions show them.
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

export const CURRENCY_NAMES_NB = Object.freeze({
  PLN: "polsk zloty",
  EUR: "euro",
  USD: "amerikansk dollar",
  GBP: "britisk pund",
  CAD: "kanadisk dollar",
  AUD: "australsk dollar",
  CHF: "sveitsisk franc",
  SEK: "svensk krone",
  NOK: "norsk krone",
  DKK: "dansk krone",
  CZK: "tsjekkisk krone",
  BRL: "brasiliansk real",
  JPY: "japansk yen",
});

export const LANGUAGE_NAMES_NB = Object.freeze({
  en: "engelsk",
  pl: "polsk",
  de: "tysk",
  fr: "fransk",
  es: "spansk",
  it: "italiensk",
  pt: "portugisisk (Brasil)",
  nl: "nederlandsk",
  sv: "svensk",
  nb: "norsk (bokmål)",
  da: "dansk",
  fi: "finsk",
  cs: "tsjekkisk",
  sk: "slovakisk",
  hu: "ungarsk",
  ro: "rumensk",
  tr: "tyrkisk",
  uk: "ukrainsk",
  ja: "japansk",
});

export const VARIABLE_DESCRIPTIONS_NB = Object.freeze({
  player: "Kjøperens Minecraft-brukernavn",
  product: "Navnet på dette produktet",
  price: "Prisen for én enhet i butikken din, før kampanjekoder",
  currency: "Valutakoden til butikken din",
  shop: "Navnet på butikken din",
  order_id: "Bestillings-ID-en, nyttig i logger og når du hjelper en kjøper",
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
const currencyName = (currency) => CURRENCY_NAMES_NB[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_NB[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("nb-NO");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("nb-NO")} til ${max.toLocaleString("nb-NO")}`];
});

const CUSTOM_DOMAIN = {
  section: "Salg",
  slug: "custom-domain",
  title: "Eget domene",
  summary: "Åpne butikken på ditt eget domene, for eksempel shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Butikken din kan kjøre på et domene du eier, for eksempel shop.example.com, i stedet for på quickshop-lenken. Betaling, plugin og levering fungerer likt, kjøperne sendes tilbake til domenet ditt etter at de har betalt hos Stripe, og quickshop-lenken fungerer fortsatt.",
    },
    { type: "heading", text: "Oppsett" },
    {
      type: "steps",
      items: [
        "Åpne «Innstillinger» i butikken, finn «Eget domene», skriv inn domenet og klikk «Legg til domene». Dashbordet viser hvor du styrer DNS for domenet, for eksempel i Cloudflare.",
        DOMAIN_CONNECT
          ? "Hvis dashbordet tilbyr «Koble til med Cloudflare», klikk på den, logg inn på Cloudflare om nødvendig og godkjenn endringen. Cloudflare legger til begge postene med «DNS only» og sender deg tilbake til «Innstillinger», der DNS sjekker seg selv. Ellers, eller hvis du foretrekker det, klikk «Legg til oppføringer for hånd»."
          : "Logg inn der du styrer DNS for domenet (hos registraren, i Cloudflare, OVH og så videre).",
        `${DOMAIN_CONNECT ? "For å legge til postene manuelt, opprett" : "Opprett"} hver av dem nøyaktig slik tabellen i dashbordet viser: type, navn, verdi og, i Cloudflare, «Proxy status» satt til «DNS only».`,
        "Vent noen minutter og klikk «Sjekk DNS». Når begge testene består, får domenet statusen «Live».",
        "Åpne domenet. Det første besøket kan ta noen sekunder, fordi HTTPS-sertifikatet utstedes da.",
      ],
    },
    { type: "heading", text: "Postene" },
    {
      type: "table",
      columns: ["Domenet ditt", "Post", "Verdi", "Proxy"],
      rows: [
        ["Underdomene, f.eks. shop.example.com", "CNAME med navnet shop", PROXY_HOST, "DNS only"],
        ["Rotdomene, f.eks. example.com", "A-post med navnet @", "IP-adressen som dashbordet viser", "DNS only"],
        ["Alle", "TXT med navnet _quickshop.shop (eller _quickshop for et rotdomene)", "quickshop-verify= og koden dashbordet viser", "Ingen proxy"],
      ],
    },
    {
      type: "p",
      text: "TXT-posten bekrefter at du eier domenet og knytter det til denne butikken, slik at ingen andre kan koble det til. Ikke fjern den. Navnene oppgis relativt til domenet ditt, slik de fleste DNS-leverandører vil ha dem: shop, @ eller _quickshop.shop. Hvis leverandøren din krever hele navnet, for eksempel _quickshop.shop.example.com, bruker du det grå navnet som dashbordet viser under hver post.",
    },
    {
      type: "note",
      text: "I Cloudflare må CNAME- eller A-posten ha «DNS only» (grå sky), aldri «Proxied» (oransje sky). Den oransje skyen skjuler quickshop-adressen, så «Sjekk DNS» består ikke og domenet får ikke HTTPS-sertifikat. Dashbordet skriver «DNS only» ved hver post som har en proxy-bryter.",
    },
    {
      type: "note",
      text: `Et underdomene er det enkleste. Hos de fleste leverandører kan ikke et rotdomene ha en CNAME-post, så det bruker en A-post. ALIAS, ANAME eller CNAME flattening på rotdomenet, som peker til ${PROXY_HOST}, fungerer også. En butikk kan bruke domenet ditt (example.com) eller ett underdomene av det (shop.example.com), ikke et dypere som a.shop.example.com.`,
    },
    { type: "heading", text: "Hvor lang tid det tar" },
    {
      type: "p",
      text: "De fleste leverandører publiserer nye poster i løpet av noen minutter, noen bruker noen timer, og i sjeldne tilfeller tar det opptil 48 timer. «Sjekk DNS» sjekker postene på nytt hver gang, så hvis en test ikke består ennå, klikker du på den igjen litt senere. En endret post kan bli liggende i hurtigbufferen så lenge den gamle TTL-en varte, så en TTL på 300 sekunder hjelper mens du setter opp.",
    },
    { type: "heading", text: "Planer og team" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Eget domene fungerer på alle planer."
        : "Eget domene følger med planene Pro og Network. Hvis eieren av butikken går tilbake til Free, slutter domenet å åpne butikken, men det blir lagret og fungerer igjen så snart eieren har Pro eller Network.",
    },
    { type: "p", text: "Bare eieren av butikken kan legge til, koble til, sjekke eller fjerne et domene. Innlogging, dashbordet og juridiske dokumenter åpnes alltid på selve quickshop." },
    { type: "heading", text: "Fjerne et domene" },
    { type: "p", text: "Klikk «Fjern» i «Innstillinger». Butikken slutter med en gang å fungere på det domenet; fjern deretter postene hos DNS-leverandøren din." },
    { type: "heading", text: "Feilsøking" },
    {
      type: "table",
      columns: ["Det du ser", "Løsning"],
      rows: [
        ["«Not pointing to quickshop yet: No CNAME record / No A record»", "Posten mangler eller er ikke publisert ennå. Sjekk navnet og vent noen minutter."],
        ["«Via Cloudflare-proxy»", "Posten har «Proxied» (oransje sky). Rediger den i Cloudflare og sett «Proxy status» til «DNS only» (grå sky)."],
        ["«Peker et annet sted»", "CNAME- eller A-posten har en annen verdi. Endre den til verdien fra dashbordet."],
        ["«En annen oppføring er i veien»", "En ekstra A-post eller en AAAA-post (IPv6) peker et annet sted, så noen besøkende kommer ikke til butikken. Fjern posten som meldingen peker ut."],
        ["«TXT for eierskap er ikke funnet ennå»", "Opprett TXT-posten med navnet og verdien fra dashbordet, og vent noen minutter."],
        ["«TXT for eierskap har en annen verdi»", "Kopier verdien fra dashbordet på nytt, uten anførselstegn og mellomrom."],
        [
          "«Dette domenet er koblet til en annen quickshop-butikk»",
          "Noen la det til tidligere. Hvis domenet er ditt, legger du til TXT-posten som vises, sletter alle andre quickshop-verify= TXT-poster med samme navn, venter noen minutter og legger til domenet på nytt: det flyttes til butikken din.",
        ],
        ["«Rotdomener er ikke tilgjengelige ennå»", "Bruk et underdomene, for eksempel shop.example.com."],
        [
          "Sertifikat- eller personvernadvarsel i nettleseren",
          "Vent et minutt og last siden på nytt; sertifikatet utstedes ved det første besøket. Hvis advarselen blir stående, klikker du «Sjekk DNS»: domenet må ha statusen «Live».",
        ],
        ["En vanlig «Ikke funnet»-side på domenet", "Domenet har ikke statusen «Live»: det er ikke verifisert ennå, butikken er ikke åpnet ennå, eller eieren har verken Pro eller Network."],
      ],
    },
  ],
};

export const DOCS_NB = [
  {
    section: "Kom i gang",
    slug: "introduction",
    title: "Introduksjon",
    summary: "Hva quickshop er og hvordan salget fungerer.",
    blocks: [
      {
        type: "p",
        text: "Med quickshop selger du varer på spillserveren din - ranks, nøkler, kits og alt annet - og de leveres automatisk i det øyeblikket en spiller betaler. I dag støttes Minecraft Java Edition-servere på Spigot og Paper fra 1.8.8, Folia fra 1.20.1 og nettverk med BungeeCord, Waterfall og Velocity. Flere spill kommer senere. Detaljer i artikkelen [Støttede plattformer](#platforms).",
      },
      {
        type: "p",
        text: "Det hele består av tre deler. I dashbordet oppretter du butikker, produkter og betalinger. På butikksiden handler spillerne. quickshop-pluginen på serveren din henter betalte bestillinger og kjører kommandoene deres i konsollen.",
      },
      {
        type: "p",
        text: "Pengene blir hos deg. Betalinger opprettes på din egen Stripe-konto, quickshop holder aldri saldoen din, og Stripe utbetaler til bankkontoen din etter sin vanlige tidsplan. Start gratis og bytt til Pro eller Network når du trenger lavere gebyr eller flere butikker.",
      },
      {
        type: "note",
        text: "Du trenger en Discord-konto for å logge inn, en Stripe-konto som kan ta imot betalinger i landet ditt, og en Minecraft-server der du kan installere plugins. Dashbordet finnes også på norsk; knappenavn står her i anførselstegn.",
      },
      {
        type: "p",
        text: "Er du ny her? Les [Opprett en butikk](#create-a-shop), [Koble til Stripe](#connect-stripe) og [Sjekkliste før lansering](#go-live) i den rekkefølgen. [Feilsøking](#troubleshooting) samler de vanligste meldingene og forklarer hva du gjør med dem.",
      },
    ],
  },
  {
    section: "Kom i gang",
    slug: "create-a-shop",
    title: "Opprett en butikk",
    summary: "Du åpner den første butikken på et minutt.",
    blocks: [
      { type: "p", text: "Logg inn med Discord, åpne dashbordet og klikk «Ny butikk». Veiviseren spør om fem ting og viser en levende forhåndsvisning av butikken ved siden av:" },
      {
        type: "table",
        columns: ["Trinn", "Hva du velger"],
        rows: [
          ["«Name»", `Navnet som vises i butikkens topp, opptil ${MAX_SHOP_NAME} tegn.`],
          ["«Spill»", "Minecraft. Flere spill kommer senere."],
          ["«Valuta»", "Valutaen spillerne betaler i. Du setter produktprisene i den, og Stripe belaster i den. Se [Valutaer og språk](#currencies-languages)."],
          [
            "«Språk»",
            "Språket i butikken, handlekurven, meldingene og Stripe-betalingen. Til å begynne med er det nettleserens språk, og når du velger en valuta som PLN eller JPY, foreslås et passende språk helt til du velger selv.",
          ],
          ["«Oppsummering»", "Se over alt og klikk «Opprett butikk». «Rediger» tar deg tilbake til et hvilket som helst trinn."],
        ],
      },
      { type: "p", text: "Navn, valuta og språk kan du endre senere i «Innstillinger» for butikken." },
      { type: "heading", text: "Etter opprettelsen" },
      {
        type: "p",
        text: "Du kommer til butikksiden. Der ser du total inntekt, et salgsdiagram, inntekt for de siste 24 timene, 7 og 30 dagene, og «Administrer»-rutenettet: «Produkter», «Servermoduser», «Rabattkoder», «Kuponger», «Bestillinger», «Team», «MOTD» og «Innstillinger». «Rediger» åpner innstillingene, og «Vis» åpner butikksiden i en ny fane.",
      },
      {
        type: "note",
        text: "En ny butikk er ikke åpen ennå. Siden svarer «not found», og betalingen avvises helt til du installerer et tema. Banneret «Velg et tema» leder deg dit. Se [Sjekkliste før lansering](#go-live).",
      },
      { type: "heading", text: "Hvor mange butikker" },
      {
        type: "p",
        text: `Free dekker ${SHOP_LIMIT} egen butikk, Pro opptil ${PRO_LIMITS.shops}, og Network har ingen grense i planen, innenfor rimelig bruk. Butikker som andre har delt med deg, teller ikke med. Vanligvis oppretter man én butikk per server eller nettverk. Butikker du allerede har, fortsetter å fungere etter et bytte til en mindre plan; du kan bare ikke opprette en ny.`,
      },
      {
        type: "p",
        text: "Hvis quickshop ber deg godta gjeldende dokumenter, leser du dokumentene som nevnes, huker av i boksen og fortsetter. Å bla gjennom, eksportere data og slette kontoen krever aldri det.",
      },
    ],
  },
  {
    section: "Kom i gang",
    slug: "connect-stripe",
    title: "Koble til Stripe",
    summary: "Sett opp betalinger før du begynner å selge.",
    blocks: [
      {
        type: "p",
        text: "Åpne «Lommebok» i dashbordmenyen og klikk «Koble til Stripe». På sine egne sider ber Stripe om opplysninger om virksomheten og bankkontoen din, og sender deg så tilbake. Uten dette kan du ikke selge noe, for betalingene går rett til kontoen din.",
      },
      {
        type: "table",
        columns: ["Status", "Hva det betyr"],
        rows: [
          ["«Ikke tilkoblet»", "Du har ikke en Stripe-konto ennå. Klikk «Koble til Stripe»."],
          ["«Oppsettet er ikke ferdig»", "Stripe trenger fortsatt opplysninger. Klikk «Fullfør Stripe-oppsettet»; siden viser hvor mange punkter Stripe venter på."],
          [
            "«Til gjennomgang»",
            "Opplysningene er sendt inn, og Stripe sjekker dem. Det tar vanligvis opptil én dag, og du trenger ikke gjøre noe. En konto i testmodus kan bli stående her helt til du bytter den til produksjonsmodus.",
          ],
          ["«Tilkoblet»", "Du kan selge. Siden viser landet ditt og utbetalingsvalutaen."],
        ],
      },
      {
        type: "p",
        text: "Listen under statusen følger «Virksomhetsopplysninger sendt», «Kortbetalinger slått på» og «Utbetalinger til banken din slått på». «Stripe-dashbord» åpner Stripe-kontoen din, der du ser betalinger, refusjoner, tvister og utbetalinger. Etter tilkoblingen slår bryteren «FAKTURAER TIL KJØPERE» nedenfor på Stripe-fakturaer for salget ditt (se [Fakturaer og kvitteringer](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop ser aldri kortopplysninger eller Stripe API-nøklene dine. Én Stripe-konto dekker alle butikkene dine. Butikker du bare hjelper til med som teammedlem, tar imot betalinger på eierens Stripe-konto, ikke din.",
      },
    ],
  },
  {
    section: "Kom i gang",
    slug: "go-live",
    title: "Sjekkliste før lansering",
    summary: "Alt butikken trenger før spillerne begynner å kjøpe.",
    blocks: [
      {
        type: "steps",
        items: [
          "Siden «Lommebok» viser Stripe som «Tilkoblet».",
          "Butikken har et tema. Åpne «Temaer», velg et tema og installer det i butikken - det er dette som åpner butikken.",
          "Det finnes minst ett produkt med kommandoer og «Vis i butikken» slått på.",
          "Pluginen er installert, butikk-ID-en og API-nøkkelen står i konfigurasjonen, og /quickshop test svarer «Connected to the API successfully.»",
          "«Innstillinger» for butikken viser «Plugin tilkoblet» under «KOBLE TIL SERVEREN DIN».",
          "Gjør en prøvelevering: generer én kupong, løs den inn på butikksiden med brukernavnet ditt og se kommandoene kjøre. Det koster ingenting, og i «Bestillinger» dukker den opp som en gratis bestilling.",
        ],
      },
      {
        type: "p",
        text: "Del deretter lenken fra «Vis»-knappen på butikksiden: https://quickshop.kotelek.dev/shop/<butikkens ID>. Lenkeforhåndsvisninger på Discord og andre steder viser logoen og navnet på butikken din.",
      },
    ],
  },

  {
    section: "Butikken din",
    slug: "shop-settings",
    title: "Butikkinnstillinger",
    summary: "Hvert alternativ på siden «Innstillinger».",
    blocks: [
      {
        type: "p",
        text: "Åpne butikken og klikk «Innstillinger» (eller «Rediger»). Endringene samles i en linje nederst på skjermen: «Lagre endringer» (eller Ctrl+S / Cmd+S) lagrer dem, «Forkast» forkaster dem, og hvis du forlater siden med ulagrede endringer, får du et spørsmål.",
      },
      {
        type: "table",
        columns: ["Alternativ", "Hva det gjør", "Grenser"],
        rows: [
          ["«Butikknavn»", "Vises i butikkens topp og i lenkeforhåndsvisninger.", `Opptil ${MAX_SHOP_NAME} tegn.`],
          ["«Logo»", "Vises i butikkens topp og i lenkeforhåndsvisninger.", "PNG, JPG, WEBP eller GIF, opptil 2 MB."],
          ["«Valuta»", "Valutaen spillerne betaler i. Når du lagrer en ny, regnes prisene på alle produkter om, se detaljer nedenfor.", `En av ${CURRENCIES.length} støttede valutaer.`],
          [
            "«Butikkspråk»",
            "På dette språket ser spillerne butikken, handlekurven og Stripe-betalingen. Produktnavn og beskrivelser blir som du skriver dem.",
            `Ett av ${LOCALES.length} støttede språk.`,
          ],
          [
            "«Nettverksadresse»",
            "Den offentlige adressen spillerne kobler til, for eksempel play.example.net. Butikken viser da antall spillere online og knappen «Kopier IP». La feltet stå tomt for å skjule begge deler.",
            `Opptil ${MAX_NETWORK_ADDRESS} tegn.`,
          ],
        ],
      },
      { type: "heading", text: "Bytte valuta" },
      {
        type: "p",
        text: "Å lagre en ny valuta må bekreftes, og så regnes prisene på alle produkter og de opprinnelige (overstrøkne) prisene om etter dagens kurs, avrundet til øre (til hele yen for JPY). Spillerne ser de nye prisene med en gang. Gamle bestillinger beholder valutaen sin. Prosentvise kampanjekoder trenger ingen endring. Priser på valg, faste kampanjepriser, koder med fast beløp, minstebeløp for handlekurven og månedsmålet regnes også om.",
      },
      {
        type: "note",
        text: "Hvis dagens kurs ikke kan hentes, lagres ingenting, og dashbordet viser «Today's exchange rate could not be loaded, so nothing was changed.» Prøv igjen om noen minutter.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "Panelet «TEMA» viser det installerte temaet. Hvis temaet har mer enn én fargepalett, kan eieren bytte palett her, og butikken bruker de nye fargene med en gang. «Bytt tema» åpner temabutikken, og «Tilpass utseendet» åpner Look-siden for butikken. Se [Temaer](#themes) og [Look](#look).",
      },
      { type: "heading", text: "Koble til serveren" },
      {
        type: "p",
        text: "Denne delen leder deg gjennom oppsettet av pluginen: «Opprett en nøkkel for denne butikken», «Kopier ID», lime inn begge verdiene i plugin-konfigurasjonen og kommandoen /quickshop test. Statusen under endres når pluginen kobler seg til quickshop. Se [Installere pluginen](#install-plugin).",
      },
      { type: "heading", text: "Slette butikken" },
      {
        type: "p",
        text: "Bare eieren ser «FARESONE». «Slett butikk» sletter butikken permanent, sammen med produkter, servermoduser, kampanjekoder, kuponger, bestillinger og opplastede bilder. Hvis du vil beholde bestillingshistorikken, bruker du først «Be om dataene dine» på siden «Konto». Slettingen avvises når:",
      },
      {
        type: "list",
        items: [
          "en bestilling har en åpen tvist i Stripe - vent til Stripe lukker den;",
          "en bestilling fra de siste 120 dagene, betalt eller gratis, verken er levert eller refundert - lever den først, marker den som levert eller refunder pengene;",
          "en Stripe-betaling i denne butikken fortsatt er åpen eller venter på en utsatt betaling, for eksempel en bankoverføring - vent til den er betalt eller utløper (betalinger utløper etter omtrent 30 minutter).",
        ],
      },
    ],
  },
  {
    section: "Butikken din",
    slug: "currencies-languages",
    title: "Valutaer og språk",
    summary: "Hva spillerne betaler i, og på hvilket språk de leser.",
    blocks: [
      { type: "heading", text: "Valutaer" },
      {
        type: "p",
        text: `En butikk har én valuta: ${CURRENCY_LIST}. Spillerne betaler alltid i den - butikken har ingen valutabryter. Hvis den er en annen enn utbetalingsvalutaen din, veksler Stripe den.`,
      },
      {
        type: "p",
        text: "Hver betalte bestilling må etter kampanjekoder være minst Stripes minimum for valutaen. Handlekurven viser minimum så lenge summen er lavere, og betalingen svarer «Minste ordreverdi er ...» med beløpet. En gratis bestilling (kode på 100 % eller kupong) har ikke noe minimum. Prisen på ett produkt må ligge innenfor grensene i tabellen.",
      },
      {
        type: "table",
        columns: ["Valuta", "Minste betalte bestilling", "Pris for ett produkt"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY har ingen brøkdeler: prisene er i hele yen.",
          "Hvis du får Stripe-utbetalinger i en annen valuta, veksler Stripe summen, og den må også oppfylle minimum for den valutaen (for eksempel 2.00 PLN eller 15.00 CZK). En for liten sum får meldingen «Denne bestillingen er lavere enn den minste betalingen butikken kan ta imot. Legg til flere varer.» Priser i utbetalingsvalutaen lar deg unngå dette.",
        ],
      },
      { type: "heading", text: "Språk" },
      { type: "p", text: `Butikken snakker språket som er satt i «Innstillinger»: ${LANGUAGE_LIST}. Spillerne kan ikke endre det.` },
      {
        type: "p",
        text: "Dette oversettes: knapper, handlekurv, meldinger og feil, samt Stripe-betalingssiden (for ukrainsk velger Stripe selv språket). Dette oversettes ikke: alt du skriver selv (butikknavn, produkter, servermoduser, MOTD), bekreftelses-e-poster og lenkeforhåndsvisninger. De juridiske dokumentene finnes på engelsk og polsk; de andre språkene lenker til den engelske versjonen.",
      },
    ],
  },
  {
    section: "Butikken din",
    slug: "team",
    title: "Inviter folk til butikken",
    summary: "La teamet ditt styre butikken uten å dele innloggingen.",
    blocks: [
      {
        type: "p",
        text: `Åpne butikken og klikk «Team» (i butikkmenyen eller i «Administrer»-rutenettet) for å invitere noen som kan hjelpe til. Du inviterer via e-postadresse eller Discord-brukernavn - det med @ som man logger inn med, ikke visningsnavnet. Teamplassene følger planen til butikkeieren: ingen på Free, opptil ${PRO_LIMITS.teamMembers} personer per butikk på Pro og ${NETWORK_LIMITS.teamMembers} på Network, ventende invitasjoner medregnet. De som allerede er i teamet, blir værende etter et bytte til en mindre plan.`,
      },
      {
        type: "steps",
        items: [
          "Åpne butikken, deretter «Team».",
          "Skriv inn e-postadressen eller Discord-brukernavnet og klikk «Inviter».",
          "Den inviterte får en e-post med en lenke. Hvis det ikke finnes noen adresse å sende e-post til, havner lenken i utklippstavlen din, og du sender den selv. «Ventende invitasjoner» viser hver lenke med en kopieringsknapp.",
          "Personen logger inn med Discord og godtar invitasjonen. Butikken dukker da opp i eget dashbord, merket «Delt med deg».",
        ],
      },
      {
        type: "p",
        text: "Invitasjonen fungerer bare for personen den peker på: en e-postinvitasjon for Discord-kontoen med den e-postadressen, en invitasjon via brukernavn for kontoen med det Discord-brukernavnet. Den er gyldig i 7 dager, til den brukes eller trekkes tilbake. Du kan sende opptil 20 invitasjoner i timen.",
      },
      {
        type: "p",
        text: "På Pro styrer alle i teamet hele butikken: produkter, servermoduser, kampanjekoder, kuponger, MOTD, bestillinger og refusjoner. På Network gir du hver person en rolle som avgjør hva de kan gjøre, for eksempel supportpersonale som håndterer bestillinger og leveringer, men ikke produkter. En API-nøkkel som et teammedlem har opprettet, fungerer også for denne butikken, så medlemmet kan kjøre pluginen på sin egen server.",
      },
      {
        type: "note",
        text: "Bare du, som eier, kan slette butikken, endre temaet, paletten eller Look, markere bestillinger som levert manuelt og invitere og fjerne folk - planen din, de andre butikkene dine og Stripe-utbetalingene dine forblir dine. Når du fjerner noen på siden «Team», tar tilgangen deres slutt med en gang, inkludert API-nøklene de har til denne butikken. Et teammedlem kan også forlate butikken selv.",
      },
      { type: "heading", text: "Når en invitasjon avvises" },
      {
        type: "table",
        columns: ["Melding", "Hva du gjør"],
        rows: [
          ["«This invitation was sent to ...»", "Personen er logget inn på en annen Discord-konto. Be personen logge inn på den som ble invitert."],
          ["«Sign out and sign in with Discord again ...»", "quickshop kunne ikke lese det gjeldende Discord-brukernavnet. Å logge inn på nytt oppdaterer det."],
          ["«Mer enn én konto samsvarer med dette Discord-brukernavnet»", "Inviter personen via e-postadresse."],
          ["«Denne invitasjonen er ikke lenger gyldig»", "Invitasjonen er utløpt, brukt eller trukket tilbake. Send en ny."],
        ],
      },
    ],
  },
  {
    section: "Butikken din",
    slug: "motd",
    title: "Dagens melding (MOTD)",
    summary: "Nyheter og lenker øverst i butikken.",
    blocks: [
      {
        type: "p",
        text: "Åpne butikken og klikk «MOTD». Slå på «Vis i butikken min», fyll ut feltene du trenger og lagre (Ctrl+S / Cmd+S). Forhåndsvisningen viser meldingen på datamaskin og mobil. Ingenting vises når bryteren er av eller alle feltene er tomme.",
      },
      {
        type: "table",
        columns: ["Felt", "Hva det er", "Grense"],
        rows: [
          ["«Fremheving»", "En kort linje i banneret med en tone: «Info», «Suksess», «Advarsel» eller «Fare».", `${MOTD_LIMITS.highlight} tegn`],
          ["«Tittel»", "En overskrift på én linje.", `${MOTD_LIMITS.title} tegn`],
          [
            "«MELDING»",
            "Hovedteksten. Støtter **fet**, *kursiv*, [etikett](https://example.com) og linjeskift; alt annet vises som vanlig tekst.",
            `${MOTD_LIMITS.body} tegn`,
          ],
          ["«MERKNAD»", "Et mindre notat, for eksempel tidspunkter for vedlikehold. Støtter fet, kursiv og lenker.", `${MOTD_LIMITS.notice} tegn`],
          ["«Lenker»", "Knapper, for eksempel Discord eller Vilkår.", `Opptil ${MOTD_LIMITS.links}, etiketter opptil ${MOTD_LIMITS.linkLabel} tegn`],
        ],
      },
      { type: "note", text: "Bare https://-lenker godtas, uten brukernavn og passord i adressen. Hvor MOTD vises på siden, avhenger av temaet." },
    ],
  },

  {
    section: "Salg",
    slug: "add-products",
    title: "Legg til produkter",
    summary: "Lag varene spillerne kan kjøpe.",
    blocks: [
      { type: "p", text: `Åpne «Produkter» i butikken og klikk «Legg til et produkt». Et produkt trenger et navn, en pris og vanligvis kommandoer som leverer det. Free viser opptil ${FREE_LIMITS.activeProductsPerShop} produkter i en butikk og Pro opptil ${PRO_LIMITS.activeProductsPerShop}; Network har ingen grense i planen. Skjulte produkter teller ikke med.` },
      {
        type: "table",
        columns: ["Felt", "Hva det gjør", "Grenser"],
        rows: [
          ["«Name»", "Dette ser spilleren, f.eks. «VIP-rank».", `Påkrevd, opptil ${PRODUCT_LIMITS.name} tegn.`],
          ["«Beskrivelse»", "Vises under navnet i butikken. Linjeskift beholdes.", `Valgfritt, opptil ${PRODUCT_LIMITS.description} tegn.`],
          ["«Produktbilde»", "Vises ved siden av produktet på butikksiden.", "Valgfritt. PNG, JPG, WEBP eller GIF, opptil 2 MB."],
          [
            "«Servermodus»",
            "Vises når butikken har servermoduser. Bestillinger går til serveren for den modusen. Standard er «Ingen bestemt modus, vises under Alle».",
            "Se [Server- og nettverksmoduser](#server-modes).",
          ],
          ["«Kommandoer»", "Konsollkommandoene som leverer kjøpet. Se [Kommandoer og variabler](#commands).", `Opptil ${PRODUCT_LIMITS.commands} kommandoer, til sammen ${PRODUCT_LIMITS.action} tegn.`],
          [
            "«Pris»",
            "Prisen for én enhet i butikkens valuta. Skill øre med punktum, f.eks. 9.99; JPY tar imot hele yen. Skjemaet advarer når én enhet koster mindre enn den minste betalte bestillingen.",
            "Fra den minste enheten til omtrent 100 000 amerikanske dollar i valutaen din, se [Valutaer og språk](#currencies-languages).",
          ],
          ["«Ordinærpris»", "Vises ved siden av prisen som overstreket, ved et tilbud.", "Valgfritt, må være høyere enn prisen."],
          [
            "«Grense per bestilling»",
            "Flest enheter av dette produktet i én bestilling. Skriv 1 for ranks spilleren bare trenger én gang.",
            `Valgfritt, fra 1 til ${PRODUCT_LIMITS.maxPerOrder}. Et tomt felt tillater 64.`,
          ],
          ["«Vis i butikken»", "Når den er av, skjules produktet: spillerne kan ikke se eller kjøpe det, men kupongene for det fungerer fortsatt.", "Slått på som standard."],
        ],
      },
      { type: "p", text: "Et produkt uten kommandoer kan selges, men leveringen gjør ingenting på serveren - bruk det bare for ting du leverer selv." },
      { type: "heading", text: "Administrere produkter" },
      {
        type: "list",
        items: [
          "Siden «Produkter» viser hvert produkt med pris, tilbudspris, første kommando og merkene «Skjult» og «Max» (grense per bestilling). Søket finner produkter etter navn eller kommando.",
          "«Rediger» åpner skjemaet. «Dupliser» øverst i skjemaet åpner en kopi med utfylte felt og tilføyelsen « (kopi)» i navnet; kopien opprettes først når du lagrer.",
          "En prisendring havner i butikken med en gang. En spiller som allerede har varen i handlekurven, betaler den nye prisen på Stripe-siden.",
          "Å skjule eller slette et produkt tar det av salg med en gang. En spiller som har det i handlekurven, ser «Ikke lenger tilgjengelig og fjernet fra handlekurven din» og kan betale for resten.",
          "Å slette et produkt sletter også kupongene for det. Bestillinger som allerede er lagt inn, blir stående, og de som ikke er levert, leveres fortsatt med kommandoene de ble kjøpt med.",
        ],
      },
    ],
  },
  {
    section: "Salg",
    slug: "import",
    title: "Importer fra Tebex eller CraftingStore",
    summary: "Flytt kategorier og pakker på noen minutter.",
    blocks: [
      {
        type: "p",
        text: "Flytter du fra Tebex eller CraftingStore? Åpne «Produkter» i butikken og klikk «Importer». quickshop leser katalogen din med nøkkelen din, viser hva den fant, og kopierer de valgte pakkene til butikken som skjulte produkter.",
      },
      {
        type: "steps",
        items: [
          "Velg Tebex eller CraftingStore og lim inn nøkkelen. I Tebex er det «Public token» i skaperpanelet, under «Developers», «API keys». I CraftingStore er det tokenet for en av serverne dine, under «Servers» i panelet deres.",
          "Klikk «Last pakker». Listen viser navn, pris, beskrivelse og bilde for hver pakke, gruppert etter kategori, sammen med det quickshop ikke kan kopiere.",
          "Huk av pakkene du vil ha, og klikk «Importer». Pakker med samme navn som et produkt som allerede finnes i butikken, er fravalgt fra start.",
          "Neste side viser hva hvert produkt fortsatt trenger. Åpne hvert av dem, legg til kommandoer, sjekk prisen og slå på «Vis i butikken».",
        ],
      },
      { type: "heading", text: "Hva som kopieres" },
      {
        type: "table",
        columns: ["I den gamle butikken", "I quickshop"],
        rows: [
          ["Pakkenavn", `Produktnavn, opptil ${PRODUCT_LIMITS.name} tegn.`],
          ["Pris", "Samme tall. Det regnes ikke om hvis den gamle butikken brukte en annen valuta, så sjekk det."],
          ["Beskrivelse", `Ren tekst uten formatering (linjeskift og punktlister beholdes), opptil ${PRODUCT_LIMITS.description} tegn.`],
          ["Bilde", "Kopieres til quickshop når Tebex eller CraftingStore hoster det selv og det er PNG, JPG, WEBP eller GIF på opptil 2 MB."],
          [
            "Kategori",
            "En servermodus med samme navn (opptil 40 tegn) og uten intern adresse, så hvilken som helst server kan levere den. En underkategori blir modusen «Kategori / Underkategori», og en eksisterende modus med samme navn gjenbrukes. En butikk kan ha opptil 30 moduser; produkter utover grensen havner uten modus. Slå av dette alternativet for å importere uten moduser.",
          ],
          ["Avslått antall (Tebex)", "En grense per bestilling på 1."],
        ],
      },
      { type: "heading", text: "Hva du fyller ut manuelt" },
      {
        type: "list",
        items: [
          "Kommandoer. Verken Tebex eller CraftingStore gir pakkenes kommandoer videre til andre programmer, så hvert produkt kommer uten dem. Se [Kommandoer og variabler](#commands); kjøperens brukernavn er {player}.",
          "Abonnementer. quickshop selger engangskjøp, så Tebex-pakker som bare kan kjøpes som abonnement, importeres ikke; pakker som selges begge veier, kommer som engangskjøp.",
          "Gratis pakker, pakker uten pris og priser utenfor området til butikken din importeres ikke. Del ut gratis ting med en kupong eller en kampanjekode på 100 %.",
          "Alternativer, variabler, grenser per spiller, kampanjer og rabatter kopieres ikke.",
          "Bilder som hostes andre steder, kopieres ikke. Last dem opp i produktskjemaet.",
          "Pakker fra dynamiske Tebex-kategorier som Tebex ikke viser til andre programmer.",
        ],
      },
      {
        type: "note",
        text: `Nøkkelen brukes bare til denne importen. quickshop lagrer den ikke og logger den ikke, og endrer ingenting i den gamle butikken din. Importerte produkter er skjult helt til du slår på «Vis i butikken», så spillerne ser aldri et produkt uten kommandoer. Opptil ${MAX_IMPORT_PACKAGES} pakker per import.`,
      },
    ],
  },
  {
    section: "Salg",
    slug: "commands",
    title: "Kommandoer og variabler",
    summary: "Hva som kjøres på serveren når en bestilling leveres.",
    blocks: [
      {
        type: "p",
        text: `Et produkt har opptil ${PRODUCT_LIMITS.commands} konsollkommandoer. De kjøres fra topp til bunn i serverkonsollen, én gang for hver kjøpte enhet: en handlekurv med 3 kistenøkler kjører nøkkelkommandoen 3 ganger. Utelat skråstreken i begynnelsen - editoren markerer den og foreslår å fjerne den.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variabler" },
      { type: "p", text: "Skriv { i en kommando eller åpne «Variabler» for å sette inn en variabel. Under hver kommando viser editoren hvordan den kjøres med eksempelverdier." },
      {
        type: "table",
        columns: ["Variabel", "Erstattes med", "Eksempel"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_NB[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} fylles ut av pluginen på serveren din; {{player}} og %player% fungerer også. De andre fylles ut av quickshop når bestillingen legges inn, så de fungerer med alle plugin-versjoner. {price} har to desimaler (ingen for JPY). Alt annet i klammeparenteser sendes nøyaktig slik du skriver det, og editoren advarer om det.",
      },
      { type: "heading", text: "Maler" },
      {
        type: "p",
        text: "Maler («Forhåndsinnstillinger») setter inn en ferdig kommando med delen du vanligvis endrer markert, så du bare kan begynne å skrive. De krever pluginen som står ved siden av dem på serveren din. Navnene er de samme som i dashbordet.",
      },
      {
        type: "table",
        columns: ["Mal", "Plugin", "Kommando"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Snarveier i editoren" },
      {
        type: "list",
        items: [
          "Enter legger til en ny kommando under og deler linjen der markøren står. Backspace i en tom kommando fjerner den.",
          "Alt+pil opp og Alt+pil ned flytter en kommando; pilknappene gjør det samme.",
          "Å lime inn flere linjer lager én kommando per linje.",
          "Ctrl+Enter eller Cmd+Enter lagrer produktet.",
          "Tabulatorer og andre kontrolltegn avvises.",
        ],
      },
      { type: "note", text: "Kommandoene kopieres inn i hver bestilling når den legges inn. En senere redigering av produktet endrer ikke bestillinger som allerede venter på levering." },
    ],
  },
  {
    section: "Salg",
    slug: "promo-codes",
    title: "Kampanjekoder",
    summary: "Gi rabatt med koder.",
    blocks: [
      { type: "p", text: "Åpne «Rabattkoder» i butikken. Fyll ut «Kode», «Rabatt %» og, hvis du vil, «Maks. bruk», og opprett koden. Den fungerer i butikken med en gang." },
      {
        type: "table",
        columns: ["Felt", "Regler"],
        rows: [
          ["«Kode»", `Opptil ${MAX_CODE_LENGTH} tegn, uten mellomrom, unik i butikken. Lagres med store bokstaver; spillerne kan skrive den med hvilken som helst skrivemåte.`],
          ["«Rabatt %»", "Et helt tall fra 1 til 100."],
          ["«Maks. bruk»", `Tomt betyr ingen grense, ellers fra 1 til ${MAX_USES}. En bruk telles når en betaling med koden starter, og går tilbake hvis betalingen utløper ubetalt.`],
        ],
      },
      {
        type: "p",
        text: "Hver kode har statusen «Aktiv» eller «Brukt opp» og en bruksindikator. «Rediger» endrer rabatten og bruksgrensen; å slette en kode slår den av med en gang. En kode kan ha en sluttdato; har den ingen, sletter du den når kampanjen er over.",
      },
      { type: "heading", text: "I kassen" },
      {
        type: "list",
        items: [
          "Spillerne skriver inn koden i feltet «Kampanjekode (valgfritt)» i handlekurven. Rabatten vises på Stripe-betalingssiden.",
          "Prosenten trekkes fra hvert produkt i handlekurven, avrundet per enhet. Med Pro og Network kan en kode også trekke fra et fast beløp eller bare gjelde enkelte produkter eller kategorier.",
          "En kode på 100 % gjør bestillingen gratis: den hopper over Stripe, har ikke noe minimum og går rett til levering.",
          "I alle andre tilfeller må summen etter rabatt fortsatt nå den minste betalte bestillingen for valutaen din.",
        ],
      },
      { type: "heading", text: "Koder med bruksgrense" },
      {
        type: "p",
        text: "Når en spiller starter en betaling med koden, holdes én bruk av for spilleren i omtrent 30 minutter, så koden aldri brukes oftere enn grensen tillater. En forlatt betaling gir bruken tilbake når Stripe lar den utløpe. Med en kode med grense kan én kjøper, gjenkjent på nettverksadressen, starte én betaling med koden per halvtime (to for koder med minst 20 bruk), betalt eller ikke; neste forsøk får se «Du har allerede en åpen kasse med denne koden. Fullfør den eller prøv igjen senere.» Betalinger med en kode med grense tilbyr bare metoder som bekreftes med en gang, ikke overføringer eller kuponger som tar flere dager å gjøre opp.",
      },
      { type: "note", text: "Derfor kan en kode med 1 bruk se oppbrukt ut i opptil en halv time hvis noen sitter på Stripe-siden uten å betale." },
    ],
  },
  {
    section: "Salg",
    slug: "vouchers",
    title: "Kuponger",
    summary: "Engangskoder som gir et produkt gratis.",
    blocks: [
      { type: "p", text: "En kupong er en engangskode som gir én enhet av et produkt gratis. Den er nyttig i konkurranser, på arrangementer og når du hjelper spillere." },
      {
        type: "steps",
        items: [
          "Åpne «Kuponger» i butikken. Butikken må ha minst ett produkt.",
          "Velg «Produkt» og «Hvor mange», opptil 50 om gangen, og klikk «Lag».",
          "Kopier koden eller alle de nye kodene på en gang og del dem ut. Kodene ser slik ut: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Spillerne løser dem inn på butikksiden din: «Løs inn en kupong», deretter koden og brukernavnet i spillet. Betaling trengs ikke. quickshop lagrer en gratis bestilling, og pluginen leverer den som alle andre og kjører kommandoene til produktet én gang.",
      },
      {
        type: "list",
        items: [
          "Hver kode fungerer én gang. Listen viser «Klar» eller «Innløst» og hvem som løste den inn; filtrer etter «Alle», «Ikke innløst» eller «Innløst».",
          "Kuponger fungerer også for skjulte produkter, så premier kan holdes utenfor butikken.",
          "Å slette en kupong slår den av med en gang. Å slette et produkt sletter kupongene for det.",
          "Butikken må være åpen (den trenger et tema) for at kuponger skal kunne løses inn.",
        ],
      },
    ],
  },
  {
    section: "Salg",
    slug: "storefront",
    title: "Butikksiden din",
    summary: "Hva spillerne ser og gjør i butikken.",
    blocks: [
      {
        type: "p",
        text: `Butikken din kjører på adressen /shop/<butikkens ID>${DOMAINS ? " og kan også kjøre på ditt eget domene (se [Eget domene](#custom-domain))" : ""}. Oppsettet avhenger av temaet. Seksjonene er slagordet, serveradressen med antall spillere, MOTD, produkter (med navigasjon etter servermoduser hvis du bruker dem) og toppkjøperne.`,
      },
      { type: "heading", text: "Kjøpe" },
      {
        type: "steps",
        items: [
          "Spilleren legger produkter i handlekurven. +-knappen stopper ved grensen per bestilling for produktet.",
          "I handlekurven skriver spilleren inn brukernavnet i spillet og eventuelt en kampanjekode, og klikker så «Til kassen».",
          "Spilleren betaler på Stripe-betalingssiden, på språket og i valutaen til butikken din, med [betalingsmetodene](#payment-methods) Stripe foreslår.",
          "Tilbake i butikken ser spilleren «Kassen er fullført. Varene dine leveres i spillet når betalingen er bekreftet.» Bestillingen lagres når Stripe bekrefter betalingen, selv om spilleren lukker fanen, og quickshop sender kjøperen en bekreftelses-e-post med en lenke til Stripe-kvitteringen (og til fakturaen når «FAKTURAER TIL KJØPERE» er på).",
          "Pluginen leverer kjøpet på serveren din, vanligvis i løpet av noen sekunder. Se [Hvordan levering fungerer](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Brukernavnet må ha 3 til 16 bokstaver, tall eller understreker - som Java Edition-navn. Butikken sjekker dette før betaling eller innløsning av kupong, på butikkens språk; Bedrock-navn med mellomrom eller punktum i begynnelsen avvises.",
          "Så lenge handlekurvens sum er lavere enn den minste betalte bestillingen for valutaen din, sier kassevinduet fra om det.",
          "Én bestilling kan inneholde opptil 20 ulike produkter og opptil 64 enheter av hvert.",
          "Handlekurven lagres i nettleseren til spilleren, så den er der fortsatt når siden lastes på nytt.",
          "Når du bruker servermoduser, kan én handlekurv inneholde produkter fra moduser med ulike serveradresser. Bestillingen deles da i én del per server, og pluginen på hver server leverer bare sin egen del, så sett serverInternalIp på hver backend.",
          "Betalinger som bekreftes etter flere dager, for eksempel direkte debitering, leveres når Stripe bekrefter dem.",
        ],
      },
      { type: "heading", text: "Toppkjøpere" },
      {
        type: "p",
        text: "Seksjonen «Toppkjøpere» viser de fem spillerne som har brukt mest i butikken, med skinnene sine og summene i butikkens valuta. Refunderte bestillinger og bestillinger betalt i en valuta butikken ikke lenger bruker, teller ikke med. Om seksjonen vises, avhenger av temaet.",
      },
      { type: "heading", text: "Liten skrift" },
      {
        type: "p",
        text: "Bunnteksten i hver butikk inneholder setningen «quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.» (på engelsk, i ordlyden Mojang krever) og lenker til vilkårene, personvernerklæringen og cookie-erklæringen. Ved siden av betalingsknappen får spilleren vite at kjøperen kjøper fra deg, eieren av butikken, og at quickshop drifter betalingen.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Salg",
    slug: "themes",
    title: "Temaer",
    summary: "Endre utseendet på butikken din.",
    blocks: [
      {
        type: "p",
        text: "Åpne «Temaer» i dashbordmenyen for å bla gjennom temabutikken. Søk etter navn, utvikler, beskrivelse eller tagg, filtrer etter «Alle», «Gratis», «Premium», «I bruk» eller en tagg, og sorter etter «Anbefalt», «Navn A til Å» eller «Nyeste versjon».",
      },
      {
        type: "p",
        text: "Åpne et tema for å se skjermbilder, en levende forhåndsvisning og en sammenligning side ved side («Sammenlign side om side»). Under «INSTALLER I EN BUTIKK» velger du butikk og, hvis temaet har det, en fargepalett, og bekrefter. Butikken endres med en gang; produkter, bestillinger og innstillinger forblir uendret.",
      },
      {
        type: "list",
        items: [
          "Når du installerer det første temaet, åpnes den nye butikken for spillerne.",
          "Bare eieren av butikken kan installere et tema eller endre paletten. Teammedlemmer kan se forhåndsvisningen, men ikke installere.",
          `En palett er et annet sett med farger for samme oppsett. Et tema har en standardpalett og opptil ${MAX_PALETTES} ekstra. Du bytter palett når som helst i «Innstillinger» for butikken.`,
          "Et tema merket «Utgått» fortsetter å fungere der det er installert, men når du har byttet til et annet, kan du ikke gå tilbake til det.",
        ],
      },
      { type: "heading", text: "Premium-temaer" },
      {
        type: "p",
        text: "Temaer som er merket «Premium» i temabutikken, i dag Forge, Nebula, Obsidian, Prism og Realm, følger med planene Pro og Network på eierens konto, betalte eller tildelte.",
      },
      {
        type: "list",
        items: [
          "Kontoer på Free kan åpne dem, se den levende forhåndsvisningen og sammenligne, men ikke installere dem.",
          "Ingen plan lar deg bruke et premium-tema som utgangspunkt i «Design ditt eget», og en skisse som er startet fra et slikt tema, kan ikke sendes inn.",
          "Look fungerer på premium-temaer akkurat som på alle andre.",
          "Når eierens betalte plan tar slutt, beholder butikkene til eieren premium-temaet, men viser standardutseendet helt til eieren har Pro eller Network igjen.",
          "Det samme skjer når en tildelt Pro eller Network tar slutt.",
        ],
      },
      { type: "note", text: "En butikk hvis tema utvikleren har fjernet, fortsetter også med standardutseendet. Du kan installere et annet tema når som helst." },
    ],
  },
  {
    section: "Salg",
    slug: "look",
    title: "Utseende (Look)",
    summary: "Tilpass butikken til deg på hvilket som helst tema.",
    blocks: [
      {
        type: "p",
        text: "Åpne «Utseende» i butikkmenyen eller «Tilpass utseendet» i «Innstillinger» for butikken. Look endrer akkurat denne butikken oppå temaet, uten at du bygger et eget tema, og fungerer med alle temaer, også premium, på alle planer. Bare eieren av butikken kan endre det; teammedlemmer ser det skrivebeskyttet.",
      },
      {
        type: "list",
        items: [
          "«Farger»: palettene til temaet og dine egne farger for aksent og utheving. Ved aksenten ser du hvor godt lesbar den er mot sidebakgrunnen.",
          "«Typografi»: skrifttyper for tekst og overskrifter.",
          "«Topptekst»: stilen på toppfeltet, fastholdt toppfelt og stilen på velkomstseksjonen.",
          "«Produkter»: oppsett, antall kolonner, kortstil, produktkort og prismerke.",
          "«Navigasjon og knapper»: navigasjon etter kategorier, stil og form på knapper.",
          "«Seksjoner»: rekkefølgen på seksjonene i butikken.",
          "«Bunntekst og bevegelse»: stilen på bunnteksten og innledende animasjoner.",
        ],
      },
      {
        type: "p",
        text: "Forhåndsvisningen ved siden av innstillingene er den virkelige butikken din med produktene dine, på datamaskin eller mobil. Der ser du endringene med en gang, mens spillerne ser dem først når du har klikket «Lagre» (Ctrl+S). «Temaets standard» ved en innstilling setter tilbake verdien fra temaet; «Tilbakestill alt» fjerner alle endringer. Hvis du forlater siden med ulagrede endringer, får du et spørsmål.",
      },
      { type: "note", text: "Look blir stående når du bytter palett og når temaet oppdateres. Det gjelder temaet butikken bruker akkurat nå, så når du har byttet tema, bør du se på Look en gang til." },
    ],
  },
  {
    section: "Salg",
    slug: "theme-editor",
    title: "Design ditt eget tema",
    summary: "Bygg et tema og send det til temabutikken.",
    blocks: [
      {
        type: "p",
        text: "Klikk «Design ditt eget» i temabutikken. Skisser ser bare du, og de endrer aldri en butikk som er i drift; du kan ha opptil 20. Start fra «Tomt» eller fra et gratis tema. Premium-temaer kan ikke være utgangspunkt på noen plan, og en skisse som er startet fra et slikt tema, kan ikke sendes inn.",
      },
      {
        type: "p",
        text: "Editoren grupperer alle alternativene: «Detaljer» (navn, slug, beskrivelse, versjon, tagger), «Farger», «Paletter», «Typografi», «Oppsett» (toppfelt, velkomstseksjon, oppsett og kolonner for produkter, rekkefølgen på seksjonene), «Komponenter» (knapper, felt, kort, avrunding, bevegelse), «Responsivitet» og «Egen CSS». Forhåndsvisningen ved siden av bruker eksempelprodukter i bredder for datamaskin, nettbrett og mobil. Endringer lagres av seg selv, Ctrl+S / Cmd+S lagrer med en gang, og «Tilbakestill til basis» går tilbake til temaet skissen ble startet fra.",
      },
      { type: "heading", text: "Regler for eget CSS" },
      {
        type: "list",
        items: [
          "Hver selektor begynner med .qs-store og bruker klassene til selve butikken. Ingen id, ingen * og ingen !important.",
          "Ikke tillatt: url(), @import, @font-face, position fixed eller sticky, content i anførselstegn og alt annet som laster filer.",
          "@media er den eneste @-regelen, med høyst 4 spørringer i én regel. @-regler kan ikke nøstes.",
          "Opptil 64 KB CSS. Feil listes opp under editoren sammen med det som bør rettes.",
        ],
      },
      { type: "heading", text: "Slik havner du i temabutikken" },
      {
        type: "p",
        text: "En skisse kan ikke installeres direkte i en butikk. Koble til GitHub («Koble til GitHub»), og velg så «Send inn til gjennomgang»: quickshop åpner en pull request mot det offentlige repoet quickshop-themes under GitHub-navnet ditt. Temaet går gjennom «Sendt inn», «Til gjennomgang», «Godkjent» og «Publisert»; et avslag kommer med et notat og låser opp skissen for endringer. Etter publisering er det et gratis tema i butikken som alle, også du, kan installere. «Oppdater status» i «Mine innsendinger» sjekker pull requesten; å lukke den på GitHub trekker innsendingen tilbake.",
      },
      {
        type: "p",
        text: "For å ta et tema ned sletter du det fra skissene eller bruker «Be om sletting» i «Mine innsendinger». Et publisert tema forsvinner med en gang fra temabutikken og slettes etter at en administrator har bekreftet det; butikker som bruker det, går over til standardutseendet.",
      },
    ],
  },

  {
    section: "Pluginen",
    slug: "platforms",
    title: "Støttede plattformer",
    summary: "Hvilke servere, proxyer og versjoner pluginen fungerer på.",
    blocks: [
      {
        type: "p",
        text: "Én JAR-fil med pluginen støtter alle plattformene. Den er bygget for Java 8, så den lastes både på gamle og nye servere; bare Velocity-delen krever Java 17. Bare Minecraft Java Edition støttes.",
      },
      {
        type: "table",
        columns: ["Plattform", "Versjoner", "Hvor den installeres"],
        rows: [
          ["Spigot og Paper og forkene deres", "Minecraft 1.8.8 og nyere", "På hver server som leverer bestillinger."],
          ["Folia", "1.20.1 og nyere", "På hver server som leverer bestillinger. Pluginen oppdager Folia selv og bruker schedulerne dens."],
          ["Velocity", "Bygget for Velocity API 3.4, Java 17", "Valgfritt, på proxyen, for produkter der kommandoene er proxy-kommandoer. Backend-serverne trenger fortsatt pluginen."],
          ["BungeeCord og Waterfall", "Ingen plugin på proxyen", "Ikke på proxyen. Installer den på hver backend-server."],
        ],
      },
      {
        type: "p",
        text: "Butikken tar bare imot Java Edition-brukernavn: 3 til 16 bokstaver, tall eller understreker. Navn med mellomrom eller med punktum i begynnelsen, som Bedrock-spillere ofte har, avvises.",
      },
      { type: "heading", text: "BungeeCord- og Waterfall-nettverk" },
      {
        type: "steps",
        items: [
          "La proxyen være som den er. Det finnes ingen plugin-versjon for BungeeCord eller Waterfall.",
          "Legg den samme JAR-filen i plugins-mappen på hver backend-server som skal levere bestillinger, med samme shopId og API-nøkkel på hver av dem.",
          "Legg til en servermodus i butikken for hver backend med den interne adressen, og sett serverInternalIp på hver backend til den adressen.",
          "Gi hvert produkt en modus, slik at hver bestilling kjøres på riktig backend. Se [Server- og nettverksmoduser](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Kommandoer kjøres alltid i konsollen til backend-serveren. En belønning på alle serverne i nettverket krever en kommando som fungerer fra backend, for eksempel en LuckPerms-kommando når LuckPerms deler data mellom backendene dine.",
      },
      { type: "heading", text: "Velocity-nettverk" },
      {
        type: "p",
        text: "Installer pluginen på hver backend, som ovenfor. Du kan også legge den samme JAR-filen på Velocity-proxyen for produkter der kommandoene er proxy-kommandoer, og gi proxyen sin egen modus. Se [Installere pluginen](#install-plugin).",
      },
    ],
  },
  {
    section: "Pluginen",
    slug: "install-plugin",
    title: "Installere pluginen",
    summary: "Koble serveren til quickshop.",
    blocks: [
      {
        type: "p",
        text: "Pluginen kjører på serveren din, spør jevnlig quickshop om betalte bestillinger og kjører kommandoene deres. Én JAR-fil fungerer på Spigot, Paper og forkene deres fra Minecraft 1.8.8, på Folia fra 1.20.1 og på Velocity-proxyen (bygget for Velocity API 3.4, Java 17). Med BungeeCord og Waterfall installerer du den på backend-serverne, ikke på proxyen (se [Støttede plattformer](#platforms)). Du laster den ned med «Last ned»-knappen på butikksiden eller fra plugin-utgivelsene på GitHub.",
      },
      {
        type: "steps",
        items: [
          "Legg JAR-filen i plugins-mappen på serveren og start serveren én gang, slik at den lager plugins/quickshop/config.yml.",
          "Opprett en API-nøkkel: «Opprett en nøkkel for denne butikken» på siden «Innstillinger» for butikken (fungerer bare for den butikken) eller «Ny nøkkel» på siden «Konto» (fungerer for hver butikk du eier eller hjelper til med). Kopier den med en gang - den vises bare én gang.",
          "Kopier butikk-ID-en med knappen «Kopier ID» på den samme «Innstillinger»-siden.",
          "Lim begge inn i config.yml som shopId og apiKey.",
          "Skriv /quickshop reload eller start serveren på nytt.",
          "Skriv /quickshop test. Svaret «Connected to the API successfully.» betyr at alt er klart.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<den kopierte nøkkelen>'" },
      {
        type: "p",
        text: "/quickshop test krever tillatelsen quickshop.test, som operatører har som standard, og fungerer også fra konsollen. «Couldn't connect. Check your shopId and apiKey.» betyr at quickshop avviste paret: nøkkelen er feil eller slettet, butikk-ID-en har en skrivefeil, eller nøkkelen hører til en annen butikk. Den samme meldingen vises når quickshop svarer med en feil, så hvis begge er riktige, prøver du igjen litt senere. Mer enn 20 tester i minuttet for én butikk gir «quickshop is rate limiting this shop right now.» med beskjed om hvor lenge du må vente.",
      },
      {
        type: "p",
        text: "«Innstillinger» og siden «Konto» viser når pluginen sist koblet seg til quickshop: «Plugin connected, last seen ...», «Last contact ...» (for mer enn en dag siden, så serveren er trolig av) eller «Ingen plugin har koblet til ennå». En nøkkel merket «Aldri brukt» har aldri nådd quickshop.",
      },
      {
        type: "note",
        text: "Hold API-nøkkelen hemmelig. quickshop lagrer bare et fingeravtrykk av den, derfor vises hele nøkkelen bare én gang. Hvis du mister den, sletter du den på siden «Konto» og oppretter en ny.",
      },
      { type: "heading", text: "På Velocity-proxyen" },
      {
        type: "p",
        text: "Den samme JAR-filen fungerer også på proxyen, for produkter der kommandoene er proxy-kommandoer, for eksempel lpv user {player} parent add vip for LuckPerms på Velocity. Backend-serverne leverer fortsatt sine egne bestillinger med JAR-filen i sin egen plugins-mappe.",
      },
      {
        type: "steps",
        items: [
          "Legg JAR-filen i plugins-mappen på proxyen og start proxyen én gang, slik at den lager plugins/quickshop/config.yml.",
          "Fyll ut shopId og apiKey på samme måte. Proxyen kan bruke den samme nøkkelen som backendene.",
          "Skriv /quickshopv reload, deretter /quickshopv test.",
        ],
      },
      { type: "p", text: "Proxyen kjører hver kommando i sin egen konsoll. Når backendene også leverer bestillinger, gir du proxyen sin egen servermodus, se [Server- og nettverksmoduser](#server-modes)." },
      {
        type: "note",
        text: "På Folia trenger du ikke stille inn noe ekstra: pluginen oppdager Folia selv og bruker regionschedulerne dens. Folia kjører hver konsollkommando i den globale regionen, så en produktkommando som endrer noe hos en spiller, må selv håndtere Folia.",
      },
    ],
  },
  {
    section: "Pluginen",
    slug: "plugin-config",
    title: "Plugin-konfigurasjon",
    summary: "Hvert alternativ i config.yml og hver kommando.",
    blocks: [
      {
        type: "p",
        text: "Konfigurasjonen ligger i plugins/quickshop/config.yml. Manglende eller feilskrevne nøkler går tilbake til standardverdiene ved oppstart og etter /quickshop reload, som også tar i bruk det nye sjekkintervallet med en gang. På Velocity overskriver pluginen aldri config.yml, så kommentarene dine blir stående: en manglende eller feil nøkkel skrives til loggen ved oppstart og etter /quickshopv reload, og pluginen bruker standardverdien.",
      },
      {
        type: "table",
        columns: ["Nøkkel", "Hva den gjør", "Standard"],
        rows: [
          ["shopId", "Butikken denne serveren leverer bestillinger for. Kopier den fra «Innstillinger» for butikken.", "tom"],
          ["apiKey", "API-nøkkelen til den butikken. Så lenge en av dem er tom, spør ikke pluginen om noe.", "tom"],
          [
            "serverInternalIp",
            "Bare i nettverk: den interne adressen til modusen for denne serveren, nøyaktig slik den står i modusen, f.eks. 10.0.0.5:25565, eller proxy på en Velocity-proxy som leverer bestillinger. På en enkeltserver lar du den stå tom.",
            "tom",
          ],
          ["checkIntervalSeconds", "Hvor ofte det spørres om nye bestillinger, i sekunder.", "5, minimum 3"],
          [
            "deliverToOfflinePlayers",
            "true leverer også når kjøperen er offline; false holder bestillingen tilbake til kjøperen er online: på Spigot, Paper og Folia på denne serveren, på Velocity på hvilken som helst server i nettverket. Se [Hvordan levering fungerer](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true kunngjør kjøpet for alle, på Velocity for hver spiller i nettverket; false varsler bare kjøperen, og når vedkommende er offline, ingen.", "true"],
          ["boughtMessage", "Linjene som sendes ved et kjøp. %player% er kjøperen, og %item% er produktet. En tom liste sender ingenting.", "en melding på 4 linjer"],
          ["debug", "Flere detaljer i serverloggen.", "false"],
          ["update-check.enabled", "Ser etter en nyere utgivelse av pluginen på GitHub. Resultatene går bare til konsollen.", "true"],
          ["update-check.interval-hours", "Timer mellom sjekkene; 0 sjekker bare ved oppstart.", "24, i området fra 1 til 720"],
          ["update-check.download", "Laster i tillegg ned og sjekker en nyere JAR-fil til plugins/quickshop/updates/. Du bytter den ut manuelt.", "false"],
        ],
      },
      { type: "heading", text: "Kommandoer" },
      {
        type: "table",
        columns: ["Kommando", "Hva den gjør", "Tillatelse"],
        rows: [
          ["/quickshop help", "Lister opp kommandoene. /qs er et kortere alias for /quickshop.", "ingen"],
          ["/quickshop test", "Sjekker om shopId og apiKey utgjør et gyldig par.", "quickshop.test (operatører)"],
          ["/quickshop reload", "Leser config.yml på nytt.", "quickshop.reload (operatører)"],
          ["/quickshopv help, test, reload", "De samme kommandoene på Velocity-proxyen, slik at de aldri skygger for /quickshop på backendene. /qsv er et kortere alias.", "de samme tillatelsene"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin gir begge tillatelsene. Velocity har ingen operatører, så gi dem der med en tillatelsesplugin, for eksempel LuckPerms; proxyens konsoll kan alltid kjøre disse kommandoene. Pluginen kobler seg alltid til https://quickshop.kotelek.dev; det finnes ingen adresse å stille inn. Den gamle nøkkelen apiBaseUrl ignoreres, og Spigot, Paper og Folia fjerner den dessuten fra konfigurasjonen.",
      },
      { type: "heading", text: "Oppdateringer" },
      {
        type: "p",
        text: "Når update-check.enabled er på, spør pluginen GitHub om den nyeste utgivelsen av quickshop-pluginen, hopper over testutgivelser, og skriver bare i konsollen når det finnes en nyere. Ingenting endres av seg selv.",
      },
      {
        type: "p",
        text: "Med update-check.download: true laster pluginen i tillegg ned den nye JAR-filen til plugins/quickshop/updates/ og sjekker den: SHA-256 mot kontrollsummen GitHub publiserer for utgivelsen (hoppes over når utgivelsen ikke har den), størrelsen og at det er en ekte plugin-fil. Den bytter aldri ut JAR-filen som kjører. For å oppdatere stopper du serveren, bytter JAR-filen i plugins-mappen og starter serveren på nytt.",
      },
    ],
  },
  {
    section: "Pluginen",
    slug: "delivery",
    title: "Hvordan levering fungerer",
    summary: "Hva som skjer etter et kjøp.",
    blocks: [
      {
        type: "p",
        text: "Når Stripe bekrefter betalingen, lagrer quickshop bestillingen sammen med kommandoene. Hvert par sekunder (checkIntervalSeconds) spør pluginen om ikke-leverte bestillinger, overtar hver av dem (quickshop markerer den med en gang som levert, så ingen annen server tar den), og kjører så kommandoene i konsollen. En betalt bestilling kommer vanligvis inn i spillet i løpet av noen sekunder.",
      },
      {
        type: "list",
        items: [
          "Serveren er av når kjøpet skjer: bestillingen venter i quickshop og leveres neste gang pluginen spør.",
          "Kjøperen er offline: som standard leveres bestillingen likevel. Se «Når kjøperen er offline» nedenfor.",
          "Hver kommando i hvert produkt kjøres én gang per kjøpte enhet, i rekkefølge, høyst 50 kommandoer per server-tick. En kommando som feiler, havner i loggen, og resten kjøres likevel.",
          "Etter et kjøp sender pluginen boughtMessage til alle eller bare til kjøperen.",
          "På Velocity-proxyen kjøres bestillinger én etter én i proxyens konsoll, og en kommando som tar mer enn 30 sekunder, skrives til loggen før den neste starter.",
          "En bestilling der brukernavnet ikke er et gyldig Minecraft-navn, kjøres aldri og blir stående som ikke levert; den havner i loggen én gang.",
          "Refunderte bestillinger leveres aldri. En bestilling med en åpen tvist holdes tilbake til Stripe lukker tvisten.",
        ],
      },
      { type: "heading", text: "Når kjøperen er offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, standardinnstillingen, kjører kommandoene selv om kjøperen ikke er online. En kommando som krever en spiller i spillet, for eksempel give, fungerer ikke når spilleren er offline, så bruk kommandoer som fungerer for offline-spillere, for eksempel LuckPerms-kommandoer.",
          "Med false sjekker pluginen dette før den overtar: en bestilling fra en kjøper som er offline, blir stående i quickshop som «Venter» og sjekkes ved de neste forespørslene, og leveres når pluginen treffer på den mens kjøperen er online.",
          "På Spigot, Paper og Folia betyr online på denne serveren, så i et nettverk må kjøperen være på backend-serveren som leverer bestillingen. På Velocity-proxyen betyr det på hvilken som helst server i nettverket.",
          "Innstillingen gjelder for hver server for seg, i config.yml, og omfatter hver bestilling serveren leverer. Den kan ikke settes for et enkelt produkt.",
          "Hvis kjøperen går ut mellom overtakelsen og kjøringen av kommandoene, venter bestillingen i plugin-ens leveringsjournal selv om dashbordet allerede viser «Levert», og kjøres når kjøperen kommer tilbake. Når 256 slike bestillinger fyller journalen, leveres de eldste likevel, med en advarsel i konsollen.",
        ],
      },
      { type: "heading", text: "Overtas én gang" },
      {
        type: "p",
        text: "Hver overtakelse har et token som pluginen skriver til plugins/quickshop/delivery-journal.json før den spør. Hvis svaret på overtakelsen går tapt underveis, overtar pluginen bestillingen på nytt med det samme tokenet. Hvis serveren kræsjer midt i en bestilling, fortsetter pluginen fra den sist lagrede kommandoen, og kommandoen som kjørte da det skjedde, kjøres ikke på nytt: den står i serverloggen, så du kan sjekke den og kjøre den selv. En bestilling der journalen går tapt etter overtakelsen, markeres som levert, men kjøres ikke, så behold plugins/quickshop på en disk som overlever en omstart. En annen server eller en overtakelse uten token får svar om at bestillingen allerede er levert. Ikke rediger journalen mens serveren kjører.",
      },
      {
        type: "note",
        text: "Pluginen leser bestillinger i sider på høyst 50 stykker og høyst 512 KiB. En bestilling som er for stor for én side, listes opp uten kommandoer og overtas aldri: kjør kommandoene selv, og bruk så «Marker som levert» på bestillingen. Bestillinger etter den leveres som normalt.",
      },
      { type: "p", text: "Bestillingssiden i dashbordet viser «Levert» med klokkeslett eller «Ikke levert», serveren bestillingen rutes til, og de nøyaktige kommandoene den inneholder." },
    ],
  },
  {
    section: "Pluginen",
    slug: "server-modes",
    title: "Server- og nettverksmoduser",
    summary: "Rute bestillinger i et BungeeCord-, Waterfall- eller Velocity-nettverk.",
    blocks: [
      {
        type: "p",
        text: "Har du et nettverk med flere backend-servere - SkyBlock, BedWars og så videre - bak BungeeCord, Waterfall eller Velocity? Åpne «Servermoduser» i butikken og legg til en modus for hver av dem: logo, «Modusnavn» og «Intern adresse» til den backend-serveren.",
      },
      {
        type: "steps",
        items: [
          "Legg til én modus per backend-server, hver med den interne adressen sin, for eksempel 10.0.0.5:25565.",
          "Installer pluginen på hver backend-server, med samme shopId.",
          "Sett serverInternalIp i konfigurasjonen til hver server til adressen til den serveren. Den må stemme nøyaktig med modusen - samme tekst, samme store og små bokstaver, samme port.",
          "Gi hvert produkt en «Servermodus».",
        ],
      },
      {
        type: "p",
        text: "Hver bestilling rutes til adressen til modusen for produktene sine, og en backend kjører bare bestillinger som er rutet til den. I butikken velger spillerne en modus og ser produktene i den; moduser uten produkter vises ikke. Én handlekurv kan inneholde produkter fra flere moduser; bestillingen deles da i én del per server.",
      },
      {
        type: "p",
        text: "Hvis en modus endres mens en betaling pågår, kan en betalt bestilling inneholde produkter for flere servere. quickshop deler den da opp: hver server får bare kommandoene til sine egne produkter, som en egen levering, og bestillingen får statusen «Levert» når hver del er levert. Bestillingssiden lister delene under «LEVERINGER». Dette fungerer med alle plugin-versjoner.",
      },
      { type: "heading", text: "Levering på Velocity-proxyen" },
      {
        type: "p",
        text: "På Velocity kan pluginen også kjøre på selve proxyen, for produkter der kommandoene er proxy-kommandoer, for eksempel lpv user {player} parent add vip. Legg til en modus for proxyen med en intern adresse, for eksempel proxy, sett serverInternalIp: 'proxy' i config.yml på proxyen og gi hvert produkt en modus. Uten det kan proxyen overta en bestilling som er ment for en backend, og en kommando som give finnes ikke i proxyens konsoll.",
      },
      {
        type: "p",
        text: "Proxyen kjører bare bestillinger for sin egen modus og bestillinger uten modus, og regner kjøperen som online når vedkommende er på hvilken som helst server i nettverket. Backendene beholder modusene sine som ovenfor.",
      },
      { type: "heading", text: "Regler det er lurt å kjenne" },
      {
        type: "list",
        items: [
          "Et produkt uten modus («Ingen bestemt modus, vises under Alle») har ingen adresse. Bestillingene går til backend-serveren som overtar dem først. I et nettverk gir du hvert produkt en modus, med mindre hvilken som helst server kan levere det.",
          "En backend med tom serverInternalIp kjører hver bestilling, også de som er rutet til andre servere. I et nettverk setter du den på hver backend.",
          "En modus uten intern adresse fungerer som ingen modus: bestillingene leveres av hvilken som helst server. Bruk det for å gruppere produkter i butikken uten å rute bestillinger.",
          "Å endre adressen til en modus flytter de ventende bestillingene for den til den nye adressen, og dashbordet oppgir hvor mange det var. Bestillinger pluginen allerede har overtatt, blir der de ble kjørt. Sett også serverInternalIp på serveren til den nye adressen. Hvis en annen modus fortsatt bruker den gamle adressen, flyttes bare bestillinger som bare består av produkter fra den modusen.",
          "Å slette en modus flytter produktene til «Alle», uten modus.",
          "Opptil 30 moduser per butikk, navn opptil 40 tegn, adresser opptil 100.",
        ],
      },
      { type: "note", text: "En enkeltserver trenger ingenting av dette - la «Servermoduser» være tom og serverInternalIp tom, så leveres hver bestilling på den ene serveren." },
    ],
  },
  {
    section: "Pluginen",
    slug: "player-count",
    title: "Spillerteller i sanntid",
    summary: "Vis hvor mange spillere som er online.",
    blocks: [
      {
        type: "p",
        text: "Sett «Nettverksadresse» i «Innstillinger» for butikken - den offentlige adressen spillerne kobler til (i et nettverk proxyen din, for eksempel play.dinserver.no). Butikksiden viser da hvor mange spillere som er online, og knappen «Kopier IP». La feltet stå tomt for å skjule begge deler.",
      },
      {
        type: "p",
        text: "Tallet kommer fra en offentlig statustjeneste for Minecraft-servere, mellomlagres i omtrent ett minutt og oppdaterer seg selv mens siden er åpen. Når serveren ikke kan nås, skjules tallet og bare adressen vises.",
      },
      { type: "note", text: "Dette er den offentlige adressen, ikke den interne adressen til servermodusen." },
    ],
  },
  {
    section: "Pluginen",
    slug: "api-keys",
    title: "API-nøkler",
    summary: "Hva en nøkkel kan gjøre, og hvilken API som ligger bak pluginen.",
    blocks: [
      {
        type: "table",
        columns: ["Nøkkel", "Hvor", "Fungerer for"],
        rows: [
          ["Butikknøkkel", "«Innstillinger» for butikken, «Opprett en nøkkel for denne butikken»", "Bare den butikken."],
          ["Kontonøkkel", "«Konto», «API-nøkler», «Ny nøkkel»", "Hver butikk du eier eller hjelper til med, nå og i fremtiden."],
        ],
      },
      {
        type: "list",
        items: [
          "Du kan ha opptil 10 nøkler og opprette opptil 10 i timen. En nøkkel har 64 tegn; quickshop lagrer bare fingeravtrykket og de 8 første tegnene, derfor vises hele nøkkelen bare én gang.",
          "Siden «Konto» lister hver nøkkel med omfang («Alle butikkene dine» eller «Bare» og navnet på butikken) og dato for siste bruk. En nøkkel som slettes der, slutter å fungere med en gang.",
          "En nøkkel kan bare liste opp ikke-leverte bestillinger, overta dem, melde fra om en mislykket kommando og teste tilkoblingen. Den endrer ikke produkter, gjør ingen refusjoner og ser ikke utbetalinger.",
          "Tilgangen sjekkes ved hver forespørsel: en nøkkel slutter å fungere for en butikk du forlater. Nøkler slettes sammen med kontoen, og butikknøkler sammen med butikken.",
        ],
      },
      { type: "heading", text: "For egne verktøy" },
      { type: "p", text: "Pluginen bruker fire endepunkter, og du kan også kalle dem selv. Send nøkkelen i headeren x-api-key." },
      {
        type: "table",
        columns: ["Endepunkt", "Hva det gjør"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Sjekker nøkkelen og butikk-ID-en. Svarer med navnet på butikken."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Ikke-leverte, ikke-refunderte bestillinger uten tvist, eldste først: id, product, nickname, server og actions (kommandoer). Valgfritt limit (fra 1 til 50), ip (bare bestillinger for den adressen eller uten adresse, og den delen av bestillinger på flere servere som hører til den serveren) og cursor (next_cursor fra forrige side).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Overtar en bestilling: JSON { shop_id, order_id, claim_token }. Svarer claimed: true, 409 already_delivered, refunded, disputed eller oversized, 404 Order not found eller 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "En bestilling der produktene går til flere servere, listes opp som én oppføring per server, med ID-en <order id>~<part>; hver av dem overtar du som en vanlig bestilling. Å overta selve bestillings-ID-en avvises med kode 409.",
      },
      {
        type: "p",
        text: "Feil: 400 for manglende eller feil shop_id, order_id eller claim_token, 401 Missing API key eller Invalid API key, 404 No shop with that id for this key og 429 med headeren Retry-After (i sekunder) når butikken spør for ofte: 20 tester, 180 bestillingslister og 300 overtakelser i minuttet, til sammen for alle serverne i butikken. Siste bruk og siste kontakt endres bare for forespørsler som består nøkkel- og grensekontrollen.",
      },
      { type: "heading", text: "Rapporter fra nyere pluginversjoner" },
      { type: "p", text: "Nyere versjoner av pluginen kan fortelle quickshop litt mer. Alt dette er valgfritt: pluginversjoner eldre enn 1.10.0 sender ingenting av det og fungerer uendret. Når pluginen henter bestillinger, kan den legge til disse parameterne, som quickshop lagrer høyst én gang i minuttet per server og viser på siden «Servere» for butikken. En verdi quickshop ikke kan lese, blir forkastet, og forespørselen besvares som vanlig." },
      {
        type: "table",
        columns: ["Parameter", "Verdi"],
        rows: [
          ["players", `Spillere på nett, et heltall opptil ${(100000).toLocaleString("nb-NO")}.`],
          ["max_players", `Antall spillerplasser, et heltall opptil ${(100000).toLocaleString("nb-NO")}. Er players høyere, forkastes players.`],
          ["platform", "Serverprogramvaren, for eksempel Paper 1.21.4: opptil 40 bokstaver, sifre, mellomrom og . _ ( ) + / -"],
          ["version", "Pluginversjonen: opptil 32 bokstaver, sifre og . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail melder at kjøringen av en bestilling mislyktes: JSON { shop_id, order_id, claim_token, error }, der order_id kan være en oppføring <order id>~<part>. Med tokenet fra overtakelsen av en bestilling eller del går bestillingen tilbake til ikke levert med feilen og kjøres ikke igjen før selgeren prøver leveringen på nytt eller merker bestillingen som levert. Uten token forblir en bestilling som ikke er overtatt, ventende, så pluginen prøver igjen ved en senere henting. Selgeren ser feilen på bestillingssiden som «SISTE FEIL» og i historikken. Den samme feilen meldt på nytt registreres bare én gang. Svaret er recorded: true eller false, 409 already_delivered, refunded eller disputed, eller 404 Order not found, og det tillates 120 meldinger i minuttet per butikk." },
    ],
  },

  {
    section: "Bestillinger og penger",
    slug: "orders",
    title: "Bestillinger",
    summary: "Følg hvert salg fra betaling til levering.",
    blocks: [
      {
        type: "p",
        text: "Åpne «Bestillinger» i butikken for å se bestillingene dens, nyeste først, eller «Siste bestillinger» på hovedsiden i dashbordet for alle butikkene dine. 100 lastes om gangen; «Last eldre bestillinger» nederst i listen henter de neste 100. Søk etter produkt, spiller eller bestillings-ID og filtrer etter status, innenfor de innlastede bestillingene. Rutene teller bestillingene i listen, og «Beholdt inntekt i denne listen» summerer de ikke-refunderte, for hver valuta for seg.",
      },
      {
        type: "table",
        columns: ["Status", "Betydning"],
        rows: [
          ["«Venter»", "Betalt, venter på at pluginen skal levere."],
          ["«Levert»", "Pluginen har overtatt bestillingen og kjører kommandoene i spillet."],
          ["«Feilet»", "En kommando mislyktes på serveren. Rett årsaken, og bruk deretter «Prøv levering på nytt» eller merk bestillingen som levert."],
          ["«Holdt tilbake»", "Holdt tilbake fordi betalingen er i tvist. Pluginen leverer den ikke før Stripe har lukket tvisten."],
          ["«Refundert»", "Pengene er tilbake til kjøperen. Telles ikke med i summene og leveres aldri."],
        ],
      },
      {
        type: "p",
        text: "Bestillingssiden viser brukernavnet i spillet, kjøperens e-postadresse fra Stripe, summen, tidspunktene for bestilling og levering, serveren bestillingen rutes til, bestillings-ID-en og leveringskommandoene. Gratis bestillinger fra en kode på 100 % eller en kupong har summen 0 og ingen e-postadresse.",
      },
      { type: "heading", text: "Marker som levert" },
      {
        type: "p",
        text: "Eieren av butikken kan gjøre opp en ventende bestilling manuelt: når vedkommende har levert tingene selv, eller pluginen ikke kan levere den (for stor for pluginen, eller en bestilling på flere servere fra før bestillinger ble delt opp). «Marker som levert» ber om bekreftelse og lagrer så bestillingen som «Levert for hånd», med dato og person. Pluginen kjører den aldri etter det, selv om den allerede hadde den i køen, og bestillingen slutter å blokkere sletting av butikken. Dette kan ikke angres, og refunderte bestillinger og bestillinger med åpen tvist kan ikke markeres slik.",
      },
      { type: "note", text: "En bestilling som sitter fast som «Venter», har en egen del i [Feilsøking](#troubleshooting)." },
    ],
  },
  {
    section: "Bestillinger og penger",
    slug: "refunds-disputes",
    title: "Refusjoner og tvister",
    summary: "Betal tilbake penger og håndter tilbakeføringer.",
    blocks: [
      {
        type: "p",
        text: "På bestillingssiden refunderer «Refunder bestilling» hele beløpet til kjøperen fra Stripe-kontoen din, og quickshop gir deg tilbake sitt gebyr på det beløpet. Dette kan ikke angres. En ikke-levert bestilling leveres aldri etter dette; ting som allerede er levert i spillet, tas ikke bort automatisk, så fjern dem selv ved behov.",
      },
      {
        type: "list",
        items: [
          "En full refusjon som er gjort i Stripe-dashbordet, markerer også bestillingen her som refundert, men gir ikke tilbake plattformgebyret; refunder fra quickshop for å få gebyret tilbake. En delvis refusjon gjort i Stripe lar bestillingen stå uendret.",
          "Etter en full refusjon får kjøperen en e-post om at pengene er på vei tilbake. Når betalingen har en faktura, får hver refusjon en kreditnota, også en delvis og en gjort i Stripe-dashbordet, og e-posten lenker til den.",
          "Gratis bestillinger har ingen betaling, så det er ingenting å refundere.",
          "Hvis Stripe avslår, refunderes ingenting, og meldingen oppgir grunnen, for eksempel en betalingstvist eller for lav Stripe-saldo.",
          "Teammedlemmer kan refundere bestillinger i butikkene de hjelper til med.",
        ],
      },
      { type: "heading", text: "Tvister" },
      {
        type: "p",
        text: "Når en kjøper bestrider betalingen hos banken sin, får bestillingen statusen «Omstridt», og hvis den ikke er levert ennå, holdes den tilbake slik at ingenting leveres så lenge pengene er i tvist. Svar i Stripe-dashbordet innen Stripes frist. Å vinne, eller å få saken lukket som en forespørsel, frigjør den tilbakeholdte bestillingen og leverer den; å tape gjør at bestillingen regnes som refundert. En levert bestilling forblir levert i begge tilfeller.",
      },
      { type: "note", text: "Du er selger av alt butikken din selger, så refusjoner og tilbakeføringer håndterer du selv, på din egen Stripe-konto." },
    ],
  },
  {
    section: "Bestillinger og penger",
    slug: "fees-and-payouts",
    title: "Gebyrer og utbetalinger",
    summary: "Hva du betaler, og hvordan du får pengene.",
    blocks: [
      {
        type: "p",
        text: `Å åpne en butikk er gratis. quickshop tar et plattformgebyr på hvert salg som avhenger av planen til eieren av butikken: ${FEE} på Free, ${PRO_FEE} på Pro og ${PLANS.NETWORK.feePercent === 0 ? "ingenting" : NETWORK_FEE} på Network. Stripe legger til sitt eget behandlingsgebyr, som trekkes fra Stripe-saldoen din. Siden «Lommebok» viser gebyret som gjelder for deg, også en individuell sats hvis en slik er avtalt med deg.`,
      },
      {
        type: "p",
        text: "Stripe trekker plattformgebyret i det salget skjer, så det er ingenting å betale etterpå. Å refundere en bestilling fra quickshop gir deg gebyret tilbake. Gratis bestillinger har ingen gebyrer. Hver måned får du ett dokument med gebyrene som ble betalt i forrige måned; se [Fakturaer og kvitteringer](#invoices).",
      },
      {
        type: "p",
        text: "Stripe utbetaler saldoen automatisk til bankkontoen din etter sin vanlige tidsplan. Det finnes ingen utbetalingsforespørsler og ingen venting på quickshop. «Lommebok» viser inntekten din i hver valuta etter refusjoner og de siste 30 dagene dine.",
      },
      { type: "note", text: "Du er selger av alt butikken din selger, så skatter, refusjoner og tilbakeføringer ordner du på din side og i ditt eget Stripe-dashbord." },
    ],
  },
  {
    section: "Bestillinger og penger",
    slug: "invoices",
    title: "Fakturaer og kvitteringer",
    summary: "Hvilke dokumenter du og kjøperne dine får.",
    blocks: [
      {
        type: "p",
        text: "Dokumenter følger med tre slags betalinger: det spillerne betaler til butikkene dine, der du er selger, og det du betaler for planen og for gebyrene på salget ditt, der quickshop er selger.",
      },
      { type: "heading", text: "Kvitteringer til kjøpere" },
      {
        type: "list",
        items: [
          "Hver betalte bestilling får en bekreftelses-e-post fra quickshop til adressen kjøperen oppga i Stripe: varer, sum, bestillings-ID og en lenke til Stripe-kvitteringen, som viser firmanavnet ditt og de offentlige opplysningene fra Stripe-kontoen din.",
          "Stripe kan også sende sin egen kvittering. Slå på «Successful payments» og «Refunds» i Stripe-dashbordet under «Settings», «Customer emails», og sett opp merkevare og offentlige firmaopplysninger; det er dette kjøperne ser.",
          "Gratis bestillinger har ingen betaling, så de har ingen kvittering.",
        ],
      },
      { type: "heading", text: "Fakturaer til kjøpere" },
      { type: "p", text: "Av som standard. Slå på «FAKTURAER TIL KJØPERE» på siden «Lommebok», så utsteder Stripe en betalt faktura fra Stripe-kontoen din for hver betaling." },
      {
        type: "list",
        items: [
          "Betalingen ber da om en faktureringsadresse og lar kjøperen kjøpe som firma, med firmanavn og MVA-nummer som havner på fakturaen.",
          "Fakturaen bruker fakturainnstillingene dine i Stripe: nummerering og prefiks, bunntekst, merkevare og skattenummeret ditt. Sett dem opp i Stripe-dashbordet under «Settings», «Billing», «Invoices» før du slår dette på.",
          "Bekreftelses-e-posten lenker til PDF-en av fakturaen. Stripe sender også fakturaen selv når «Successful payments» er på.",
          "Stripe tar et gebyr for hver faktura som utstedes på denne måten, fra Stripe-saldoen din.",
          "Denne innstillingen hører til Stripe-kontoen din, så den omfatter også salg i quickpay, og gjelder betalinger som startes ett minutt etter endringen.",
          "Når den er av, ber en kjøper som trenger en faktura, deg om den, og du utsteder den i regnskapsprogrammet ditt eller i Stripe-dashbordet. Bestillingen viser kjøperens e-postadresse.",
        ],
      },
      { type: "heading", text: "Refusjoner og kreditnotaer" },
      {
        type: "p",
        text: "En full refusjon sender kjøperen en e-post om at pengene er på vei tilbake, med Stripe-kvitteringen. Når betalingen har en faktura, utsteder quickshop en kreditnota på Stripe-kontoen din for hver refusjon, også refusjoner gjort i Stripe-dashbordet, og e-posten om refusjonen lenker til den. Delvise refusjoner får en kreditnota på det refunderte beløpet, uten e-post. En kreditnota som ikke lot seg utstede, havner i loggen og kan utstedes fra fakturaen i Stripe-dashbordet.",
      },
      { type: "heading", text: "Fakturaer for planen din" },
      {
        type: "list",
        items: [
          "Hver betaling for Pro eller Network får en faktura i valutaen som ble valgt ved betalingen: PLN, EUR eller USD. «Konto», «Fakturaer» lister dem med PDF og en lenke til Stripes fakturaside, og dessuten en kreditnota for hvert refundert beløp, også delvise.",
          "Et bytte mellom Pro og Network avregner Stripe forholdsmessig, og fakturaen viser det.",
          "Betalingen ber om navn og faktureringsadresse. Firmanavn og skattenummer er valgfrie: som privatperson lar du dem stå tomme, og dokumentene viser bare navnet og adressen din. «Faktureringsopplysninger» åpner faktureringssiden hos Stripe, der du endrer dem for senere dokumenter.",
        ],
      },
      { type: "heading", text: "Dokumenter med plattformgebyrer" },
      {
        type: "list",
        items: [
          "Den andre dagen i hver måned får hver selger som betalte gebyrer forrige måned, et dokument som lister dem for hver app for seg, quickshop og quickpay, og for hver valuta.",
          "Gebyrene er allerede trukket fra hvert salg, så dokumentet utstedes som betalt. Det er ingenting å betale.",
          "Et Stripe-dokument dekker én valuta, så ved salg i flere valutaer får du ett dokument for hver.",
          "Du finner dem under «Fakturaer» på siden «Konto», under fakturaene for planen, med PDF.",
        ],
      },
      {
        type: "p",
        text: "Plan-fakturaer, dokumenter med plattformgebyrer og kreditnotaene til dem inneholder navn og adresse til utstederen og en merknad om at utstederen er fritatt for MVA etter art. 113 ust. 1 i den polske MVA-loven (Polish VAT Act), så de viser ingen MVA, og ingen belastes.",
      },
      {
        type: "note",
        text: "Du er selger i butikkene dine, så MVA og andre skatter på salget ditt er din sak, og quickshop legger ikke skatt på betalingene dine. Plattformgebyret vises ved hver betaling i Stripe-dashbordet som en appavgift (application fee).",
      },
    ],
  },
  {
    section: "Bestillinger og penger",
    slug: "analytics",
    title: "Salg og statistikk",
    summary: "Slik leser du salgsdiagrammene.",
    blocks: [
      {
        type: "p",
        text: "Butikksiden viser et salgsdiagram for de siste 7, 30, 90 eller 365 dagene, med inntekt, antall bestillinger (inkludert gratis) og endringen i begge sammenlignet med like mange dager før. Refunderte bestillinger utelates overalt.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Salgsdiagrammer", `${ANALYTICS_DAYS.BASIC} dager`, `${ANALYTICS_DAYS.PRO} dager`, `${ANALYTICS_DAYS.NETWORK} dager`],
          ["Områder", "7d og 30d", "7d, 30d og 90d", "7d, 30d, 90d og 365d"],
          ["Sammenligning med forrige periode", "7d", "7d og 30d", "7d, 30d og 90d"],
        ],
      },
      {
        type: "p",
        text: "Rutene under diagrammet - de siste 24 timene, 7 dager, 30 dager og total inntekt - avhenger ikke av planen. Hovedsiden i dashbordet summerer butikkene du eier, uten de som er delt med deg: antall butikker, solgte produkter (bestillinger som ikke er refundert), inntekt og de siste 30 dagene dine. Historikken begrenser bare diagrammene; ingen plan sletter bestillinger.",
      },
    ],
  },
  {
    section: "Bestillinger og penger",
    slug: "payment-methods",
    title: "Betalingsmetoder",
    summary: "Hvilke betalingsmetoder kjøperne ser, og hvordan du legger til flere.",
    blocks: [
      {
        type: "p",
        text: "Betalingen skjer på din egen Stripe-konto, og Stripe velger metodene som vises for hver kjøper: de som er slått på på kontoen din og som passer til kjøperens land, butikkens valuta og beløpet. Kort, Apple Pay og Google Pay fungerer nesten overalt. Lokale metoder som BLIK, Przelewy24, iDEAL, Bancontact og EPS dukker opp der de passer.",
      },
      {
        type: "p",
        text: "Siden «Lommebok» lister metodene som er aktive på kontoen din, og de som er slått på, men fortsatt venter på Stripe. «Slå på flere i Stripe» åpner Stripe-dashbordet under «Settings», «Payment methods». Noen metoder krever flere opplysninger fra deg før Stripe aktiverer dem.",
      },
      {
        type: "table",
        columns: ["Metode", "Butikkens valuta", "Greit å vite"],
        rows: [
          ["Kort, Apple Pay, Google Pay, Link", "Hvilken som helst", "Apple Pay og Google Pay vises på enheter og i nettlesere der kjøperen har satt dem opp."],
          ["BLIK", "PLN", "Kjøpere i Polen bekrefter betalingen med en kode fra bankappen."],
          ["Przelewy24", "PLN eller EUR", "Raske nettoverføringer i Polen."],
          ["iDEAL", "EUR", "Nettbankbetalinger i Nederland."],
          ["Bancontact", "EUR", "Kort- og appbetalinger i Belgia."],
          ["EPS", "EUR", "Nettbankbetalinger i Østerrike."],
          [
            "SEPA-direkte debitering og andre direkte debiteringer",
            "Avhenger av metoden",
            "Betalingen gjøres opp over flere dager. Bestillingen lagres og leveres først da. Betalingen skjuler disse metodene når en kampanjekode med bruksgrense er brukt.",
          ],
        ],
      },
      { type: "heading", text: "Ikke tilgjengelig" },
      {
        type: "list",
        items: [
          "PayPal. Via Stripe er PayPal bare tilgjengelig for markedsplasser som selv tar imot betalinger. Stripe tilbyr det ikke til plattformer som quickshop, der hver selger tar imot betalinger direkte på sin egen konto.",
          "paysafecard. Stripe støtter ikke paysafecard. Det ville kreve en egen avtale med paysafecard og en betalingsvei utenfor Stripe, som quickshop ikke har.",
        ],
      },
      { type: "heading", text: "Refusjoner" },
      {
        type: "p",
        text: "En refusjon går tilbake til metoden kjøperen betalte med. Ved andre metoder enn kort trenger Stripe nok tilgjengelig saldo på kontoen din, ellers mislykkes refusjonen i stedet for å vente. BLIK, Przelewy24, iDEAL, Bancontact og EPS bekrefter betalingen med en gang, så leveringen går like raskt som med kort.",
      },
    ],
  },
  {
    section: "Selgerveiledning",
    slug: "healthy-stripe-account",
    title: "Ta vare på Stripe-kontoen din",
    summary: "Små innstillinger som holder utbetalingene i gang og tvistene få.",
    blocks: [
      {
        type: "p",
        text: "Stripe følger nøye med på kontoer som selger digitale varer. De fleste problemer begynner med en kjøper som ikke kjenner igjen betalingen eller ikke får tak i deg. Disse innstillingene tar noen minutter i Stripe-dashbordet og forebygger de fleste av dem.",
      },
      {
        type: "list",
        items: [
          "Tekst på kontoutskriften. Under «Settings», «Business details» setter du navnet spillerne dine kjenner, for eksempel servernavnet. Kjøperne ser det på kontoutskriften fra banken, og et navn ingen kjenner igjen, er en vanlig grunn til tvister.",
          "Kontakt-e-post og nettsted. Legg til en kontakt-e-postadresse, et telefonnummer hvis du har et, og en lenke til butikken i de offentlige opplysningene. Stripe viser dem på kvitteringer. Mojangs retningslinjer krever også at kjøperne kan kontakte deg på en annen måte enn via chat eller en lenke til et forum.",
          "Tydelige produkter. Skriv nøyaktig hva pakken gir, på hvilken server og for hvor lenge. «VIP i 30 dager på Survival: /hat og gullfarget navn» er bedre enn «VIP».",
          "Refusjonsregler. Legg dem ut i butikken og i serverreglene, og hold deg til dem. Se [Mindreårige og refusjoner](#minors-and-refunds).",
          "Leveringslogg. Hver bestilling lagrer spillerens brukernavn, kjøperens e-postadresse, leveringstidspunktet og kommandoene som ble kjørt. Behold også serverloggene. Dette er bevisene dine når en betaling havner i en tvist.",
          "Svar Stripe. Når Stripe ber om dokumenter eller opplysninger, svarer du raskt. Siden «Lommebok» viser når Stripe venter på noe.",
          "Hold tvistene sjeldne. Kortselskapene setter virksomheter med mange tvister under overvåkingsprogrammer. Refunder en ærlig feil før kjøperen går til banken.",
        ],
      },
      { type: "note", text: "Stripe-kontoen er din, og Stripes vilkår gjelder direkte for den. quickshop kan ikke oppheve en begrensning Stripe legger på den." },
    ],
  },
  {
    section: "Selgerveiledning",
    slug: "disputes",
    title: "Tvister og tilbakeføringer",
    summary: "Hva som skjer når en kjøper går til banken, og hvordan du svarer.",
    blocks: [
      {
        type: "p",
        text: "En tvist, eller tilbakeføring (chargeback), begynner når en kjøper ber banken om å reversere en kortbetaling. Stripe trekker med en gang tvistebeløpet og et eventuelt tvistegebyr fra saldoen din, og gir deg deretter beskjed. Da godtar du tvisten eller sender bevis innen fristen, vanligvis fra 7 til 21 dager avhengig av kortselskapet. Kjøperens bank bestemmer.",
      },
      {
        type: "p",
        text: "Kjøpere kan vanligvis åpne en tvist i opptil omtrent 120 dager etter betalingen. quickshop markerer bestillingen som «Omstridt» og, hvis den ikke er levert ennå, holder den tilbake til Stripe lukker tvisten.",
      },
      { type: "heading", text: "Slik svarer du på en tvist" },
      {
        type: "steps",
        items: [
          "Åpne tvisten i Stripe-dashbordet og noter årsaken og fristen.",
          "Åpne bestillingen i quickshop. Noter spillerens brukernavn, kjøperens e-postadresse, tidspunktene for bestilling og levering og kommandoene som ble kjørt.",
          "Legg ved bevis på at spilleren fikk kjøpet: serverlogger med kommandoene, spilleren som logget inn på serveren etter kjøpet og brukte det spilleren kjøpte.",
          "Legg ved refusjonsreglene dine og meldingene du har utvekslet med kjøperen.",
          "Skriv et kort, saklig sammendrag og send det inn. Stripe tar bare imot ett svar, så legg ved alt på en gang.",
        ],
      },
      {
        type: "table",
        columns: ["Årsak", "Hva som hjelper"],
        rows: [
          [
            "Svindel (Fraudulent)",
            "Bevis på at kortinnehaverens spiller var kjøperen: den samme spilleren logget inn på serveren før og etter kjøpet, brukte tingene eller har kjøpt tidligere uten problemer. Hvis betalingen ble bekreftet med 3D Secure, legger Stripe ved det for deg.",
          ],
          ["Varen kom ikke frem (Product not received)", "Leveringstidspunktet og kommandoene fra bestillingssiden og serverloggene som viser at tingene kom frem."],
          ["Uakseptabelt produkt (Product unacceptable)", "Produktbeskrivelsen fra kjøpstidspunktet og det spilleren fikk."],
          ["Ikke gjenkjent betaling (Unrecognized)", "Teksten din på kontoutskriften, bekreftelses-e-posten og bestillingsopplysningene. Ofte kjente kjøperen bare ikke igjen navnet."],
          ["Duplikat (Duplicate)", "Bevis på at hver betaling var en egen bestilling, eller en refusjon av duplikatet."],
          ["Kreditt ikke behandlet (Credit not processed)", "Refusjonsreglene dine og grunnen til at denne bestillingen ikke var berettiget, eller bevis på refusjonen."],
        ],
      },
      { type: "heading", text: "Forespørsler" },
      {
        type: "p",
        text: "Noen tvister begynner med en forespørsel, altså en bønn om opplysninger før en tilbakeføring. Svar alltid på dem. En ignorert forespørsel blir vanligvis til en tilbakeføring som ikke kan vinnes.",
      },
      { type: "heading", text: "Når du bør godta" },
      {
        type: "p",
        text: "Hvis kjøperen har rett, eller beløpet ikke er tiden din verdt, godtar du tvisten. En tapt tvist teller her som en refusjon, og en tilbakeholdt bestilling leveres da aldri. En refusjon som gjøres før kjøperen åpner tvisten, lar deg unngå tvistegebyret helt.",
      },
    ],
  },
  {
    section: "Selgerveiledning",
    slug: "minors-and-refunds",
    title: "Mindreårige og refusjoner",
    summary: "Mange spillere er under 18 år. Vær forberedt på det.",
    blocks: [
      {
        type: "p",
        text: "Mange Minecraft-spillere er barn eller tenåringer, og noen betaler med kortet til en forelder uten å spørre. Når forelderen ser trekket, ringer vedkommende ofte banken, og du får en svindeltvist som er vanskelig å vinne. Tydelige regler og en rask refusjon koster mindre enn en tapt tvist.",
      },
      {
        type: "list",
        items: [
          "Skriv ned refusjonsreglene og vis dem i butikken og i serverreglene. Skriv når du refunderer, for eksempel en betaling uten samtykke fra kortinnehaveren, en bestilling som aldri kom frem, eller et duplikat.",
          "Skriv at spillere under 18 år trenger samtykke fra en forelder eller verge før de kjøper.",
          "Når en forelder forteller deg om et kjøp vedkommende ikke har samtykket til, refunderer du bestillingen og fjerner deretter tingene i spillet. En rask refusjon stopper vanligvis tvisten.",
          "Svar raskt på refusjonsforespørsler, på e-post. Mojangs retningslinjer krever også at kjøperne har tilgang til historikken over betalingene og kjøpene sine; siden «Bestillinger» finner hver bestilling fra en spiller etter brukernavnet.",
          "I noen land har forbrukere rett til å angre et nettkjøp, med særlige regler for digitalt innhold som leveres med en gang. Hva som gjelder, avhenger av hvor du og kjøperne dine befinner dere, så sjekk de lokale forbrukerreglene.",
        ],
      },
      {
        type: "note",
        text: "«Refunder bestilling» på bestillingssiden refunderer hele beløpet til kjøperen, og quickshop gir deg tilbake sitt gebyr. Dette kan ikke angres, og ting som allerede er levert, blir i spillet med mindre du fjerner dem.",
      },
    ],
  },
  {
    section: "Selgerveiledning",
    slug: "fraud",
    title: "Svindel, Radar og 3D Secure",
    summary: "Hold stjålne kort unna butikken.",
    blocks: [
      {
        type: "p",
        text: "Digitale varer som leveres i løpet av noen sekunder, tiltrekker seg stjålne kort. En svindeltvist koster deg betalingen, varene og et gebyr, så det lønner seg å stoppe svindel tidlig.",
      },
      { type: "heading", text: "Hva Stripe gjør" },
      {
        type: "list",
        items: [
          "Radar, Stripes system for å oppdage svindel, sjekker kortbetalinger og blokkerer de mest risikable. Betalinger i quickshop skjer direkte på kontoen din, så dine egne Radar-innstillinger og -regler gjelder.",
          "3D Secure ber kjøperen bekrefte betalingen hos banken, vanligvis i bankappen. Betalingen bruker det når banken eller regelverket krever det, som den europeiske sterke kundeautentiseringen (SCA), og når Radar ber om det.",
          "Når en betaling bekreftet med 3D Secure senere havner i en tvist som svindel, går tapet vanligvis over til kortets bank. Stripe garanterer ikke dette for noen enkeltbetaling.",
          "Med Radar for Fraud Teams, et betalt tillegg fra Stripe, kan du skrive egne regler, for eksempel kreve 3D Secure over et visst beløp eller blokkere land du aldri selger til.",
        ],
      },
      { type: "heading", text: "Tegn på et stjålet kort" },
      {
        type: "list",
        items: [
          "Flere bestillinger på rad for én spiller, hver med et annet kort eller en annen e-postadresse.",
          "En helt ny spiller som med en gang kjøper de dyreste pakkene.",
          "Mange små betalinger, noe som kan bety at noen tester kort.",
          "En e-postadresse som ikke har noe med spilleren å gjøre, eller en engangsadresse.",
        ],
      },
      { type: "heading", text: "Hva du bør gjøre" },
      {
        type: "list",
        items: [
          "Refunder en betaling du mener er svindel før den havner i en tvist, og fjern tingene. En refusjon koster mindre enn en tvist.",
          "Gå gjennom betalingene Radar har flagget i Stripe-dashbordet.",
          "Bannlys spillere som fortsetter å prøve. En bestilling i tvist som ikke er levert ennå, holdes tilbake til Stripe lukker tvisten.",
        ],
      },
    ],
  },
  {
    section: "Selgerveiledning",
    slug: "minecraft-rules",
    title: "Hva Minecraft-servere kan selge",
    summary: "Mojangs retningslinjer med enkle ord.",
    blocks: [
      {
        type: "p",
        text: "Hvis du selger noe som helst på en Minecraft-server, gjelder Minecraft Usage Guidelines fra Mojang for deg, og det er Mojang som avgjør om en måte å tjene penger på er i samsvar med dem. Dette er et kort sammendrag. Les de fullstendige retningslinjene på minecraft.net/usage-guidelines, for de endres av og til.",
      },
      { type: "heading", text: "Dette kan du selge" },
      {
        type: "list",
        items: [
          "Tilgang til serveren, til samme pris for alle og med lik tilgang for alle som betaler.",
          "Kosmetikk, som hatter, kjæledyr, partikler, chatfarger eller merker ved navnet. Ikke kapper eller noe som ligner på en Minecraft-kappe.",
          "Tillegg som påvirker spillingen, så lenge de ikke ødelegger spillet for andre spillere og ikke gir en fordel i konkurranse.",
          "Valuta i spillet, hvis den ikke kan tas ut, overføres til andre servere eller byttes mot ekte penger, og ikke ligner på Minecoins.",
          "Donasjoner, så lenge giveren ikke får noe som bare giveren kan bruke. Belønninger til hele serveren når et innsamlingsmål er nådd, er greit.",
        ],
      },
      { type: "heading", text: "Dette kan du ikke" },
      {
        type: "list",
        items: [
          "Selge fordeler over andre spillere, altså såkalt pay-to-win: for eksempel sterkere våpen, rustning eller PvP-sett, eller fremgang andre ikke kan oppnå uten å betale.",
          "Selge kapper eller noe som skal etterligne dem.",
          "Selge noe som ikke passer for alle aldersgrupper. Retningslinjene nevner gambling som upassende, så tenk deg godt om før du selger betalte tilfeldige belønninger, som kistenøkler.",
          "Gjøre tilgangen til serveren avhengig av at man har et annet produkt eller en annen tjeneste.",
          "Få butikken til å se offisiell ut eller tilknyttet Mojang eller Microsoft.",
        ],
      },
      { type: "heading", text: "Dette må du vise" },
      {
        type: "list",
        items: [
          "En merknad som «NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT» i butikken, på nettstedet og i kunngjøringer. quickshop-butikken viser den i bunnteksten; legg den også til på sidene dine.",
          "Hvem som driver serveren og selger varene, og hvordan man kontakter deg om kjøp. En lenke til en chat eller et forum er ikke nok, så oppgi en e-postadresse.",
          "Alt innhold og alle priser før spilleren går inn på serveren eller registrerer seg.",
          "Betalings- og kjøpshistorikk for alle som har betalt deg. Bekreftelses-e-postene og siden «Bestillinger» gir deg dette.",
          "At du er ansvarlig for dataene og personvernet til spillerne dine.",
        ],
      },
    ],
  },
  {
    section: "Selgerveiledning",
    slug: "taxes",
    title: "Skatter og rollen som selger",
    summary: "Du er selgeren. Hva det betyr, i grove trekk.",
    blocks: [
      {
        type: "p",
        text: "quickshop gir deg butikk, betaling og levering, men selgeren er deg. Betalinger skjer på din egen Stripe-konto, kjøperne kjøper fra deg, og skatter på salget ditt er din sak. quickshop legger ikke skatt på betalingene dine og melder eller gjør ikke opp noe for deg.",
      },
      { type: "heading", text: "Salg som privatperson" },
      {
        type: "p",
        text: "Mange servereiere begynner uten et firma, og Stripe lar deg registrere deg som privatperson. I mange land er regelmessig salg for å tjene penger likevel næringsvirksomhet, selv når det er lite. Det kan bety registrering, regnskapsføring, inntektsskatt på det du tjener, eller å legge på MVA eller salgsskatt. I noen land finnes det beløpsgrenser som fritar for en del av disse pliktene, og for digitale varer kan reglene avhenge av hvor kjøperen bor.",
      },
      {
        type: "list",
        items: [
          "Om regelmessig salg gjør deg til næringsdrivende der du bor, og om du må registrere deg.",
          "Hvordan inntekten din beskattes, og hvilke regnskap du må føre. Stripe-rapportene og siden «Bestillinger» hjelper deg med det.",
          "Om du må legge på MVA, GST eller salgsskatt, fra hvilket beløp og for hvilke kjøpere.",
          "Om kjøperne må få en faktura eller kvittering i en bestemt form. «FAKTURAER TIL KJØPERE» på siden «Lommebok» lar Stripe utstede fakturaene for deg.",
          "Hvis du er under 18 år, snakker du først med en forelder eller verge. Om du kan ha en Stripe-konto eller drive virksomhet, avhenger av Stripes vilkår og lokal lov.",
        ],
      },
      {
        type: "note",
        text: "Dette er generell informasjon, ikke juridisk råd eller skatteråd, og reglene varierer fra land til land. Før du begynner å selge, spør skattemyndighetene eller en regnskapsfører der du bor, og ta vare på svaret skriftlig.",
      },
    ],
  },

  {
    section: "Konto",
    slug: "plans",
    title: "Planer: Free, Pro og Network",
    summary: "Start gratis og gå videre når du vokser.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Pris per måned", "Gratis, for alltid", planPrices("PRO"), planPrices("NETWORK")],
          ["Plattformgebyr på salg", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripes behandlingsgebyrer", "Betales til Stripe", "Betales til Stripe", "Betales til Stripe"],
          ["Butikkene dine", ...planCount("shops", "Ubegrenset")],
          ["Servere per butikk", ...planCount("serversPerShop", "Ubegrenset")],
          ["Synlige produkter per butikk", ...planCount("activeProductsPerShop", "Ubegrenset")],
          ["Teammedlemmer per butikk", ...planSeats("Bare eieren", "{n}, med roller")],
          ["Salgsdiagrammer", `${ANALYTICS_DAYS.BASIC} dager`, `${ANALYTICS_DAYS.PRO} dager`, `${ANALYTICS_DAYS.NETWORK} dager`],
          ["Produkter, betaling, levering via plugin, kuponger og kampanjekoder", "Ja", "Ja", "Ja"],
          ["Varianter, pakker og lager", ...planHas("advancedProducts", "Ja", "Nei")],
          ["Planlagte kampanjer og publisering", ...planHas("scheduledPromotions", "Ja", "Nei")],
          ["Avanserte kampanjekoder", ...planHas("advancedCoupons", "Ja", "Nei")],
          ["Premium-temaer", ...planHas("premiumThemes", "Ja", "Nei")],
          ...(DOMAINS ? [["Eget domene", DOMAINS_ON_BASIC ? "Ja" : "Nei", "Ja", "Ja"]] : []),
          ["Butikkwidgeter og avansert utseende", ...planHas("advancedAppearance", "Ja", "Nei")],
          ["Skjul «Powered by quickshop»", ...planHas("branding", "Ja", "Nei")],
          ["Avanserte rapporter, CSV-eksport og sikkerhetskopi av butikken", ...planHas("exports", "Ja", "Nei")],
          ["Egen CSS", ...planHas("customCss", "Ja", "Nei")],
          ["Teamroller", ...planHas("advancedRoles", "Ja", "Nei")],
          ["Skrivebeskyttet REST API", ...planHas("apiAccess", "Ja", "Nei")],
          ["Oversikt over alle butikker og servere", ...planHas("networkManagement", "Ja", "Nei")],
          ["Prioritert support", ...planHas("prioritySupport", "Ja", "Nei")],
        ],
      },
      {
        type: "p",
        text: "Ubegrenset betyr ingen grense i planen, innenfor rimelig bruk. Synlige produkter er de som ikke er skjult, en server er én intern adresse i servermodusene dine, og ventende invitasjoner regnes som teammedlemmer. Stripes behandlingsgebyrer er ikke en del av noen plan: Stripe trekker dem fra din egen Stripe-saldo.",
      },
      { type: "heading", text: "Hva hver plan inneholder" },
      {
        type: "p",
        text: `Med Free åpner du ${FREE_LIMITS.shops} butikk med ${FREE_LIMITS.serversPerShop} server og opptil ${FREE_LIMITS.activeProductsPerShop} synlige produkter. Du selger ranks, kits og nøkler som pluginen leverer, gir kampanjekoder med prosentrabatt, bruksgrense og sluttdato, bruker standardtemaene, en kunngjøringslinje og en community-widget, og ser ${ANALYTICS_DAYS.BASIC} dager med salgsdiagrammer. Alle planer har «Servere»-siden og en leveringstidslinje på hver bestilling, fra betalingen til serveren som utførte leveringen. Bare du styrer butikken.`,
      },
      {
        type: "p",
        text: `Pro er for voksende servere: opptil ${PRO_LIMITS.shops} butikker, ${PRO_LIMITS.serversPerShop} servere og ${PRO_LIMITS.activeProductsPerShop} synlige produkter per butikk, ${PRO_LIMITS.teamMembers} teammedlemmer per butikk, ${ANALYTICS_DAYS.PRO} dager med salgsdiagrammer og et plattformgebyr på ${PRO_FEE}. Pro legger til:`,
      },
      {
        type: "list",
        items: [
          "Varianter og pakker: selg VIP for 30, 90 og 365 dager som valg i ett produkt, sett sammen produkter i pakker og stopp salget ved lagerbeholdningen du angir.",
          "Planlagte kampanjer og publisering: en kampanje eller et nytt produkt starter og slutter på tidspunktene du velger.",
          "Avanserte kampanjekoder: et fast beløp i rabatt, en startdato, en minste handlekurv, koder som bare gjelder enkelte produkter eller kategorier, og en grense per spiller.",
          DOMAINS
            ? "Premium-temaer, eget domene, butikkwidgeter for et salgsmål og nylige kjøp, og avanserte innstillinger for utseendet."
            : "Premium-temaer, butikkwidgeter for et salgsmål og nylige kjøp, og avanserte innstillinger for utseendet.",
          "Avanserte rapporter, CSV-eksport av bestillingene og salget ditt, og en sikkerhetskopi av hele butikken.",
          "Innstillinger for merkevaren, for eksempel å skjule «Powered by quickshop» i butikken din.",
        ],
      },
      {
        type: "p",
        text: `Network er for nettverk med mange servere og stor stab: ingen plattformgebyr (${NETWORK_FEE}), ingen grense i planen for butikker, servere eller produkter, ${NETWORK_LIMITS.teamMembers} teammedlemmer per butikk og ${ANALYTICS_DAYS.NETWORK} dager med salgsdiagrammer. Network inneholder alt i Pro og legger til:`,
      },
      {
        type: "list",
        items: [
          "Teamroller, slik at supportpersonale kan håndtere bestillinger og leveringer uten å røre produkter eller utbetalinger.",
          "Et skrivebeskyttet REST API for dine egne verktøy og dashbord.",
          "Egen CSS oppå hvilket som helst tema.",
          "Én oversikt over alle butikkene og serverne dine.",
          "Prioritert support.",
        ],
      },
      {
        type: "p",
        text: "En administrator kan også gi en konto Pro eller Network, med eller uten sluttdato. Siden «Konto» viser da planen som tildelt og til når; du får den høyeste av planen du betaler for og den tildelte, og når tildelingen tar slutt, gjelder planen du betaler for igjen.",
      },
      {
        type: "p",
        text: "Du betaler for en betalt plan i PLN, EUR eller USD. Betalingen foreslår en valuta ut fra språket i nettleseren din, og du kan endre den; abonnementet og fakturaene for det blir i den valutaen. Stripes behandlingsgebyrer gjelder på alle planer, og et individuelt gebyr som er avtalt med deg, erstatter satsen til planen.",
      },
      {
        type: "p",
        text: "Betaling, utbetalinger, pluginen, servermoduser, kuponger, MOTD og Look-siden fungerer likt på alle planer. Ingen plan sletter bestillinger; diagramhistorikken begrenser bare hva diagrammene viser.",
      },
      { type: "heading", text: "Bytte plan" },
      {
        type: "p",
        text: "Åpne «Konto», deretter «Se planer» eller «Administrer plan». Fra Free åpner valget av Pro eller Network en Stripe-betaling som ber om en faktureringsadresse; firmanavn og skattenummer er valgfrie. Planen endres når betalingen er bekreftet, og fornyes hver måned til du sier den opp.",
      },
      {
        type: "p",
        text: "På en betalt plan åpner «Bytt til Pro» eller «Bytt til Network» en Stripe-side som før bekreftelsen viser et beløp forholdsmessig til resten av faktureringsperioden. Abonnementet beholder valutaen sin; for å betale i en annen sier du opp planen og starter en ny når den gamle er over.",
      },
      { type: "p", text: "«Bytt til Free» åpner faktureringssiden hos Stripe, der du sier opp planen. Planen gjelder ut den betalte perioden, og siden «Konto» viser til når." },
      { type: "p", text: "Hver betaling får en faktura, som du ser under «Fakturaer» på siden «Konto» med PDF. Se [Fakturaer og kvitteringer](#invoices)." },
      {
        type: "p",
        text: `Et bytte til en mindre plan sletter ingenting. Butikker, servere, produkter og teammedlemmer over de nye grensene fortsetter å fungere; du kan bare ikke legge til flere så lenge du er over en grense. Når du går tilbake til Free, har nytt salg et gebyr på ${FEE}, lengre salgsdiagrammer låses${DOMAINS && !DOMAINS_ON_BASIC ? ", egne domener slutter å åpne butikken, men forblir lagret" : ""}, butikker med et premium-tema går over til standardutseendet, og egen CSS slutter å gjelde. Planlagte kampanjer som du allerede har satt opp, fortsetter å kjøre.`,
      },
      { type: "note", text: "quickshop og quickpay deler en konto, så én plan dekker begge." },
    ],
  },
  {
    section: "Konto",
    slug: "api",
    title: "REST-API",
    summary: "Les bestillinger, produkter og salg fra dine egne verktøy.",
    blocks: [
      { type: "p", text: "Network-planen har en skrivebeskyttet REST-API for butikkene du eier. Bruk den til å mate en Discord-bot, et regneark eller ditt eget dashbord. Den endrer aldri noe i butikkene dine." },
      { type: "heading", text: "API-nøkler" },
      { type: "p", text: `Åpne «Konto» i dashbordet og finn «Network-API». Velg «Alle butikkene dine» eller én butikk, og klikk på «Ny API-nøkkel». Nøkkelen begynner med qsa_ og vises i sin helhet bare én gang, så kopier den med en gang. Du kan ha opptil ${MAX_API_KEYS} API-nøkler, se når hver av dem sist ble brukt, og tilbakekalle hvilken som helst av dem.` },
      { type: "note", text: "API-nøkler og pluginnøkler er adskilt. En pluginnøkkel fungerer aldri mot REST-API-en, og en API-nøkkel fungerer aldri i pluginen. Behandle API-nøkler som passord." },
      { type: "p", text: "Bare eieren av en butikk kan opprette en nøkkel for den. Butikker du bare hjelper til med som teammedlem, er ikke en del av API-en. Nøkkelen sjekker planen din ved hver forespørsel: hvis planen ikke lenger har API-tilgang, avvises forespørsler med 403 og koden plan_feature til du er tilbake på Network. Å tilbakekalle en nøkkel fungerer på alle planer." },
      { type: "heading", text: "Sende forespørsler" },
      { type: "p", text: "Send nøkkelen i headeren Authorization som Bearer-token. Hvert svar er JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endepunkt", "Hva det returnerer"],
        rows: [
          ["GET /api/v1/shops", "Butikkene nøkkelen kan lese, eldste først: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Bestillinger, nyeste først. limit (fra 1 til ${ORDER_PAGE_MAX}, standard ${ORDER_PAGE_DEFAULT}), cursor (next_cursor fra forrige side) og since (en ISO 8601-dato eller unix-sekunder; bestillinger opprettet på eller etter det tidspunktet).`],
          ["GET /api/v1/shops/{id}/products", `Alle produkter, også skjulte, i en fast rekkefølge. limit (fra 1 til ${ORDER_PAGE_MAX}, standard ${ORDER_PAGE_DEFAULT}) og cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Inntekter og antall bestillinger per UTC-døgn for de siste days dagene, i dag medregnet, uten refunderte bestillinger. days fra 1 til ${PLANS.NETWORK.analyticsDays}, standard 30.`],
        ],
      },
      { type: "p", text: "Bestillinger og produkter kommer i sider som { \"data\": [...], \"next_cursor\": \"...\" }. Send next_cursor tilbake som cursor for neste side; når den er null, finnes det ikke flere sider. Butikker kommer som { \"data\": [...] } og salg som ett objekt { \"data\": {...} }. Tidspunkter er unix-sekunder, salgsdager er datoer på formen YYYY-MM-DD, og beløp er vanlige tall." },
      {
        type: "list",
        items: [
          "En bestilling har id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed og created_at. Kjøpernes e-postadresser er aldri en del av API-en.",
          "Et produkt har id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at og updated_at.",
          "Salg har currency, days, revenue, orders og series, med én oppføring { day, revenue, orders } per dag.",
        ],
      },
      { type: "heading", text: "Feil og grenser" },
      { type: "p", text: "En feil er JSON med error: true og en message, og de fleste feil har også en code." },
      {
        type: "table",
        columns: ["Status", "Betydning"],
        rows: [
          ["400", "En parameter er ugyldig (koden bad_request), for eksempel en verdi for cursor, since eller days. Meldingen sier hvilken."],
          ["401", "Nøkkelen mangler, er feil, er tilbakekalt eller er ikke en API-nøkkel (koden unauthorized)."],
          ["403", "Planen din har ikke API-tilgang (koden plan_feature)."],
          ["404", "Ingen butikk med den id-en for denne nøkkelen (koden not_found): butikken er ikke din, eller nøkkelen gjelder en annen butikk."],
          ["429", `For mange forespørsler. Hver nøkkel kan sende ${API_REQUESTS_PER_MINUTE} forespørsler i minuttet; vent så mange sekunder som Retry-After sier.`],
        ],
      },
    ],
  },
  {
    section: "Konto",
    slug: "account",
    title: "Kontoen din",
    summary: "Innlogging, nøkler, dataeksport og sletting av kontoen.",
    blocks: [
      {
        type: "p",
        text: "Du logger inn med Discord; det finnes ikke noe passord. Siden «Konto» inneholder planen din, planfakturaene, dokumentene med gebyrer og kreditnotaene under «Fakturaer», API-nøklene under «API-nøkler», «Be om dataene dine» og «Slett konto».",
      },
      { type: "heading", text: "Fakturaer" },
      {
        type: "p",
        text: "«Fakturaer» lister de nyeste dokumentene dine, opptil 24 fakturaer og 24 kreditnotaer: planfakturaer med nummer, dato, sum og status («Betalt», «Forfalt», «Annullert» eller «Ubetalt»), de månedlige dokumentene under «PLATTFORMGEBYRER» og kreditnotaene under dem, hver med PDF. «Faktureringsopplysninger» åpner faktureringssiden hos Stripe, der du endrer navn eller firmanavn, adresse, skattenummer eller e-postadresse på senere dokumenter; firmanavn og skattenummer er valgfrie. Knappen vises når du allerede har en faktureringsprofil, altså etter den første betalingen for en plan eller det første dokumentet med gebyrer.",
      },
      { type: "heading", text: "Last ned dataene dine" },
      {
        type: "p",
        text: "«Send meg dataene mine» sender en fil til e-postadressen din fra Discord med alt som er lagret om kontoen din i quickshop og quickpay - butikker, produkter, bestillinger, servere, sider, salg og kjøp. Du kan be om det to ganger i timen.",
      },
      { type: "heading", text: "Slette kontoen" },
      {
        type: "p",
        text: "quickshop og quickpay deler en konto, så en sletting lukker begge og kan ikke angres. Neste side lister alt som må gjøres opp først, og ber deg skrive en frase for å bekrefte.",
      },
      {
        type: "list",
        items: [
          "Slett butikkene dine først. Det sletter bestillingene deres permanent, så last ned dataene dine før det.",
          "Si opp Pro- eller Network-planen og vent til abonnementet er over.",
          "Saker i quickpay, som utbetalinger fra Discord-servere, abonnementer for sider, åpne tvister og ventende utbetalingsforespørsler, gjør du opp i quickpay.",
        ],
      },
      {
        type: "p",
        text: "Dette slettes med en gang: innloggingen via Discord, alle sesjoner, plugin-API-nøklene, medlemskapene dine i andres butikker, invitasjoner sendt til deg, og navnet, e-postadressen, avataren og Discord-brukernavnet ditt. Uten navnet og e-postadressen din blir stående: salgsoppføringene i quickpay, som regnskapsreglene og reglene for tilbakeføringer krever. Selve Stripe-kontoen slettes ikke - den styrer du i Stripe. Å logge inn igjen senere oppretter en ny, tom konto.",
      },
    ],
  },
  {
    section: "Konto",
    slug: "legal",
    title: "Vilkår, personvern og cookies",
    summary: "Dokumenter og valg som gjelder deg og kjøperne dine.",
    blocks: [
      {
        type: "p",
        text: "Vilkårene, Vilkår for selgere, Databehandleravtalen, Personvernerklæringen og Cookie-erklæringen er publisert på polsk og engelsk. Å opprette en butikk, koble til Stripe og kjøpe en plan ber om at du godtar de gjeldende versjonene når de er endret.",
      },
      { type: "p", text: "Du er selgeren: kjøperne dine kjøper fra deg, og quickshop drifter betalingen på Stripe-kontoen din. Butikken sier dette til kjøperne ved siden av betalingsknappen." },
      {
        type: "p",
        text: "quickshop bruker nødvendige informasjonskapsler for at innloggingen skal fungere. Telling av besøk med Vercel Analytics slås på først etter at du klikker «Godta analyse»; «Avvis analyse» lar det stå av. Du kan endre valget når som helst med knappen «Cookie settings» på siden med Cookie-erklæringen.",
      },
      {
        type: "note",
        text: "quickshop er ikke et offisielt Minecraft-produkt og er ikke godkjent av eller tilknyttet Mojang eller Microsoft. Sørg for at det du selger, er i samsvar med Minecraft EULA og Mojangs retningslinjer for kommersiell bruk.",
      },
    ],
  },

  {
    section: "Hjelp",
    slug: "troubleshooting",
    title: "Feilsøking",
    summary: "Vanlige problemer og hva du kan gjøre med dem.",
    blocks: [
      { type: "heading", text: "En bestilling står som «Venter»" },
      {
        type: "list",
        items: [
          "Kjører serveren, og viser «Innstillinger» for butikken «Plugin tilkoblet»? Hvis ikke, sjekk shopId og apiKey og skriv /quickshop test, og på Velocity /quickshopv test.",
          "Åpne siden «Servere» for butikken: den viser hver server der pluginen henter bestillinger, når hver av dem sist meldte seg og hvilke bestillinger som venter på den. Selve bestillingssiden viser leveringshistorikken (sendt, levert, prøvd på nytt eller markert for hånd), den siste feilen en nyere pluginversjon meldte og, når det passer, «Prøv levering på nytt».",
          "I et nettverk: stemmer SERVER i bestillingen nøyaktig med serverInternalIp på en av backendene, med samme store og små bokstaver og samme port? En backend får bare bestillinger for sin egen adresse, så et avvik lar bestillingen stå som «Venter» uten en eneste linje i loggen. Å endre adressen til en modus flytter de ventende bestillingene for den, så sett også serverInternalIp til den nye adressen.",
          "Er deliverToOfflinePlayers satt til false mens kjøperen er offline? Bestillingen leveres når kjøperen kommer inn på serveren.",
          "Er bestillingen «Holdt tilbake»? En betaling i tvist venter på Stripe.",
          "Se i serverloggen. Pluginen skriver én gang i loggen at den hopper over en bestilling med et ugyldig brukernavn eller en som er for stor for API-et (kjør kommandoene selv, deretter «Marker som levert»). Bestillinger som holdes tilbake for kjøpere som er offline, havner bare i loggen med debug: true.",
          "Står det «LEVER FOR HÅND» på bestillingssiden? Bestillingen omfatter flere servere og ble lagret før bestillinger begynte å bli delt opp. Kjør kommandoene på de riktige serverne, deretter «Marker som levert».",
        ],
      },
      { type: "heading", text: "Meldinger spillerne ser" },
      { type: "p", text: "Spillerne ser meldingene på språket til butikken. Nedenfor er de i den norske versjonen." },
      {
        type: "table",
        columns: ["Melding", "Hvorfor", "Hva du gjør"],
        rows: [
          ["Denne butikken har ikke åpnet ennå", "Butikken har ikke noe tema ennå.", "Installer et tema i den."],
          ["Denne butikken kan ikke ta imot betalinger ennå", "Stripe er ikke koblet til eller er ikke klar.", "Fullfør Stripe på siden «Lommebok»."],
          ["Minste ordreverdi er ...", "Summen etter kampanjekoder er lavere enn Stripes minimum for valutaen.", "Legg til varer. Gratis varer fungerer med en kode på 100 % eller en kupong."],
          [
            "Denne bestillingen er lavere enn den minste betalingen butikken kan ta imot",
            "Etter omregning til utbetalingsvalutaen er summen lavere enn minimum for den valutaen.",
            "Legg til varer eller sett butikkens priser i utbetalingsvalutaen.",
          ],
          ["Denne butikken er stengt", "En kupong fra en butikk der eieren har slettet kontoen eller er i ferd med å slette den.", "Ingenting å gjøre; butikken leverer ikke lenger ting."],
          ["Ikke lenger tilgjengelig og fjernet fra handlekurven din", "Produktet ble skjult eller slettet etter at siden ble lastet.", "Ingenting; resten kan fortsatt kjøpes."],
          ["Skriv inn brukernavnet ditt i spillet: 3 til 16 bokstaver, tall eller understreker", "Brukernavnet er ikke et Java Edition-navn.", "Bruk det nøyaktige Minecraft-brukernavnet."],
          ["Den koden er ikke gyldig / Den koden er brukt opp", "Feil kode, eller ingen bruk igjen.", "Sjekk den på siden «Rabattkoder»."],
          ["Du har allerede en åpen kasse med denne koden", "En bruk holdes av for en betaling som ikke er fullført.", "Fullfør den eller vent i omtrent 30 minutter."],
          ["Den kupongkoden er ikke gyldig / Denne kupongen er allerede løst inn", "Feil kode, eller den er brukt tidligere.", "Sjekk den på siden «Kuponger»."],
          ["Kunne ikke starte kassen", "Stripe avviste betalingen.", "Prøv igjen eller sjekk Stripe-kontoen din."],
          ["Too many requests (alltid på engelsk)", "For mange forsøk i løpet av et minutt.", "Vent et minutt."],
        ],
      },
      { type: "heading", text: "Meldinger du ser" },
      {
        type: "table",
        columns: ["Melding", "Hva du gjør"],
        rows: [
          [
            "«Couldn't connect. Check your shopId and apiKey.» (i spillet)",
            "Kopier begge på nytt fra «Innstillinger». En slettet nøkkel, eller en butikknøkkel brukt for en annen butikk, fungerer heller ikke. Hvis begge er riktige, svarte quickshop med en feil: prøv igjen litt senere.",
          ],
          ["«quickshop is rate limiting this shop right now. Try again in ...» (i spillet)", "Mer enn 20 tester i minuttet for denne butikken. Vent så lenge som oppgitt."],
          ["«Ingen plugin har koblet til ennå»", "Ingen plugin har koblet seg til quickshop for denne butikken ennå. Sjekk konfigurasjonen, last inn på nytt, og test deretter."],
          ["«... includes up to ... stores. ... raises the limit.»", "Planens grense for antall butikker. Butikkene dine fortsetter å fungere; slett en butikk du ikke trenger lenger, eller gå over til en større plan under «Konto»."],
          ["«Dagens valutakurs kunne ikke lastes, så ingenting ble endret»", "Å lagre en ny valuta krever en kurs. Prøv igjen om noen minutter."],
          ["«... have an open Stripe dispute / are not delivered yet / are still open»", "Butikken kan ikke slettes ennå. Se [Butikkinnstillinger](#shop-settings)."],
          ["«Dette temaet følger med planene Pro og Network»", "Premium-temaer krever Pro eller Network på kontoen til eieren av butikken."],
          ["«Bare butikkeieren kan endre temaet»", "Be eieren installere det."],
          ["«You can keep at most 10 credentials»", "Slett en nøkkel du ikke bruker, på siden «Konto»."],
        ],
      },
      { type: "p", text: "Laster ingenting? Statussiden viser om quickshop, API-et og egne domener fungerer: https://status.kotelek.dev" },
      { type: "p", text: "Fungerer det fortsatt ikke? Spør på quickshop-Discorden: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
