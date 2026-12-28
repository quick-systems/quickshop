// Swedish documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Swedish versions show them.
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

export const CURRENCY_NAMES_SV = Object.freeze({
  PLN: "polsk zloty",
  EUR: "euro",
  USD: "amerikansk dollar",
  GBP: "brittiskt pund",
  CAD: "kanadensisk dollar",
  AUD: "australisk dollar",
  CHF: "schweizisk franc",
  SEK: "svensk krona",
  NOK: "norsk krona",
  DKK: "dansk krona",
  CZK: "tjeckisk koruna",
  BRL: "brasiliansk real",
  JPY: "japansk yen",
});

export const LANGUAGE_NAMES_SV = Object.freeze({
  en: "engelska",
  pl: "polska",
  de: "tyska",
  fr: "franska",
  es: "spanska",
  it: "italienska",
  pt: "portugisiska (Brasilien)",
  nl: "nederländska",
  sv: "svenska",
  nb: "norska",
  da: "danska",
  fi: "finska",
  cs: "tjeckiska",
  sk: "slovakiska",
  hu: "ungerska",
  ro: "rumänska",
  tr: "turkiska",
  uk: "ukrainska",
  ja: "japanska",
});

export const VARIABLE_DESCRIPTIONS_SV = Object.freeze({
  player: "Köparens Minecraft-namn",
  product: "Namnet på den här produkten",
  price: "Priset för en enhet i din butik, före rabattkoder",
  currency: "Din butiks valutakod",
  shop: "Din butiks namn",
  order_id: "Beställningens ID, praktiskt i loggar och när du hjälper köpare",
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
const currencyName = (currency) => CURRENCY_NAMES_SV[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_SV[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("sv-SE");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("sv-SE")} till ${max.toLocaleString("sv-SE")}`];
});

const CUSTOM_DOMAIN = {
  section: "Försäljning",
  slug: "custom-domain",
  title: "Egen domän",
  summary: "Öppna din butik på en egen domän, till exempel shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Din butik kan ligga på en domän du äger, till exempel shop.example.com, i stället för på en quickshop-länk. Betalning, plugin och leverans fungerar likadant. Efter betalningen hos Stripe kommer köparna tillbaka till din domän, och quickshop-länken fortsätter att fungera.",
    },
    { type: "heading", text: "Konfiguration" },
    {
      type: "steps",
      items: [
        "Öppna ”Inställningar” för butiken, hitta ”Egen domän”, skriv in domänen och klicka på ”Lägg till domän”. Panelen visar var du hanterar DNS för domänen, till exempel i Cloudflare.",
        DOMAIN_CONNECT
          ? "Om panelen erbjuder ”Anslut med Cloudflare”, klicka på den, logga in på Cloudflare om det behövs och godkänn ändringen. Cloudflare lägger till båda posterna med inställningen ”DNS only” och skickar dig tillbaka till ”Inställningar”, där DNS kontrolleras av sig självt. Annars, eller om du föredrar det, klicka på ”Lägg till poster för hand”."
          : "Logga in där du hanterar DNS för domänen (hos registratorn, i Cloudflare, OVH och så vidare).",
        `${DOMAIN_CONNECT ? "För att lägga till posterna för hand, skapa" : "Skapa"} varje post exakt som i tabellen i panelen: typ, namn, värde och, i Cloudflare, ”Proxy status” satt till ”DNS only”.`,
        "Vänta några minuter och klicka på ”Kontrollera DNS”. När båda kontrollerna går igenom får domänen statusen ”Live”.",
        "Öppna domänen. Det första besöket kan ta några sekunder, eftersom HTTPS-certifikatet utfärdas då.",
      ],
    },
    { type: "heading", text: "Poster" },
    {
      type: "table",
      columns: ["Din domän", "Post", "Värde", "Proxy"],
      rows: [
        ["Underdomän, t.ex. shop.example.com", "CNAME med namnet shop", PROXY_HOST, "DNS only"],
        ["Rotdomän, t.ex. example.com", "A-post med namnet @", "IP-adressen som visas i panelen", "DNS only"],
        ["Alla", "TXT med namnet _quickshop.shop (eller _quickshop för rotdomänen)", "quickshop-verify= och koden som visas i panelen", "Ingen proxy"],
      ],
    },
    {
      type: "p",
      text: "TXT-posten bekräftar att domänen är din och knyter den till den här butiken, så att ingen annan kan ansluta den. Ta inte bort den. Du anger namnen relativt din domän, som de flesta DNS-leverantörer vill ha dem: shop, @ eller _quickshop.shop. Om din leverantör kräver hela namnet, till exempel _quickshop.shop.example.com, använd det grå namnet som visas i panelen under varje post.",
    },
    {
      type: "note",
      text: "I Cloudflare måste CNAME- eller A-posten ha ”DNS only” (grått moln), aldrig ”Proxied” (orange moln). Det orange molnet döljer quickshops adress, så ”Kontrollera DNS” går inte igenom och domänen får inget HTTPS-certifikat. Panelen skriver ”DNS only” vid varje post som har en proxyväxel.",
    },
    {
      type: "note",
      text: `En underdomän är enklast. Hos de flesta leverantörer kan en rotdomän inte ha en CNAME-post, så den använder en A-post. ALIAS, ANAME eller CNAME flattening på rotdomänen, som pekar på ${PROXY_HOST}, fungerar också. En butik kan använda din domän (example.com) eller en underdomän till den (shop.example.com), inte en djupare som a.shop.example.com.`,
    },
    { type: "heading", text: "Hur lång tid det tar" },
    {
      type: "p",
      text: "De flesta leverantörer publicerar nya poster inom några minuter, vissa inom några timmar, och i sällsynta fall tar det upp till 48 timmar. ”Kontrollera DNS” kontrollerar posterna på nytt varje gång, så om en kontroll inte går igenom ännu, klicka på den igen senare. En ändrad post kan ligga kvar i cachen lika länge som dess gamla TTL, så under konfigurationen hjälper en TTL på 300 sekunder.",
    },
    { type: "heading", text: "Planer och team" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Egen domän fungerar i alla planer."
        : "Egen domän ingår i planerna Pro och Network. Om butikens ägare går tillbaka till Free slutar domänen att öppna butiken, men den sparas och fungerar igen så snart ägaren har Pro eller Network.",
    },
    { type: "p", text: "Bara butikens ägare kan lägga till, ansluta, kontrollera eller ta bort domänen. Inloggning, panel och juridiska dokument öppnas alltid på själva quickshop." },
    { type: "heading", text: "Ta bort domänen" },
    { type: "p", text: "Klicka på ”Ta bort” i ”Inställningar”. Butiken slutar direkt att fungera på den domänen; ta sedan bort posterna hos din DNS-leverantör." },
    { type: "heading", text: "Felsökning" },
    {
      type: "table",
      columns: ["Det du ser", "Lösning"],
      rows: [
        ["”Not pointing to quickshop yet: No CNAME record / No A record”", "Posten saknas eller är inte publicerad ännu. Kontrollera namnet och vänta några minuter."],
        ["”Via Cloudflare-proxy”", "Posten har ”Proxied” (orange moln). Redigera den i Cloudflare och sätt ”Proxy status” till ”DNS only” (grått moln)."],
        ["”Pekar någon annanstans”", "CNAME- eller A-posten har ett annat värde. Ändra den till värdet från panelen."],
        ["”En annan post är i vägen”", "En extra A-post eller en AAAA-post (IPv6) pekar någon annanstans, så en del besökare når inte butiken. Ta bort posten som meddelandet anger."],
        ["”Ägandets TXT-post hittades inte ännu”", "Skapa TXT-posten med namnet och värdet från panelen och vänta sedan några minuter."],
        ["”Ägandets TXT-post har ett annat värde”", "Kopiera värdet från panelen igen, utan citattecken och mellanslag."],
        [
          "”Den här domänen är ansluten till en annan quickshop-butik”",
          "Någon har lagt till den tidigare. Om domänen är din, lägg till den visade TXT-posten, ta bort alla andra quickshop-verify= TXT-poster med samma namn, vänta några minuter och lägg till domänen igen: den flyttas till din butik.",
        ],
        ["”Rotdomäner är inte tillgängliga ännu”", "Använd en underdomän, till exempel shop.example.com."],
        [
          "Certifikat- eller integritetsvarning i webbläsaren",
          "Vänta en minut och ladda om sidan; certifikatet utfärdas vid det första besöket. Om varningen finns kvar, klicka på ”Kontrollera DNS”: domänen måste ha statusen ”Live”.",
        ],
        ["En vanlig sida ”Hittades inte” på domänen", "Domänen har inte statusen ”Live”: den är inte verifierad ännu, butiken är inte öppen ännu, eller ägaren har varken Pro eller Network."],
      ],
    },
  ],
};

export const DOCS_SV = [
  {
    section: "Kom igång",
    slug: "introduction",
    title: "Introduktion",
    summary: "Vad quickshop är och hur försäljningen fungerar.",
    blocks: [
      {
        type: "p",
        text: "Med quickshop säljer du föremål på din spelserver - rangordningar, nycklar, kit och allt annat - och de levereras automatiskt i samma stund som spelaren har betalat. I dag stöds Minecraft Java Edition-servrar på Spigot och Paper från 1.8.8, Folia från 1.20.1 samt nätverken BungeeCord, Waterfall och Velocity. Fler spel kommer senare. Detaljer finns i artikeln [Plattformar som stöds](#platforms).",
      },
      {
        type: "p",
        text: "Det hela består av tre delar. I panelen skapar du butiker, produkter och betalningar. I butiken handlar spelarna. Pluginet quickshop på din server tar emot betalda beställningar och kör deras kommandon i konsolen.",
      },
      {
        type: "p",
        text: "Pengarna stannar hos dig. Betalningar skapas på ditt eget Stripe-konto, quickshop håller aldrig ditt saldo, och Stripe betalar ut pengarna till ditt bankkonto enligt sitt vanliga schema. Börja gratis och byt till Pro eller Network när du behöver lägre avgift eller fler butiker.",
      },
      {
        type: "note",
        text: "Du behöver ett Discord-konto för att logga in, ett Stripe-konto som kan ta emot betalningar i ditt land och en Minecraft-server där du kan installera plugin. Panelen finns även på svenska; knappnamn står här inom citattecken.",
      },
      {
        type: "p",
        text: "Är du ny här? Läs [Skapa en butik](#create-a-shop), [Anslut Stripe](#connect-stripe) och [Checklista före lansering](#go-live) i den ordningen. [Felsökning](#troubleshooting) samlar de vanligaste meddelandena och säger vad du ska göra åt dem.",
      },
    ],
  },
  {
    section: "Kom igång",
    slug: "create-a-shop",
    title: "Skapa en butik",
    summary: "Du öppnar din första butik på en minut.",
    blocks: [
      { type: "p", text: "Logga in via Discord, öppna panelen och klicka på ”Ny butik”. Guiden frågar om fem saker och visar en liveförhandsvisning av butiken bredvid:" },
      {
        type: "table",
        columns: ["Steg", "Vad du väljer"],
        rows: [
          ["”Name”", `Namnet som visas i butikens huvud, högst ${MAX_SHOP_NAME} tecken.`],
          ["”Spel”", "Minecraft. Fler spel kommer senare."],
          ["”Valuta”", "Valutan som spelarna betalar i. Du sätter produktpriserna i den, och Stripe tar betalt i den. Se [Valutor och språk](#currencies-languages)."],
          [
            "”Språk”",
            "Språket för butiken, varukorgen, meddelandena och Stripe-betalningen. Från början är det webbläsarens språk, och om du väljer en valuta som PLN eller JPY föreslås ett passande språk tills du själv väljer ett.",
          ],
          ["”Granska”", "Kontrollera allt och klicka på ”Skapa butik”. ”Redigera” tar dig tillbaka till valfritt steg."],
        ],
      },
      { type: "p", text: "Namn, valuta och språk kan du ändra senare i butikens ”Inställningar”." },
      { type: "heading", text: "Efter skapandet" },
      {
        type: "p",
        text: "Du hamnar på butikens sida. Där ser du den totala intjäningen, ett försäljningsdiagram, intäkterna för de senaste 24 timmarna, 7 och 30 dagarna samt rutnätet ”Hantera”: ”Produkter”, ”Serverlägen”, ”Rabattkoder”, ”Vouchers”, ”Beställningar”, ”Team”, ”MOTD” och ”Inställningar”. ”Redigera” öppnar inställningarna och ”Visa” öppnar butiken i en ny flik.",
      },
      {
        type: "note",
        text: "En ny butik är inte öppen ännu. Dess sida svarar ”not found” och betalningar avvisas tills du har installerat ett tema. Bannern ”Välj ett tema” leder dig dit. Se [Checklista före lansering](#go-live).",
      },
      { type: "heading", text: "Hur många butiker" },
      {
        type: "p",
        text: `Free rymmer ${SHOP_LIMIT} egen butik, Pro upp till ${PRO_LIMITS.shops} och Network har ingen gräns i planen, inom rimlig användning. Butiker som andra har delat med dig räknas inte. Vanligtvis har man en butik per server eller nätverk. Butiker du redan har fortsätter att fungera efter ett byte till en mindre plan; du kan bara inte öppna en ny.`,
      },
      {
        type: "p",
        text: "Om quickshop ber dig godkänna aktuella dokument, läs de dokument som nämns, kryssa i rutan och fortsätt. Att bläddra, exportera data och ta bort kontot kräver aldrig det.",
      },
    ],
  },
  {
    section: "Kom igång",
    slug: "connect-stripe",
    title: "Anslut Stripe",
    summary: "Ställ in betalningar innan du börjar sälja.",
    blocks: [
      {
        type: "p",
        text: "Öppna ”Plånbok” i panelens meny och klicka på ”Anslut Stripe”. Stripe ber på sina egna sidor om uppgifter om företaget och bankkontot och skickar sedan tillbaka dig. Utan det kan du inte sälja något, eftersom betalningarna går direkt till ditt konto.",
      },
      {
        type: "table",
        columns: ["Status", "Vad den betyder"],
        rows: [
          ["”Inte ansluten”", "Du har inget Stripe-konto ännu. Klicka på ”Anslut Stripe”."],
          ["”Installationen är inte klar”", "Stripe behöver fler uppgifter. Klicka på ”Slutför Stripe-installationen”; sidan visar hur många punkter Stripe väntar på."],
          [
            "”Under granskning”",
            "Uppgifterna är skickade och Stripe granskar dem. Det tar oftast högst en dag och du behöver inte göra något. Ett konto i testläge kan stanna här tills du växlar det till livesläge.",
          ],
          ["”Ansluten”", "Du kan sälja. Sidan visar ditt land och din utbetalningsvaluta."],
        ],
      },
      {
        type: "p",
        text: "Listan under statusen följer ”Företagsuppgifter inskickade”, ”Kortbetalningar aktiverade” och ”Utbetalningar till din bank aktiverade”. ”Stripe-dashboard” öppnar ditt Stripe-konto, där du ser betalningar, återbetalningar, tvister och utbetalningar. När du har anslutit kontot slår växeln ”FAKTUROR TILL KÖPARE” längre ned på Stripe-fakturor för din försäljning (se [Fakturor och kvitton](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop ser aldrig kortuppgifter eller Stripes API-nycklar. Ett Stripe-konto räcker för alla dina butiker. Butiker som du bara hjälper till att driva som teammedlem tar emot betalningar på ägarens Stripe-konto, inte på ditt.",
      },
    ],
  },
  {
    section: "Kom igång",
    slug: "go-live",
    title: "Checklista före lansering",
    summary: "Allt butiken behöver innan spelarna börjar köpa.",
    blocks: [
      {
        type: "steps",
        items: [
          "Sidan ”Plånbok” visar Stripe som ”Ansluten”.",
          "Butiken har ett tema. Öppna ”Teman”, välj ett tema och installera det i butiken - det är just det som öppnar butiken.",
          "Det finns minst en produkt med kommandon och ”Visa i butiken” påslaget.",
          "Pluginet är installerat, butikens ID och API-nyckeln finns i dess konfiguration, och /quickshop test svarar ”Connected to the API successfully.”",
          "Butikens ”Inställningar” visar ”Pluginet är anslutet” under ”ANSLUTA DIN SERVER”.",
          "Gör en testleverans: skapa en kupong, lös in den i butiken med ditt eget namn och se hur kommandona körs. Det kostar ingenting, och i ”Beställningar” dyker den upp som en gratisbeställning.",
        ],
      },
      {
        type: "p",
        text: "Dela sedan länken från knappen ”Visa” på butikens sida: https://quickshop.kotelek.dev/shop/<ditt butiks-ID>. Länkförhandsvisningar på Discord och andra ställen visar din logotyp och ditt butiksnamn.",
      },
    ],
  },

  {
    section: "Din butik",
    slug: "shop-settings",
    title: "Butiksinställningar",
    summary: "Varje alternativ på sidan ”Inställningar”.",
    blocks: [
      {
        type: "p",
        text: "Öppna butiken och klicka på ”Inställningar” (eller ”Redigera”). Ändringarna samlas i fältet längst ned på skärmen: ”Spara ändringar” (eller Ctrl+S / Cmd+S) sparar dem, ”Förkasta” kastar dem, och om du lämnar sidan med osparade ändringar får du en fråga.",
      },
      {
        type: "table",
        columns: ["Alternativ", "Vad det gör", "Gränser"],
        rows: [
          ["”Butikens namn”", "Visas i butikens huvud och i länkförhandsvisningar.", `Högst ${MAX_SHOP_NAME} tecken.`],
          ["”Logotyp”", "Visas i butikens huvud och i länkförhandsvisningar.", "PNG, JPG, WEBP eller GIF, högst 2 MB."],
          ["”Valuta”", "Valutan som spelarna betalar i. När du sparar en ny valuta räknas priserna på alla produkter om, detaljer nedan.", `En av ${CURRENCIES.length} valutor som stöds.`],
          [
            "”Butikens språk”",
            "På det här språket ser spelarna butiken, varukorgen och Stripe-betalningen. Produktnamn och beskrivningar förblir som du skrev dem.",
            `Ett av ${LOCALES.length} språk som stöds.`,
          ],
          [
            "”Nätverksadress”",
            "Den publika adressen som spelarna ansluter till, till exempel play.example.net. Butiken visar då antalet spelare online och knappen ”Kopiera IP”. Lämna fältet tomt för att dölja båda.",
            `Högst ${MAX_NETWORK_ADDRESS} tecken.`,
          ],
        ],
      },
      { type: "heading", text: "Byta valuta" },
      {
        type: "p",
        text: "Att spara en ny valuta kräver bekräftelse och räknar sedan om priserna på alla produkter och de ursprungliga (överstrukna) priserna efter dagens kurs, avrundat till hela cent (till hela yen för JPY). Spelarna ser de nya priserna direkt. Äldre beställningar behåller sin valuta. Procentuella rabattkoder behöver inga ändringar. Även priser på alternativ, fasta kampanjpriser, koder med fast belopp, minimibelopp för varukorgen och månadsmålet räknas om.",
      },
      {
        type: "note",
        text: "Om dagens kurs inte går att hämta sparas ingenting, och panelen visar ”Today's exchange rate could not be loaded, so nothing was changed.” Försök igen om några minuter.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "Panelen ”TEMA” visar det installerade temat. Om temat har fler än en färgpalett kan ägaren byta palett här, och butiken använder de nya färgerna direkt. ”Byt tema” öppnar temabutiken och ”Anpassa utseendet” öppnar butikens Look-sida. Se [Teman](#themes) och [Look](#look).",
      },
      { type: "heading", text: "Ansluta din server" },
      {
        type: "p",
        text: "Det här avsnittet leder dig genom pluginets konfiguration: ”Skapa en nyckel för den här butiken”, ”Kopiera ID”, att klistra in båda värdena i pluginets konfiguration och kommandot /quickshop test. Statusen under ändras när pluginet har anslutit till quickshop. Se [Installera pluginet](#install-plugin).",
      },
      { type: "heading", text: "Ta bort butiken" },
      {
        type: "p",
        text: "Bara ägaren ser ”FARLIG ZON”. ”Ta bort butik” tar permanent bort butiken tillsammans med produkter, serverlägen, rabattkoder, kuponger, beställningar och uppladdade bilder. Vill du behålla beställningshistoriken, använd först ”Begär dina data” på sidan ”Konto”. Borttagningen avvisas när:",
      },
      {
        type: "list",
        items: [
          "en beställning har en öppen tvist hos Stripe - vänta tills Stripe har stängt den;",
          "en beställning från de senaste 120 dagarna, betald eller gratis, varken är levererad eller återbetald - leverera den först, markera den som levererad eller återbetala den;",
          "en Stripe-betalning i den här butiken fortfarande är öppen eller väntar på en fördröjd betalning, till exempel en banköverföring - vänta tills den har betalats eller löpt ut (betalningar löper ut efter cirka 30 minuter).",
        ],
      },
    ],
  },
  {
    section: "Din butik",
    slug: "currencies-languages",
    title: "Valutor och språk",
    summary: "Vad spelarna betalar i och på vilket språk de läser.",
    blocks: [
      { type: "heading", text: "Valutor" },
      {
        type: "p",
        text: `En butik har en valuta: ${CURRENCY_LIST}. Spelarna betalar alltid i den - butiken har ingen valutaväxlare. Om den skiljer sig från valutan för dina utbetalningar växlar Stripe om den.`,
      },
      {
        type: "p",
        text: "Varje betald beställning måste efter rabattkoder uppgå till minst Stripes minimum för valutan. Varukorgen visar minimibeloppet så länge summan är lägre, och betalningen svarar ”Minsta ordervärde är ...” med beloppet. En gratisbeställning (kod på 100 % eller kupong) har inget minimum. Priset på en produkt ryms inom intervallen i tabellen.",
      },
      {
        type: "table",
        columns: ["Valuta", "Minsta betalda beställning", "Pris för en produkt"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY har inga decimaler: priserna anges i hela yen.",
          "Om du får dina Stripe-utbetalningar i en annan valuta växlar Stripe om summan, och den måste också uppfylla den valutans minimum (till exempel 2.00 PLN eller 15.00 CZK). En för låg summa ger meddelandet ”Den här beställningen är lägre än den minsta betalning butiken kan ta emot. Lägg till fler varor.” Med priser i utbetalningsvalutan undviker du det.",
        ],
      },
      { type: "heading", text: "Språk" },
      { type: "p", text: `Butiken talar det språk som är inställt i ”Inställningar”: ${LANGUAGE_LIST}. Spelarna kan inte ändra det.` },
      {
        type: "p",
        text: "Det som översätts är knappar, varukorg, meddelanden och fel samt Stripes betalningssida (för ukrainska väljer Stripe själv språk). Det som inte översätts är allt du skriver själv (butiksnamn, produkter, serverlägen, MOTD), bekräftelsemejl och länkförhandsvisningar. De juridiska dokumenten finns på engelska och polska; övriga språk länkar till den engelska versionen.",
      },
    ],
  },
  {
    section: "Din butik",
    slug: "team",
    title: "Bjud in personer till butiken",
    summary: "Låt ditt team sköta butiken utan att dela inloggning.",
    blocks: [
      {
        type: "p",
        text: `Öppna butiken och klicka på ”Team” (i butikens meny eller i rutnätet ”Hantera”) för att bjuda in någon som hjälper till. Du bjuder in via e-postadress eller Discord-användarnamn - det med @ som man loggar in med, inte visningsnamnet. Teamplatserna följer butiksägarens plan: inga på Free, upp till ${PRO_LIMITS.teamMembers} personer per butik på Pro och ${NETWORK_LIMITS.teamMembers} på Network, väntande inbjudningar inräknade. Den som redan är med i teamet stannar kvar efter ett byte till en mindre plan.`,
      },
      {
        type: "steps",
        items: [
          "Öppna butiken och sedan ”Team”.",
          "Skriv in en e-postadress eller ett Discord-användarnamn och klicka på ”Bjud in”.",
          "Den inbjudna får ett mejl med en länk. Om det inte finns någon adress att skicka mejl till hamnar länken i ditt urklipp och du skickar den själv. ”Väntande inbjudningar” visar varje länk med en kopieringsknapp.",
          "Personen loggar in via Discord och accepterar inbjudan. Butiken dyker då upp i personens panel med märkningen ”Delad med dig”.",
        ],
      },
      {
        type: "p",
        text: "En inbjudan fungerar bara för den person den gäller: en e-postinbjudan för Discord-kontot med den e-postadressen, en inbjudan via användarnamn för kontot med det Discord-användarnamnet. Den gäller i 7 dagar, tills den används eller återkallas. Du kan skicka upp till 20 inbjudningar per timme.",
      },
      {
        type: "p",
        text: "På Pro hanterar alla i teamet hela butiken: produkter, serverlägen, rabattkoder, kuponger, MOTD, beställningar och återbetalningar. På Network ger du varje person en roll som avgör vad den får göra, till exempel supportpersonal som hanterar beställningar och leveranser men inte produkter. En API-nyckel som en teammedlem skapar fungerar också för den här butiken, så medlemmen kan köra pluginet på sin egen server.",
      },
      {
        type: "note",
        text: "Bara du, ägaren, kan ta bort butiken, ändra dess tema, palett eller Look, markera beställningar som levererade för hand samt bjuda in och ta bort personer - din plan, dina övriga butiker och dina Stripe-utbetalningar förblir dina. När du tar bort någon på sidan ”Team” upphör personens åtkomst direkt, inklusive personens API-nycklar till den här butiken. En teammedlem kan också lämna butiken själv.",
      },
      { type: "heading", text: "När en inbjudan avvisas" },
      {
        type: "table",
        columns: ["Meddelande", "Vad du gör"],
        rows: [
          ["”This invitation was sent to ...”", "Personen är inloggad på ett annat Discord-konto. Personen får logga in på det inbjudna kontot."],
          ["”Sign out and sign in with Discord again ...”", "quickshop kunde inte läsa personens aktuella Discord-användarnamn. En ny inloggning uppdaterar det."],
          ["”Fler än ett konto matchar det här Discord-användarnamnet”", "Bjud in personen via e-postadress."],
          ["”Den här inbjudan är inte längre giltig”", "Inbjudan har löpt ut, använts eller återkallats. Skicka en ny."],
        ],
      },
    ],
  },
  {
    section: "Din butik",
    slug: "motd",
    title: "Dagens meddelande (MOTD)",
    summary: "Nyheter och länkar högst upp i butiken.",
    blocks: [
      {
        type: "p",
        text: "Öppna butiken och klicka på ”MOTD”. Slå på ”Visa i min butik”, fyll i de fält du behöver och spara (Ctrl+S / Cmd+S). Förhandsvisningen visar meddelandet på dator och mobil. Inget visas när växeln är av eller alla fält är tomma.",
      },
      {
        type: "table",
        columns: ["Fält", "Vad det är", "Gräns"],
        rows: [
          ["”Markering”", "En kort rad på bannern med en ton: ”Info”, ”Lyckat”, ”Varning” eller ”Fara”.", `${MOTD_LIMITS.highlight} tecken`],
          ["”Rubrik”", "En rubrik på en rad.", `${MOTD_LIMITS.title} tecken`],
          [
            "”MEDDELANDE”",
            "Huvudtexten. Stöder **fetstil**, *kursiv*, [etikett](https://example.com) och radbrytningar; allt annat visas som vanlig text.",
            `${MOTD_LIMITS.body} tecken`,
          ],
          ["”MEDDELANDE”", "En mindre notis, till exempel tider för underhåll. Stöder fetstil, kursiv och länkar.", `${MOTD_LIMITS.notice} tecken`],
          ["”Länkar”", "Knappar, till exempel Discord eller Villkor.", `Upp till ${MOTD_LIMITS.links}, etiketter på högst ${MOTD_LIMITS.linkLabel} tecken`],
        ],
      },
      { type: "note", text: "Bara https://-länkar godtas, utan användarnamn och lösenord i adressen. Var MOTD visas på sidan beror på temat." },
    ],
  },

  {
    section: "Försäljning",
    slug: "add-products",
    title: "Lägg till produkter",
    summary: "Skapa de föremål som spelarna kan köpa.",
    blocks: [
      { type: "p", text: `Öppna ”Produkter” i butiken och klicka på ”Lägg till en produkt”. En produkt behöver ett namn, ett pris och oftast kommandon som levererar den. Free visar upp till ${FREE_LIMITS.activeProductsPerShop} produkter i en butik och Pro upp till ${PRO_LIMITS.activeProductsPerShop}; Network har ingen gräns i planen. Dolda produkter räknas inte.` },
      {
        type: "table",
        columns: ["Fält", "Vad det gör", "Gränser"],
        rows: [
          ["”Name”", "Det spelaren ser, t.ex. ”VIP-rang”.", `Obligatoriskt, högst ${PRODUCT_LIMITS.name} tecken.`],
          ["”Beskrivning”", "Visas under namnet i butiken. Radbrytningar bevaras.", `Valfritt, högst ${PRODUCT_LIMITS.description} tecken.`],
          ["”Produktbild”", "Visas bredvid produkten i butiken.", "Valfritt. PNG, JPG, WEBP eller GIF, högst 2 MB."],
          [
            "”Serverläge”",
            "Visas när butiken har serverlägen. Beställningarna går till servern för det läget. Som standard ”Inget särskilt läge, visas under Alla”.",
            "Se [Server- och nätverkslägen](#server-modes).",
          ],
          ["”Kommandon”", "Konsolkommandon som levererar köpet. Se [Kommandon och variabler](#commands).", `Upp till ${PRODUCT_LIMITS.commands} kommandon, sammanlagt ${PRODUCT_LIMITS.action} tecken.`],
          [
            "”Pris”",
            "Priset för en enhet i butikens valuta. Skriv decimaler med punkt, t.ex. 9.99; JPY tar hela yen. Formuläret varnar när en enhet kostar mindre än den minsta betalda beställningen.",
            "Från den minsta enheten till ungefär 100 000 amerikanska dollar i din valuta, se [Valutor och språk](#currencies-languages).",
          ],
          ["”Ordinarie pris”", "Visas bredvid priset, överstruket, vid en kampanj.", "Valfritt, måste vara högre än priset."],
          [
            "”Gräns per beställning”",
            "Det största antalet av den här produkten i en beställning. Skriv 1 för rangordningar som en spelare bara behöver en gång.",
            `Valfritt, från 1 till ${PRODUCT_LIMITS.maxPerOrder}. Ett tomt fält tillåter 64.`,
          ],
          ["”Visa i butiken”", "Avstängt döljer produkten: spelarna kan varken se eller köpa den, men dess kuponger fungerar fortfarande.", "Påslaget som standard."],
        ],
      },
      { type: "p", text: "En produkt utan kommandon går att sälja, men dess leverans gör ingenting på servern - använd det bara för saker du levererar själv." },
      { type: "heading", text: "Hantera produkter" },
      {
        type: "list",
        items: [
          "Sidan ”Produkter” visar varje produkt med pris, kampanjpris, första kommandot och märkena ”Dold” och ”Max” (gräns per beställning). Sökfältet hittar produkter på namn eller kommando.",
          "”Redigera” öppnar formuläret. ”Duplicera” högst upp i formuläret öppnar en kopia med ifyllda fält och tillägget ” (kopia)” i namnet; kopian skapas först när du sparar.",
          "En prisändring syns direkt i butiken. En spelare som redan har varan i varukorgen betalar det nya priset på Stripes sida.",
          "Att dölja eller ta bort en produkt tar bort den från försäljning direkt. En spelare som har den i varukorgen ser ”Inte längre tillgängligt och borttaget ur din varukorg” och kan betala för resten.",
          "När du tar bort en produkt tas även dess kuponger bort. Redan lagda beställningar finns kvar, och de som inte är levererade levereras fortfarande med de kommandon de köptes med.",
        ],
      },
    ],
  },
  {
    section: "Försäljning",
    slug: "import",
    title: "Import från Tebex eller CraftingStore",
    summary: "Flytta kategorier och paket på några minuter.",
    blocks: [
      {
        type: "p",
        text: "Flyttar du från Tebex eller CraftingStore? Öppna ”Produkter” i butiken och klicka på ”Importera”. quickshop läser din katalog med din nyckel, visar vad den hittade och kopierar de valda paketen till butiken som dolda produkter.",
      },
      {
        type: "steps",
        items: [
          "Välj Tebex eller CraftingStore och klistra in nyckeln. I Tebex är det ”Public token” i skaparpanelen, under ”Developers”, ”API keys”. I CraftingStore är det token för en av dina servrar, under ”Servers” i dess panel.",
          "Klicka på ”Ladda paket”. Listan visar namn, pris, beskrivning och bild för varje paket, grupperade efter kategori, tillsammans med det som quickshop inte kan kopiera.",
          "Markera de paket du vill ha och klicka på ”Importera”. Paket med samma namn som en produkt som redan finns i butiken är avmarkerade från början.",
          "Nästa sida visar vad varje produkt fortfarande behöver. Öppna var och en, lägg till kommandon, kontrollera priset och slå på ”Visa i butiken”.",
        ],
      },
      { type: "heading", text: "Vad som kopieras" },
      {
        type: "table",
        columns: ["I din gamla butik", "I quickshop"],
        rows: [
          ["Paketets namn", `Produktens namn, högst ${PRODUCT_LIMITS.name} tecken.`],
          ["Pris", "Samma tal. Det räknas inte om om den gamla butiken använde en annan valuta, så kontrollera det."],
          ["Beskrivning", `Vanlig text utan formatering (radbrytningar och punktlistor bevaras), högst ${PRODUCT_LIMITS.description} tecken.`],
          ["Bild", "Kopieras till quickshop när Tebex eller CraftingStore hostar den själva och den är en PNG, JPG, WEBP eller GIF på högst 2 MB."],
          [
            "Kategori",
            "Ett serverläge med samma namn (högst 40 tecken) och utan intern adress, så vilken server som helst kan leverera det. En underkategori blir läget ”Kategori / Underkategori”, och ett befintligt läge med samma namn återanvänds. En butik kan ha upp till 30 lägen; produkter utöver gränsen hamnar utan läge. Stäng av alternativet för att importera utan lägen.",
          ],
          ["Avstängd kvantitet (Tebex)", "En gräns per beställning på 1."],
        ],
      },
      { type: "heading", text: "Vad du fyller i för hand" },
      {
        type: "list",
        items: [
          "Kommandon. Varken Tebex eller CraftingStore lämnar ut paketens kommandon till andra program, så varje produkt kommer utan dem. Se [Kommandon och variabler](#commands); köparens namn är {player}.",
          "Prenumerationer. quickshop säljer engångsköp, så Tebex-paket som bara går att få som prenumeration importeras inte; paket som säljs på båda sätten kommer som engångsköp.",
          "Gratispaket, paket utan pris och priser utanför din butiks intervall importeras inte. Dela ut gratisföremål med en kupong eller en rabattkod på 100 %.",
          "Alternativ, variabler, gränser per spelare, kampanjer och rabatter kopieras inte.",
          "Bilder som hostas någon annanstans kopieras inte. Ladda upp dem i produktformuläret.",
          "Paket från Tebex dynamiska kategorier, som Tebex inte visar för andra program, importeras inte.",
        ],
      },
      {
        type: "note",
        text: `Nyckeln används bara för den här importen. quickshop sparar eller loggar den inte och ändrar ingenting i din gamla butik. Importerade produkter är dolda tills du slår på ”Visa i butiken”, så spelarna ser aldrig en produkt utan kommandon. Upp till ${MAX_IMPORT_PACKAGES} paket per import.`,
      },
    ],
  },
  {
    section: "Försäljning",
    slug: "commands",
    title: "Kommandon och variabler",
    summary: "Vad som körs på servern när en beställning levereras.",
    blocks: [
      {
        type: "p",
        text: `En produkt har upp till ${PRODUCT_LIMITS.commands} konsolkommandon. De körs uppifrån och ned i serverns konsol, en gång per köpt enhet: en varukorg med 3 lådnycklar kör nyckelkommandot 3 gånger. Utelämna snedstrecket i början - redigeraren markerar det och föreslår att du tar bort det.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variabler" },
      { type: "p", text: "Skriv { i ett kommando eller öppna ”Variabler” för att infoga en variabel. Under varje kommando visar redigeraren hur det körs med exempelvärden." },
      {
        type: "table",
        columns: ["Variabel", "Ersätts med", "Exempel"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_SV[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} fylls i av pluginet på din server; {{player}} och %player% fungerar också. De övriga fyller quickshop i när beställningen läggs, så de fungerar med alla versioner av pluginet. {price} har två decimaler (för JPY inga). Allt annat inom klammerparenteser skickas exakt som du skriver det, och redigeraren varnar för det.",
      },
      { type: "heading", text: "Mallar" },
      {
        type: "p",
        text: "Mallar (”Färdiga kommandon”) infogar ett färdigt kommando med den del du oftast ändrar markerad, så du bara behöver börja skriva. De kräver pluginet som anges bredvid dem på din server. Namnen är desamma som i panelen.",
      },
      {
        type: "table",
        columns: ["Mall", "Plugin", "Kommando"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Genvägar i redigeraren" },
      {
        type: "list",
        items: [
          "Enter lägger till ett nytt kommando under och delar raden vid markören. Backsteg i ett tomt kommando tar bort det.",
          "Alt+uppil och Alt+nedpil flyttar ett kommando; pilknapparna gör samma sak.",
          "Att klistra in flera rader skapar ett kommando per rad.",
          "Ctrl+Enter eller Cmd+Enter sparar produkten.",
          "Tabbtecken och andra styrtecken avvisas.",
        ],
      },
      { type: "note", text: "Kommandona kopieras till varje beställning i samma stund som den läggs. Att redigera produkten senare ändrar inte beställningar som redan väntar på leverans." },
    ],
  },
  {
    section: "Försäljning",
    slug: "promo-codes",
    title: "Rabattkoder",
    summary: "Ge rabatt med koder.",
    blocks: [
      { type: "p", text: "Öppna ”Rabattkoder” i butiken. Fyll i ”Kod”, ”Rabatt %” och, om du vill, ”Max användningar”, och skapa sedan koden. Den fungerar direkt i butiken." },
      {
        type: "table",
        columns: ["Fält", "Regler"],
        rows: [
          ["”Kod”", `Högst ${MAX_CODE_LENGTH} tecken, inga mellanslag, unik i butiken. Sparas med versaler; spelarna kan skriva den med valfria bokstäver.`],
          ["”Rabatt %”", "Ett heltal från 1 till 100."],
          ["”Max användningar”", `Tomt betyder ingen gräns, annars från 1 till ${MAX_USES}. En användning räknas när en betalning med koden startar och återgår om den betalningen löper ut obetald.`],
        ],
      },
      {
        type: "p",
        text: "Varje kod har statusen ”Aktiv” eller ”Slutanvänd” och en förbrukningsstapel. ”Redigera” ändrar rabatten och gränsen för användningar; när du tar bort en kod slutar den fungera direkt. En kod kan ha ett slutdatum; har den inget, ta bort den när kampanjen är över.",
      },
      { type: "heading", text: "I kassan" },
      {
        type: "list",
        items: [
          "Spelarna skriver koden i fältet ”Kampanjkod (valfritt)” i varukorgen. Rabatten visas på Stripes betalningssida.",
          "Procentsatsen dras från varje produkt i varukorgen, avrundad per enhet. Med Pro och Network kan en kod också dra av ett fast belopp eller bara gälla vissa produkter eller kategorier.",
          "En kod på 100 % gör beställningen gratis: den hoppar över Stripe, har inget minimum och går direkt till leverans.",
          "I övriga fall måste summan efter rabatt fortfarande nå den minsta betalda beställningen för din valuta.",
        ],
      },
      { type: "heading", text: "Koder med begränsat antal användningar" },
      {
        type: "p",
        text: "När en spelare startar en betalning med koden hålls en användning reserverad för spelaren i cirka 30 minuter, så koden används aldrig fler gånger än gränsen tillåter. En övergiven betalning ger tillbaka användningen när Stripe låter den löpa ut. För en kod med gräns kan en köpare, som känns igen på sin nätverksadress, starta en betalning med koden per halvtimme (två för koder med minst 20 användningar), betald eller inte; nästa försök ser ”Du har redan en öppen kassa med den här koden. Slutför den eller försök igen senare.” Betalningar med en kod med gräns erbjuder bara metoder som bekräftas direkt, inte överföringar eller kuponger som tar flera dagar att göra upp.",
      },
      { type: "note", text: "Därför kan en kod med 1 användning se förbrukad ut i högst en halvtimme när någon sitter kvar på Stripes sida utan att betala." },
    ],
  },
  {
    section: "Försäljning",
    slug: "vouchers",
    title: "Kuponger",
    summary: "Engångskoder som ger en produkt gratis.",
    blocks: [
      { type: "p", text: "En kupong är en engångskod som ger en enhet av en produkt gratis. Den passar för tävlingar, event och när du hjälper spelare." },
      {
        type: "steps",
        items: [
          "Öppna ”Vouchers” i butiken. Butiken måste ha minst en produkt.",
          "Välj ”Produkt” och ”Hur många”, upp till 50 åt gången, och klicka på ”Skapa”.",
          "Kopiera koden eller alla nya koder på en gång och dela ut dem. Koderna ser ut så här: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Spelarna löser in dem i din butik: ”Lös in en kupong”, sedan koden och användarnamnet i spelet. Ingen betalning behövs. quickshop sparar en gratisbeställning, och pluginet levererar den som vilken annan som helst och kör produktens kommandon en gång.",
      },
      {
        type: "list",
        items: [
          "Varje kod fungerar en gång. Listan visar ”Redo” eller ”Inlöst” och av vem; filtrera efter ”Alla”, ”Ej inlöst” eller ”Inlöst”.",
          "Kuponger fungerar även för dolda produkter, så belöningar kan stanna utanför butiken.",
          "När du tar bort en kupong slutar den fungera direkt. När du tar bort en produkt tas dess kuponger bort.",
          "Butiken måste vara öppen (den behöver ett tema) för att kuponger ska kunna lösas in.",
        ],
      },
    ],
  },
  {
    section: "Försäljning",
    slug: "storefront",
    title: "Din butiks sida",
    summary: "Vad spelarna ser och gör i butiken.",
    blocks: [
      {
        type: "p",
        text: `Din butik finns på adressen /shop/<ditt butiks-ID>${DOMAINS ? " och kan också ligga på din egen domän (se [Egen domän](#custom-domain))" : ""}. Layouten beror på temat. Sektionerna är sloganen, serveradressen med antal spelare, MOTD, produkterna (med navigering efter serverlägen om du använder dem) och toppköparna.`,
      },
      { type: "heading", text: "Köpa" },
      {
        type: "steps",
        items: [
          "Spelaren lägger produkter i varukorgen. Knappen + stannar vid gränsen per beställning för den produkten.",
          "I varukorgen skriver spelaren sitt spelnamn och, om hen har en, en rabattkod, och klickar sedan på ”Till kassan”.",
          "Spelaren betalar på Stripes betalningssida, på din butiks språk och i din butiks valuta, med de [betalningsmetoder](#payment-methods) som Stripe erbjuder.",
          "Tillbaka i butiken ser spelaren ”Klart i kassan. Dina föremål levereras i spelet när betalningen har bekräftats.” Beställningen sparas när Stripe bekräftar betalningen, även om spelaren stänger fliken, och quickshop skickar köparen ett bekräftelsemejl med en länk till Stripes kvitto (och till fakturan när ”FAKTUROR TILL KÖPARE” är påslaget).",
          "Pluginet levererar köpet på din server, oftast på några sekunder. Se [Hur leveransen fungerar](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Spelnamnet måste vara 3 till 16 bokstäver, siffror eller understreck - som namnen i Java Edition. Butiken kontrollerar det före betalningen eller inlösen av en kupong, på butikens språk; Bedrock-namn med mellanslag eller en punkt i början avvisas.",
          "Så länge varukorgens summa är lägre än den minsta betalda beställningen för din valuta säger kassan det.",
          "En beställning kan innehålla upp till 20 olika produkter och upp till 64 av varje.",
          "Varukorgen sparas i spelarens webbläsare, så den finns kvar när sidan laddas om.",
          "När du använder serverlägen kan en varukorg innehålla produkter från lägen med olika serveradresser. Beställningen delas då upp i en del per server, och varje servers plugin levererar bara sin egen del, så ställ in serverInternalIp på varje backend.",
          "Betalningar som bekräftas först efter flera dagar, till exempel autogiro, levereras när Stripe bekräftar dem.",
        ],
      },
      { type: "heading", text: "Toppköpare" },
      {
        type: "p",
        text: "Sektionen ”Toppköpare” visar de fem spelare som har spenderat mest i butiken, med deras skins och summor i butikens valuta. Återbetalda beställningar och beställningar som betalats i en valuta som butiken inte längre använder räknas inte. Om sektionen visas beror på temat.",
      },
      { type: "heading", text: "Det finstilta" },
      {
        type: "p",
        text: "Sidfoten i varje butik innehåller meningen ”quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” (på engelska, i den lydelse Mojang kräver) och länkar till villkor, integritetspolicy och cookiepolicy. Vid betalningsknappen får spelaren veta att hen köper av dig, butikens ägare, och att quickshop sköter betalningen.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Försäljning",
    slug: "themes",
    title: "Teman",
    summary: "Ändra hur din butik ser ut.",
    blocks: [
      {
        type: "p",
        text: "Öppna ”Teman” i panelens meny för att bläddra i temabutiken. Sök på namn, upphovsperson, beskrivning eller tagg, filtrera efter ”Alla”, ”Gratis”, ”Premium”, ”Används” eller en tagg och sortera efter ”Rekommenderade”, ”Namn A till Ö” eller ”Senaste version”.",
      },
      {
        type: "p",
        text: "Öppna ett tema för att se skärmbilder, en liveförhandsvisning och en jämförelse sida vid sida (”Jämför sida vid sida”). Under ”INSTALLERA I EN BUTIK” väljer du butik och, om temat har det, en färgpalett, och bekräftar sedan. Butiken ändras direkt; produkter, beställningar och inställningar förblir oförändrade.",
      },
      {
        type: "list",
        items: [
          "När du installerar det första temat öppnas en ny butik för spelarna.",
          "Bara butikens ägare kan installera ett tema eller byta palett. Teammedlemmar kan se förhandsvisningen men inte installera.",
          `En palett är en annan uppsättning färger för samma layout. Ett tema har en standardpalett och upp till ${MAX_PALETTES} till. Du byter palett när som helst i butikens ”Inställningar”.`,
          "Ett tema märkt ”Utgånget” fortsätter att fungera där det är installerat, men när du har bytt till ett annat går det inte att byta tillbaka.",
        ],
      },
      { type: "heading", text: "Premiumteman" },
      {
        type: "p",
        text: "Teman som är märkta ”Premium” i temabutiken, i dag Forge, Nebula, Obsidian, Prism och Realm, ingår i planerna Pro och Network på butiksägarens konto, betalda eller beviljade.",
      },
      {
        type: "list",
        items: [
          "Free-konton kan öppna dem, se liveförhandsvisningen och jämföra dem, men inte installera dem.",
          "Ingen plan låter dig använda ett premiumtema som utgångspunkt i ”Designa ditt eget”, och ett utkast som startats från ett sådant tema går inte att skicka in.",
          "Look fungerar på premiumteman precis som på alla andra.",
          "När ägarens betalda plan upphör behåller ägarens butiker premiumtemat men visar standardutseendet tills ägaren har Pro eller Network igen.",
          "Samma sak händer när ett beviljat Pro eller Network upphör.",
        ],
      },
      { type: "note", text: "En butik vars tema har tagits bort av upphovspersonen fortsätter också med standardutseendet. Du kan installera ett annat tema när som helst." },
    ],
  },
  {
    section: "Försäljning",
    slug: "look",
    title: "Utseende (Look)",
    summary: "Anpassa butiken efter dig på vilket tema som helst.",
    blocks: [
      {
        type: "p",
        text: "Öppna ”Utseende” i butikens meny eller ”Anpassa utseendet” i butikens ”Inställningar”. Look ändrar just den här butiken ovanpå temat, utan att du bygger ett eget tema, och fungerar med alla teman, även premium, i alla planer. Bara butikens ägare kan ändra det; teammedlemmar ser det bara i läsläge.",
      },
      {
        type: "list",
        items: [
          "”Färger”: temats paletter samt dina egna färger för accent och framhävning. Vid accenten ser du hur läsbar den är mot sidans bakgrund.",
          "”Typografi”: typsnitt för text och rubriker.",
          "”Sidhuvud”: huvudets stil, fast huvud och välkomstsektionens stil.",
          "”Produkter”: layout, antal kolumner, kortens stil, produktkort och prismärke.",
          "”Navigering och knappar”: kategorinavigering, knapparnas stil och form.",
          "”Avsnitt”: ordningen på butikens sektioner.",
          "”Sidfot och rörelse”: sidfotens stil och inträdesanimationer.",
        ],
      },
      {
        type: "p",
        text: "Förhandsvisningen bredvid inställningarna är din riktiga butik med dina produkter, på dator eller mobil. Ändringarna syns där direkt, och spelarna ser dem först när du klickar på ”Spara” (Ctrl+S). ”Temats standard” vid en inställning återställer värdet från temat; ”Återställ alla” rensar alla ändringar. Om du lämnar sidan med osparade ändringar får du en fråga.",
      },
      { type: "note", text: "Ditt Look finns kvar efter att du har bytt palett och efter en temauppdatering. Det gäller temat som butiken just nu använder, så när du byter tema, titta in i Look igen." },
    ],
  },
  {
    section: "Försäljning",
    slug: "theme-editor",
    title: "Designa ett eget tema",
    summary: "Bygg ett tema och skicka in det till temabutiken.",
    blocks: [
      {
        type: "p",
        text: "Klicka på ”Designa ditt eget” i temabutiken. Utkast ser bara du, och de ändrar aldrig en butik som är igång; du kan ha upp till 20. Börja från ”Tomt” eller från ett gratistema. Premiumteman kan inte vara utgångspunkt i någon plan, och ett utkast som startats från ett sådant tema går inte att skicka in.",
      },
      {
        type: "p",
        text: "Redigeraren grupperar alla alternativ: ”Detaljer” (namn, slug, beskrivning, version, taggar), ”Färger”, ”Paletter”, ”Typografi”, ”Layout” (huvud, välkomstsektion, produktlayout och kolumner, sektionsordning), ”Komponenter” (knappar, fält, kort, rundade hörn, rörelse), ”Responsivt” och ”Egen CSS”. Förhandsvisningen bredvid använder exempelprodukter i bredder för dator, surfplatta och mobil. Ändringar sparas av sig själva, Ctrl+S / Cmd+S sparar direkt, och ”Återställ till bas” går tillbaka till temat som utkastet startade från.",
      },
      { type: "heading", text: "Regler för egen CSS" },
      {
        type: "list",
        items: [
          "Varje selektor börjar med .qs-store och använder butikens egna klasser. Inga id, ingen * och ingen !important.",
          "Inte tillåtet: url(), @import, @font-face, position fixed eller sticky, content med citattecken och allt annat som laddar filer.",
          "@media är den enda @-regeln, med högst 4 frågor i en regel. @-regler får inte nästlas.",
          "Upp till 64 KB CSS. Fel skrivs ut under redigeraren tillsammans med vad som ska rättas.",
        ],
      },
      { type: "heading", text: "Så hamnar du i temabutiken" },
      {
        type: "p",
        text: "Ett utkast går inte att installera direkt i en butik. Anslut GitHub (”Anslut GitHub”) och klicka sedan på ”Skicka in för granskning”: quickshop öppnar en pull request till det publika arkivet quickshop-themes i ditt GitHub-namn. Temat går igenom ”Inskickat”, ”Under granskning”, ”Godkänt” och ”Publicerat”; ett avslag kommer med en anteckning och låser upp utkastet för ändringar. Efter publicering är det ett gratistema i butiken som alla, även du, kan installera. ”Uppdatera status” i ”Mina inskick” kontrollerar pull requesten; om du stänger den på GitHub dras inskickningen tillbaka.",
      },
      {
        type: "p",
        text: "För att ta bort ett tema, ta bort det bland utkasten eller använd ”Begär borttagning” i ”Mina inskick”. Ett publicerat tema försvinner direkt från temabutiken och tas bort efter att en administratör har bekräftat det; butiker som använder det går över till standardutseendet.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Plattformar som stöds",
    summary: "På vilka servrar, proxyservrar och versioner pluginet fungerar.",
    blocks: [
      {
        type: "p",
        text: "En enda JAR-fil för pluginet stöder alla plattformar som stöds. Den är byggd för Java 8, så den laddas både på gamla och nya servrar; bara Velocity-delen kräver Java 17. Bara Minecraft Java Edition stöds.",
      },
      {
        type: "table",
        columns: ["Plattform", "Versioner", "Var du installerar den"],
        rows: [
          ["Spigot och Paper samt deras forkar", "Minecraft 1.8.8 och senare", "På varje server som levererar beställningar."],
          ["Folia", "1.20.1 och senare", "På varje server som levererar beställningar. Pluginet upptäcker Folia själv och använder dess schemaläggare."],
          ["Velocity", "Byggd för Velocity API 3.4, Java 17", "Valfritt, på proxyn, för produkter vars kommandon är proxykommandon. Backend-servrarna behöver fortfarande pluginet."],
          ["BungeeCord och Waterfall", "Inget plugin på proxyn", "Inte på proxyn. Installera det på varje backend-server."],
        ],
      },
      {
        type: "p",
        text: "Butiken tar bara emot spelnamn från Java Edition: 3 till 16 bokstäver, siffror eller understreck. Namn med mellanslag eller en punkt i början, som Bedrock-spelare ofta har, avvisas.",
      },
      { type: "heading", text: "Nätverk med BungeeCord och Waterfall" },
      {
        type: "steps",
        items: [
          "Lämna proxyn som den är. Det finns ingen version av pluginet för BungeeCord eller Waterfall.",
          "Lägg samma JAR-fil i mappen plugins på varje backend-server som ska leverera beställningar, med samma shopId och API-nyckel på var och en.",
          "Lägg till ett serverläge i butiken för varje backend med dess interna adress, och sätt serverInternalIp på varje backend till den adressen.",
          "Tilldela varje produkt ett läge så att varje beställning körs på sin egen backend. Se [Server- och nätverkslägen](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Kommandona körs alltid i backend-serverns konsol. En belöning på alla nätverkets servrar kräver ett kommando som fungerar från backend, till exempel ett LuckPerms-kommando när LuckPerms delar data mellan dina backend-servrar.",
      },
      { type: "heading", text: "Nätverk med Velocity" },
      {
        type: "p",
        text: "Installera pluginet på varje backend, som ovan. Du kan också lägga samma JAR-fil på Velocity-proxyn för produkter vars kommandon är proxykommandon, och ge proxyn ett eget läge. Se [Installera pluginet](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Installera pluginet",
    summary: "Koppla din server till quickshop.",
    blocks: [
      {
        type: "p",
        text: "Pluginet körs på din server, frågar regelbundet quickshop efter betalda beställningar och kör deras kommandon. En enda JAR-fil fungerar på Spigot, Paper och deras forkar från Minecraft 1.8.8, på Folia från 1.20.1 och på Velocity-proxyn (byggd för Velocity API 3.4, Java 17). Med BungeeCord och Waterfall installerar du det på backend-servrarna, inte på proxyn (se [Plattformar som stöds](#platforms)). Du hämtar det med knappen ”Ladda ner” på butikens sida eller från pluginets utgåvor på GitHub.",
      },
      {
        type: "steps",
        items: [
          "Lägg JAR-filen i serverns mapp plugins och starta servern en gång så att den skapar plugins/quickshop/config.yml.",
          "Skapa en API-nyckel: ”Skapa en nyckel för den här butiken” på butikens sida ”Inställningar” (fungerar bara för den butiken) eller ”Ny nyckel” på sidan ”Konto” (fungerar för varje butik som du äger eller hjälper till att driva). Kopiera den direkt - den visas bara en gång.",
          "Kopiera butikens ID med knappen ”Kopiera ID” på samma sida ”Inställningar”.",
          "Klistra in båda i config.yml som shopId och apiKey.",
          "Skriv /quickshop reload eller starta om servern.",
          "Skriv /quickshop test. Svaret ”Connected to the API successfully.” betyder att allt är klart.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<den kopierade nyckeln>'" },
      {
        type: "p",
        text: "/quickshop test kräver behörigheten quickshop.test, som operatörer har som standard, och fungerar också från konsolen. ”Couldn't connect. Check your shopId and apiKey.” betyder att quickshop avvisade paret: nyckeln är fel eller borttagen, butikens ID har ett stavfel eller nyckeln hör till en annan butik. Samma meddelande kommer när quickshop svarar med ett fel, så om båda är rätt, försök igen lite senare. Fler än 20 tester per minut för en butik ger ”quickshop is rate limiting this shop right now.” med information om hur länge du ska vänta.",
      },
      {
        type: "p",
        text: "”Inställningar” och sidan ”Konto” visar när pluginet senast anslöt till quickshop: ”Plugin connected, last seen ...”, ”Last contact ...” (för mer än en dag sedan, så servern är nog avstängd) eller ”Inget plugin har anslutit ännu”. En nyckel märkt ”Aldrig använd” har aldrig nått quickshop.",
      },
      {
        type: "note",
        text: "Håll API-nyckeln hemlig. quickshop lagrar bara ett fingeravtryck av den, därför syns hela nyckeln bara en gång. Om du tappar bort den, ta bort den på sidan ”Konto” och skapa en ny.",
      },
      { type: "heading", text: "På Velocity-proxyn" },
      {
        type: "p",
        text: "Samma JAR-fil fungerar också på proxyn, för produkter vars kommandon är proxykommandon, till exempel lpv user {player} parent add vip för LuckPerms på Velocity. Backend-servrarna levererar fortfarande sina beställningar med JAR-filen i sin egen mapp plugins.",
      },
      {
        type: "steps",
        items: [
          "Lägg JAR-filen i proxyns mapp plugins och starta proxyn en gång så att den skapar plugins/quickshop/config.yml.",
          "Fyll i shopId och apiKey på samma sätt. Proxyn kan använda samma nyckel som backend-servrarna.",
          "Skriv /quickshopv reload och sedan /quickshopv test.",
        ],
      },
      { type: "p", text: "Proxyn kör varje kommando i sin egen konsol. När backend-servrarna också levererar beställningar, ge proxyn ett eget serverläge, se [Server- och nätverkslägen](#server-modes)." },
      {
        type: "note",
        text: "På Folia behöver du inte ställa in något extra: pluginet upptäcker Folia själv och använder dess regionschemaläggare. Folia kör varje konsolkommando i den globala regionen, så ett produktkommando som ändrar något hos en spelare måste själv hantera Folia.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Pluginets konfiguration",
    summary: "Varje alternativ i config.yml och varje kommando.",
    blocks: [
      {
        type: "p",
        text: "Konfigurationen ligger i plugins/quickshop/config.yml. Saknade eller felskrivna nycklar återgår till standardvärdena vid start och efter /quickshop reload, som också direkt tillämpar ett nytt kontrollintervall. På Velocity skriver pluginet aldrig över config.yml, så dina kommentarer finns kvar: en saknad eller felaktig nyckel loggas vid start och efter /quickshopv reload, och pluginet använder standardvärdet.",
      },
      {
        type: "table",
        columns: ["Nyckel", "Vad den gör", "Standard"],
        rows: [
          ["shopId", "Butiken som den här servern levererar beställningar för. Kopiera den från butikens ”Inställningar”.", "tom"],
          ["apiKey", "Butikens API-nyckel. Så länge någon av dem är tom frågar pluginet inte efter något.", "tom"],
          [
            "serverInternalIp",
            "Bara i nätverk: den interna adressen för den här serverns läge, exakt som i läget, t.ex. 10.0.0.5:25565, eller proxy på en Velocity-proxy som levererar beställningar. På en enskild server lämnar du den tom.",
            "tom",
          ],
          ["checkIntervalSeconds", "Hur ofta pluginet frågar efter nya beställningar, i sekunder.", "5, minst 3"],
          [
            "deliverToOfflinePlayers",
            "true levererar även när köparen är offline; false håller beställningen tills köparen är online: på Spigot, Paper och Folia på den här servern, på Velocity på valfri server i nätverket. Se [Hur leveransen fungerar](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true utropar köpet till alla, på Velocity till varje spelare i nätverket; false informerar bara köparen, och om köparen är offline ingen.", "true"],
          ["boughtMessage", "Raderna som skickas vid ett köp. %player% är köparen och %item% är produkten. En tom lista skickar ingenting.", "ett meddelande på 4 rader"],
          ["debug", "Fler detaljer i serverloggen.", "false"],
          ["update-check.enabled", "Letar efter en nyare utgåva av pluginet på GitHub. Resultaten går bara till konsolen.", "true"],
          ["update-check.interval-hours", "Timmar mellan kontrollerna; 0 kontrollerar bara vid start.", "24, i intervallet 1 till 720"],
          ["update-check.download", "Hämtar och kontrollerar dessutom en nyare JAR-fil till plugins/quickshop/updates/. Du byter ut den själv.", "false"],
        ],
      },
      { type: "heading", text: "Kommandon" },
      {
        type: "table",
        columns: ["Kommando", "Vad det gör", "Behörighet"],
        rows: [
          ["/quickshop help", "Listar kommandona. /qs är ett kortare alias för /quickshop.", "ingen"],
          ["/quickshop test", "Kontrollerar att shopId och apiKey utgör ett giltigt par.", "quickshop.test (operatörer)"],
          ["/quickshop reload", "Läser in config.yml på nytt.", "quickshop.reload (operatörer)"],
          ["/quickshopv help, test, reload", "Samma kommandon på Velocity-proxyn, så att de aldrig skymmer /quickshop på backend-servrarna. /qsv är ett kortare alias.", "samma behörigheter"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin ger båda behörigheterna. Velocity har inga operatörer, så ge dem där med ett behörighetsplugin, till exempel LuckPerms; proxyns konsol kan alltid köra de här kommandona. Pluginet ansluter alltid till https://quickshop.kotelek.dev; det finns ingen adress att ställa in. Den gamla nyckeln apiBaseUrl ignoreras, och Spigot, Paper och Folia tar dessutom bort den ur konfigurationen.",
      },
      { type: "heading", text: "Uppdateringar" },
      {
        type: "p",
        text: "När update-check.enabled är på frågar pluginet GitHub efter den senaste utgåvan av pluginet quickshop, hoppar över testutgåvor och skriver bara i konsolen när det finns en nyare. Ingenting ändras av sig självt.",
      },
      {
        type: "p",
        text: "Med update-check.download: true hämtar pluginet dessutom den nya JAR-filen till plugins/quickshop/updates/ och kontrollerar den: SHA-256 mot kontrollsumman som GitHub publicerar för utgåvan (hoppas över när utgåvan saknar en), storleken och att det är en riktig plugin-fil. Den byter aldrig ut den JAR-fil som körs. För att uppdatera, stoppa servern, byt ut JAR-filen i mappen plugins och starta servern igen.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Hur leveransen fungerar",
    summary: "Vad som händer efter ett köp.",
    blocks: [
      {
        type: "p",
        text: "När Stripe bekräftar betalningen sparar quickshop beställningen tillsammans med dess kommandon. Med några sekunders mellanrum (checkIntervalSeconds) frågar pluginet efter ej levererade beställningar, tar över var och en av dem (quickshop markerar den direkt som levererad, så ingen annan server tar den) och kör sedan dess kommandon i konsolen. En betald beställning når oftast spelet på några sekunder.",
      },
      {
        type: "list",
        items: [
          "Servern är avstängd när köpet görs: beställningen väntar hos quickshop och levereras nästa gång pluginet frågar.",
          "Köparen är offline: som standard levereras beställningen ändå. Se ”När köparen är offline” nedan.",
          "Varje kommando för varje produkt körs en gång per köpt enhet, ett i taget, högst 50 kommandon per servertick. Ett kommando som misslyckas loggas, och resten körs ändå.",
          "Efter köpet skickar pluginet boughtMessage till alla eller bara till köparen.",
          "På Velocity-proxyn körs beställningarna en efter en i proxyns konsol, och ett kommando som tar längre tid än 30 sekunder loggas innan nästa startar.",
          "En beställning vars spelnamn inte är ett giltigt Minecraft-namn körs aldrig och förblir ej levererad; den loggas en gång.",
          "Återbetalda beställningar levereras aldrig. En beställning med en öppen tvist hålls tillbaka tills Stripe har stängt tvisten.",
        ],
      },
      { type: "heading", text: "När köparen är offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, standardinställningen, kör kommandona även när köparen inte är online. Ett kommando som kräver en spelare i spelet, till exempel give, fungerar inte när spelaren är offline, så använd kommandon som fungerar för offlinespelare, till exempel LuckPerms-kommandon.",
          "Med false kontrollerar pluginet det före övertagandet: en beställning från en köpare som är offline stannar hos quickshop som ”Väntar” och kontrolleras vid de följande frågorna, och levereras när pluginet hittar den medan köparen är online.",
          "På Spigot, Paper och Folia betyder online på den här servern, så i ett nätverk måste köparen vara på den backend som levererar beställningen. På Velocity-proxyn betyder det på valfri server i nätverket.",
          "Inställningen är separat för varje server, i dess config.yml, och gäller varje beställning som servern levererar. Den går inte att ställa in för en enskild produkt.",
          "Om köparen lämnar spelet mellan övertagandet och kommandona väntar beställningen i pluginets leveransjournal, även om panelen redan visar ”Levererad”, och körs när köparen kommer tillbaka. När 256 sådana beställningar fyller journalen levereras de äldsta ändå, med en varning i konsolen.",
        ],
      },
      { type: "heading", text: "Övertas en gång" },
      {
        type: "p",
        text: "Varje övertagande har en token som pluginet skriver till plugins/quickshop/delivery-journal.json innan det frågar. Om svaret på övertagandet går förlorat på vägen tar pluginet över beställningen igen med samma token. Om servern kraschar mitt i en beställning fortsätter pluginet från det senast sparade kommandot, och kommandot som kördes vid kraschen körs inte igen: det står i serverloggen, så att du kan kontrollera det och köra det själv. En beställning vars journal försvinner efter övertagandet förblir markerad som levererad men körs inte, så håll plugins/quickshop på en disk som överlever en omstart. En annan server eller ett övertagande utan token får svaret att beställningen redan är levererad. Redigera inte journalen medan servern är igång.",
      },
      {
        type: "note",
        text: "Pluginet läser beställningar i sidor om högst 50 st och högst 512 KiB. En beställning som är för stor för en sida skrivs ut utan kommandon och tas aldrig över: kör dess kommandon själv och använd sedan ”Markera som levererad” i beställningen. Beställningarna efter den levereras som vanligt.",
      },
      { type: "p", text: "Beställningssidan i panelen visar ”Levererad” med klockslag eller ”Inte levererad”, servern som beställningen styrs till och de exakta kommandon den innehåller." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Server- och nätverkslägen",
    summary: "Styr beställningar i ett nätverk med BungeeCord, Waterfall eller Velocity.",
    blocks: [
      {
        type: "p",
        text: "Har du ett nätverk med flera backend-servrar - SkyBlock, BedWars och så vidare - bakom BungeeCord, Waterfall eller Velocity? Öppna ”Serverlägen” i butiken och lägg till ett läge för var och en: logotyp, ”Lägets namn” och ”Intern adress” för den backend-servern.",
      },
      {
        type: "steps",
        items: [
          "Lägg till ett läge per backend-server, vart och ett med sin interna adress, till exempel 10.0.0.5:25565.",
          "Installera pluginet på varje backend-server, med samma shopId.",
          "Sätt serverInternalIp i varje servers konfiguration till den serverns adress. Den måste stämma exakt med läget - samma text, samma versaler och gemener, samma port.",
          "Ge varje produkt ett ”Serverläge”.",
        ],
      },
      {
        type: "p",
        text: "Varje beställning styrs till adressen för sina produkters läge, och en backend kör bara beställningar som styrs till den. I butiken väljer spelarna ett läge och ser dess produkter; lägen utan produkter visas inte. En varukorg kan innehålla produkter från flera lägen; beställningen delas då upp i en del per server.",
      },
      {
        type: "p",
        text: "Om ett läge ändras under en betalning kan en betald beställning innehålla produkter för flera servrar. quickshop delar då upp den: varje server får bara kommandona för sina produkter, som en separat leverans, och beställningen får statusen ”Levererad” när varje del har levererats. Beställningssidan listar delarna under ”LEVERANSER”. Det fungerar med alla versioner av pluginet.",
      },
      { type: "heading", text: "Leverans på Velocity-proxyn" },
      {
        type: "p",
        text: "På Velocity kan pluginet också köras på själva proxyn, för produkter vars kommandon är proxykommandon, till exempel lpv user {player} parent add vip. Lägg till ett läge för proxyn med en intern adress, till exempel proxy, sätt serverInternalIp: 'proxy' i proxyns config.yml och ge varje produkt ett läge. Utan det kan proxyn ta över en beställning som är avsedd för en backend, och ett kommando som give finns inte i proxyns konsol.",
      },
      {
        type: "p",
        text: "Proxyn kör bara beställningar för sitt läge och beställningar utan läge, och räknar köparen som online när hen är på valfri server i nätverket. Backend-servrarna behåller sina lägen som ovan.",
      },
      { type: "heading", text: "Regler som är bra att känna till" },
      {
        type: "list",
        items: [
          "En produkt utan läge (”Inget särskilt läge, visas under Alla”) har ingen adress. Dess beställningar går till den backend som tar över dem först. I ett nätverk, ge varje produkt ett läge om den inte kan levereras av vilken server som helst.",
          "En backend med tom serverInternalIp kör varje beställning, även de som styrs till andra servrar. I ett nätverk, sätt den på varje backend.",
          "Ett läge utan intern adress fungerar som inget läge: dess beställningar levereras av vilken server som helst. Använd det för att gruppera produkter i butiken utan att styra beställningar.",
          "När du ändrar ett läges adress flyttas dess väntande beställningar till den nya adressen, och panelen anger hur många de var. Beställningar som pluginet redan har tagit över stannar där de kördes. Sätt också serverInternalIp på servern till den nya adressen. Om ett annat läge fortfarande använder den gamla adressen flyttas bara beställningar som uteslutande består av produkter från det läget.",
          "När du tar bort ett läge flyttas dess produkter till ”Alla”, utan läge.",
          "Upp till 30 lägen per butik, namn på högst 40 tecken, adresser på högst 100.",
        ],
      },
      { type: "note", text: "En enskild server behöver inget av detta - lämna ”Serverlägen” tomt och serverInternalIp tomt, så levereras varje beställning på den enda servern." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Antal spelare live",
    summary: "Visa hur många spelare som är online.",
    blocks: [
      {
        type: "p",
        text: "Ställ in ”Nätverksadress” i butikens ”Inställningar” - den publika adressen som spelarna ansluter till (i ett nätverk din proxy, till exempel play.dinserver.se). Butiken visar då hur många spelare som är online och knappen ”Kopiera IP”. Lämna fältet tomt för att dölja båda.",
      },
      {
        type: "p",
        text: "Antalet kommer från en publik statustjänst för Minecraft-servrar, cachas i ungefär en minut och uppdateras av sig självt medan sidan är öppen. När servern inte går att nå döljs antalet och bara adressen syns.",
      },
      { type: "note", text: "Det är den publika adressen, inte serverlägets interna adress." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "API-nycklar",
    summary: "Vad en nyckel kan och vilket API som ligger bakom pluginet.",
    blocks: [
      {
        type: "table",
        columns: ["Nyckel", "Var", "Fungerar för"],
        rows: [
          ["Butiksnyckel", "Butikens ”Inställningar”, ”Skapa en nyckel för den här butiken”", "Bara den butiken."],
          ["Kontonyckel", "”Konto”, ”Nycklar”, ”Ny nyckel”", "Varje butik som du äger eller hjälper till att driva, nu och i framtiden."],
        ],
      },
      {
        type: "list",
        items: [
          "Du kan ha upp till 10 nycklar och skapa upp till 10 per timme. En nyckel är 64 tecken lång; quickshop lagrar bara ett fingeravtryck av den och de 8 första tecknen, därför syns den i sin helhet bara en gång.",
          "Sidan ”Konto” listar varje nyckel med sitt omfång (”Alla dina butiker” eller ”Endast” och butikens namn) och datum för senaste användning. En nyckel som tas bort där slutar fungera direkt.",
          "En nyckel kan bara lista ej levererade beställningar, ta över dem, rapportera ett misslyckat kommando och testa anslutningen. Den kan inte ändra produkter, återbetala eller se utbetalningar.",
          "Åtkomsten kontrolleras vid varje förfrågan: nyckeln slutar fungera för en butik som du lämnar. Nycklar tas bort tillsammans med kontot, och butiksnycklar tillsammans med butiken.",
        ],
      },
      { type: "heading", text: "För egna verktyg" },
      { type: "p", text: "Pluginet använder fyra ändpunkter och du kan anropa dem också. Skicka nyckeln i rubriken x-api-key." },
      {
        type: "table",
        columns: ["Ändpunkt", "Vad den gör"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Kontrollerar nyckeln och butikens ID. Svarar med butikens namn."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Ej levererade, ej återbetalda beställningar utan tvist, äldst först: id, product, nickname, server och actions (kommandon). Valfritt limit (1 till 50), ip (bara beställningar för den adressen eller utan adress samt den här serverns del av beställningar för flera servrar) och cursor (next_cursor från föregående sida).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Tar över en beställning: JSON { shop_id, order_id, claim_token }. Svarar claimed: true, 409 already_delivered, refunded, disputed eller oversized, 404 Order not found eller 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "En beställning vars produkter går till flera servrar listas som en post per server, med ID <order id>~<part>; du tar över var och en som en vanlig beställning. Att ta över enbart beställningens ID avvisas med koden 409.",
      },
      {
        type: "p",
        text: "Fel: 400 för saknat eller felaktigt shop_id, order_id eller claim_token, 401 Missing API key eller Invalid API key, 404 No shop with that id for this key samt 429 med rubriken Retry-After (i sekunder) när butiken frågar för ofta: 20 tester, 180 beställningslistor och 300 övertaganden per minut, gemensamt för alla butikens servrar. Senaste användning och senaste kontakt ändras bara för förfrågningar som klarar kontrollen av nyckel och gräns.",
      },
      { type: "heading", text: "Rapporter från nyare pluginversioner" },
      { type: "p", text: "Nyare versioner av pluginet kan berätta lite mer för quickshop. Allt är valfritt: pluginversioner äldre än 1.10.0 skickar inget av detta och fungerar som förut. När pluginet hämtar beställningar kan det lägga till de här parametrarna, som quickshop sparar högst en gång per minut och server och visar på butikens sida ”Servrar”. Ett värde som quickshop inte kan läsa ignoreras, och förfrågan besvaras som vanligt." },
      {
        type: "table",
        columns: ["Parameter", "Värde"],
        rows: [
          ["players", `Spelare online, ett heltal upp till ${(100000).toLocaleString("sv-SE")}.`],
          ["max_players", `Antal spelarplatser, ett heltal upp till ${(100000).toLocaleString("sv-SE")}. Om players är högre ignoreras players.`],
          ["platform", "Servermjukvaran, till exempel Paper 1.21.4: upp till 40 bokstäver, siffror, mellanslag och . _ ( ) + / -"],
          ["version", "Pluginets version: upp till 32 bokstäver, siffror och . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail rapporterar att det misslyckades att köra en beställning: JSON { shop_id, order_id, claim_token, error }, där order_id kan vara en post <order id>~<part>. Med token från övertagandet av en beställning eller del går beställningen tillbaka till ej levererad med felet och körs inte igen förrän säljaren försöker leverera på nytt eller markerar den som levererad. Utan token förblir en beställning som ännu inte tagits över väntande, så pluginet försöker igen vid en senare hämtning. Säljaren ser felet på beställningens sida som ”SENASTE FEL” och i dess historik. Samma fel som rapporteras igen sparas bara en gång. Svaret är recorded: true eller false, 409 already_delivered, refunded eller disputed, eller 404 Order not found, och 120 rapporter per minut och butik tillåts." },
    ],
  },

  {
    section: "Beställningar och pengar",
    slug: "orders",
    title: "Beställningar",
    summary: "Följ varje försäljning från betalning till leverans.",
    blocks: [
      {
        type: "p",
        text: "Öppna ”Beställningar” i butiken för att se dess beställningar, nyaste först, eller ”Senaste beställningarna” på panelens startsida för alla dina butiker. 100 åt gången läses in; ”Ladda äldre beställningar” i slutet av listan hämtar nästa 100. Sök på produkt, spelare eller beställnings-ID och filtrera på status, bland de inlästa beställningarna. Brickorna räknar beställningarna i listan, och ”Behållna intäkter i den här listan” summerar de icke återbetalda, separat för varje valuta.",
      },
      {
        type: "table",
        columns: ["Status", "Betydelse"],
        rows: [
          ["”Väntar”", "Betald, väntar på att pluginet ska leverera den."],
          ["”Levererad”", "Pluginet har tagit över beställningen och kör dess kommandon i spelet."],
          ["”Misslyckad”", "Ett kommando misslyckades på servern. Åtgärda orsaken och använd sedan ”Försök leverera igen” eller markera beställningen som levererad."],
          ["”Pausad”", "Hållen tillbaka eftersom betalningen är i tvist. Pluginet levererar den inte förrän Stripe har stängt tvisten."],
          ["”Återbetald”", "Pengarna har gått tillbaka till köparen. Räknas inte in i summorna och levereras aldrig."],
        ],
      },
      {
        type: "p",
        text: "Beställningssidan visar spelnamnet, köparens e-postadress från Stripe, summan, tidpunkt för beställning och leverans, servern som beställningen styrs till, beställningens ID och leveranskommandona. Gratisbeställningar från en kod på 100 % eller en kupong har summan 0 och ingen e-postadress.",
      },
      { type: "heading", text: "Markera som levererad" },
      {
        type: "p",
        text: "Butikens ägare kan reglera en väntande beställning för hand: när du själv har levererat föremålen eller pluginet inte kan leverera den (för stor för pluginet, eller en beställning för flera servrar från före uppdelningen av beställningar). ”Markera som levererad” ber om bekräftelse och sparar sedan beställningen som ”Levererad för hand”, med datum och person. Pluginet kör den aldrig därefter, inte ens om den redan låg i dess kö, och beställningen hindrar inte längre att butiken tas bort. Det går inte att ångra, och återbetalda beställningar och beställningar med öppen tvist kan inte markeras så.",
      },
      { type: "note", text: "En beställning som har fastnat som ”Väntar” har ett eget avsnitt i [Felsökning](#troubleshooting)." },
    ],
  },
  {
    section: "Beställningar och pengar",
    slug: "refunds-disputes",
    title: "Återbetalningar och tvister",
    summary: "Betala tillbaka pengar och hantera chargebacks.",
    blocks: [
      {
        type: "p",
        text: "På beställningssidan återbetalar ”Återbetala beställningen” hela beloppet till köparen från ditt Stripe-konto, och quickshop betalar tillbaka sin avgift på det beloppet till dig. Det går inte att ångra. En ej levererad beställning levereras aldrig mer; föremål som redan har levererats i spelet tas inte bort automatiskt, så ta bort dem själv om det behövs.",
      },
      {
        type: "list",
        items: [
          "En full återbetalning gjord i Stripes panel markerar också beställningen som återbetald här, men betalar inte tillbaka plattformens avgift; återbetala från quickshop för att få tillbaka avgiften. En delåterbetalning gjord i Stripe lämnar beställningen oförändrad.",
          "Efter en full återbetalning får köparen ett mejl om att pengarna är på väg tillbaka. När betalningen har en faktura får varje återbetalning en kreditfaktura, även delåterbetalningar och sådana som görs i Stripes panel, och mejlet länkar till den.",
          "Gratisbeställningar har ingen betalning, så det finns inget att återbetala.",
          "Om Stripe vägrar återbetalas ingenting, och meddelandet anger orsaken, till exempel en tvist om betalningen eller för lågt Stripe-saldo.",
          "Teammedlemmar kan återbetala beställningar i butiker som de hjälper till att driva.",
        ],
      },
      { type: "heading", text: "Tvister" },
      {
        type: "p",
        text: "När en köpare bestrider betalningen hos sin bank får beställningen statusen ”Tvistad” och, om den inte redan har levererats, hålls den tillbaka så att inget levereras medan pengarna är i tvist. Svara i Stripes panel före Stripes tidsfrist. Om du vinner, eller tvisten stängs som en förfrågan, släpps den tillbakahållna beställningen och levereras; om du förlorar räknas beställningen som återbetald. En levererad beställning förblir levererad i båda fallen.",
      },
      { type: "note", text: "Du är säljare av allt som din butik säljer, så du hanterar återbetalningar och chargebacks själv, på ditt eget Stripe-konto." },
    ],
  },
  {
    section: "Beställningar och pengar",
    slug: "fees-and-payouts",
    title: "Avgifter och utbetalningar",
    summary: "Vad du betalar och hur du får pengarna.",
    blocks: [
      {
        type: "p",
        text: `Att öppna en butik är gratis. quickshop tar ut en plattformsavgift på varje försäljning, beroende på butiksägarens plan: ${FEE} i Free, ${PRO_FEE} i Pro och ${PLANS.NETWORK.feePercent === 0 ? "ingen" : NETWORK_FEE} i Network. Stripe lägger till sin egen avgift för behandling, som dras från ditt Stripe-saldo. Sidan ”Plånbok” visar avgiften som gäller för dig, även en individuell sats om en sådan har avtalats med dig.`,
      },
      {
        type: "p",
        text: "Stripe tar plattformsavgiften i samma stund som försäljningen, så det finns inget att betala senare. Om du återbetalar en beställning från quickshop får du tillbaka avgiften. Gratisbeställningar har inga avgifter. Varje månad får du ett dokument med de avgifter du har betalat under föregående månad; se [Fakturor och kvitton](#invoices).",
      },
      {
        type: "p",
        text: "Stripe betalar automatiskt ut saldot till ditt bankkonto enligt sitt vanliga schema. Det finns inga utbetalningsansökningar och ingen väntan på quickshop. ”Plånbok” visar din intjäning i varje valuta efter återbetalningar och dina senaste 30 dagar.",
      },
      { type: "note", text: "Du är säljare av allt som din butik säljer, så skatter, återbetalningar och chargebacks sköter du själv, på din sida och i din Stripe-panel." },
    ],
  },
  {
    section: "Beställningar och pengar",
    slug: "invoices",
    title: "Fakturor och kvitton",
    summary: "Vilka dokument du och dina köpare får.",
    blocks: [
      {
        type: "p",
        text: "Tre slags betalningar får dokument: det spelarna betalar till dina butiker, där du är säljare, samt det du betalar för din plan och de avgifter som tas ut på din försäljning, där quickshop är säljare.",
      },
      { type: "heading", text: "Kvitton till köpare" },
      {
        type: "list",
        items: [
          "Varje betald beställning får ett bekräftelsemejl från quickshop till adressen som köparen angav hos Stripe: föremålen, summan, beställningens ID och en länk till Stripes kvitto, som visar ditt företagsnamn och de publika uppgifterna från ditt Stripe-konto.",
          "Stripe kan också skicka ett eget kvitto. Slå på ”Successful payments” och ”Refunds” i Stripes panel under ”Settings”, ”Customer emails” och ställ in varumärke och publika företagsuppgifter; det är vad köparna ser.",
          "Gratisbeställningar har ingen betalning, så de har inget kvitto.",
        ],
      },
      { type: "heading", text: "Fakturor till köpare" },
      { type: "p", text: "Avstängt som standard. Slå på ”FAKTUROR TILL KÖPARE” på sidan ”Plånbok”, så utfärdar Stripe från ditt Stripe-konto en betald faktura för varje betalning." },
      {
        type: "list",
        items: [
          "Betalningen ber då om en faktureringsadress och låter köparen handla som företag, med företagsnamn och momsnummer som hamnar på fakturan.",
          "Fakturan använder dina fakturainställningar i Stripe: numrering och prefix, sidfot, varumärke och ditt skattenummer. Ställ in dem i Stripes panel under ”Settings”, ”Billing”, ”Invoices” innan du slår på det här.",
          "Bekräftelsemejlet länkar till fakturans PDF. Stripe skickar också själv fakturan när ”Successful payments” är påslaget.",
          "Stripe tar ut en avgift för varje faktura som utfärdas på det här sättet, från ditt Stripe-saldo.",
          "Inställningen hör till ditt Stripe-konto, så den gäller även försäljningen i quickpay, och fungerar för betalningar som startas en minut efter ändringen.",
          "När den är avstängd ber en köpare som behöver en faktura dig om den, och du utfärdar den i ditt bokföringsprogram eller i Stripes panel. Beställningen visar köparens e-postadress.",
        ],
      },
      { type: "heading", text: "Återbetalningar och kreditfakturor" },
      {
        type: "p",
        text: "En full återbetalning skickar köparen ett mejl om att pengarna är på väg tillbaka, med Stripes kvitto. När betalningen har en faktura utfärdar quickshop på ditt Stripe-konto en kreditfaktura för varje återbetalning, även sådana som görs i Stripes panel, och mejlet om återbetalningen länkar till den. Delåterbetalningar får en kreditfaktura på det återbetalda beloppet, utan mejl. En kreditfaktura som inte gick att utfärda loggas och kan utfärdas från fakturan i Stripes panel.",
      },
      { type: "heading", text: "Fakturor för din plan" },
      {
        type: "list",
        items: [
          "Varje betalning för Pro eller Network får en faktura i valutan som valdes vid betalningen: PLN, EUR eller USD. ”Konto”, ”Fakturor” listar dem med PDF och en länk till Stripes fakturasida, samt en kreditfaktura för varje återbetalt belopp, även delbelopp.",
          "Byte mellan Pro och Network fördelar Stripe proportionellt, och fakturan visar det.",
          "Betalningen ber om för- och efternamn samt faktureringsadress. Företagsnamn och skattenummer är valfria: som privatperson lämnar du dem tomma, och dokumenten visar bara ditt namn och din adress. ”Faktureringsuppgifter” öppnar Stripes faktureringssida, där du ändrar dem för kommande dokument.",
        ],
      },
      { type: "heading", text: "Dokument med plattformsavgifter" },
      {
        type: "list",
        items: [
          "Den andra dagen i varje månad får varje säljare som betalade avgifter föregående månad ett dokument som listar dem separat för varje program, quickshop och quickpay, och varje valuta.",
          "Avgifterna har redan tagits ut från varje försäljning, så dokumentet utfärdas som betalt. Det finns inget att betala.",
          "Ett Stripe-dokument gäller en valuta, så vid försäljning i flera valutor får du ett dokument per valuta.",
          "De syns under ”Fakturor” på sidan ”Konto”, under planfakturorna, med PDF.",
        ],
      },
      {
        type: "p",
        text: "Planfakturor, dokument med avgifter och kreditfakturor till dem innehåller utfärdarens namn och adress samt uppgiften att utfärdaren är undantagen från moms enligt art. 113 ust. 1 i den polska momslagen (ustawa o VAT), så de redovisar ingen moms och ingen moms debiteras.",
      },
      {
        type: "note",
        text: "Du är säljare i dina butiker, så moms och andra skatter på din försäljning är din sak, och quickshop lägger inte till någon skatt på dina betalningar. Plattformsavgiften syns vid varje betalning i Stripes panel som programavgift (application fee).",
      },
    ],
  },
  {
    section: "Beställningar och pengar",
    slug: "analytics",
    title: "Försäljning och statistik",
    summary: "Så läser du försäljningsdiagrammen.",
    blocks: [
      {
        type: "p",
        text: "Butikens sida visar ett försäljningsdiagram för de senaste 7, 30, 90 eller 365 dagarna, med intäkter, antal beställningar (inklusive gratisbeställningar) och förändringen av båda jämfört med lika många dagar tidigare. Återbetalda beställningar utelämnas överallt.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Försäljningsdiagram", `${ANALYTICS_DAYS.BASIC} dagar`, `${ANALYTICS_DAYS.PRO} dagar`, `${ANALYTICS_DAYS.NETWORK} dagar`],
          ["Intervall", "7d och 30d", "7d, 30d och 90d", "7d, 30d, 90d och 365d"],
          ["Jämförelse med föregående period", "7d", "7d och 30d", "7d, 30d och 90d"],
        ],
      },
      {
        type: "p",
        text: "Brickorna under diagrammet - senaste 24 timmarna, 7 dagarna, 30 dagarna och total intjäning - beror inte på planen. Panelens startsida summerar butikerna du äger, inte de som har delats med dig: antal butiker, sålda produkter (beställningar som inte har återbetalats), intjäning och dina senaste 30 dagar. Historiken begränsar bara diagrammen; ingen plan tar bort beställningar.",
      },
    ],
  },
  {
    section: "Beställningar och pengar",
    slug: "payment-methods",
    title: "Betalningsmetoder",
    summary: "Vilka betalningsmetoder köparna ser och hur du lägger till fler.",
    blocks: [
      {
        type: "p",
        text: "Betalningen körs på ditt eget Stripe-konto, och Stripe väljer vilka metoder som visas för varje köpare: de som är påslagna på ditt konto och som passar köparens land, butikens valuta och beloppet. Kort, Apple Pay och Google Pay fungerar nästan överallt. Lokala metoder som BLIK, Przelewy24, iDEAL, Bancontact och EPS visas där de passar.",
      },
      {
        type: "p",
        text: "Sidan ”Plånbok” listar metoderna som är aktiva på ditt konto och de som är påslagna men fortfarande väntar på Stripe. ”Slå på fler hos Stripe” öppnar Stripes panel under ”Settings”, ”Payment methods”. Vissa metoder kräver ytterligare uppgifter från dig innan Stripe aktiverar dem.",
      },
      {
        type: "table",
        columns: ["Metod", "Butikens valuta", "Bra att veta"],
        rows: [
          ["Kort, Apple Pay, Google Pay, Link", "Valfri", "Apple Pay och Google Pay visas på enheter och i webbläsare där köparen har ställt in dem."],
          ["BLIK", "PLN", "Köpare i Polen bekräftar betalningen med en kod från bankens app."],
          ["Przelewy24", "PLN eller EUR", "Snabba onlineöverföringar i Polen."],
          ["iDEAL", "EUR", "Bankbetalningar online i Nederländerna."],
          ["Bancontact", "EUR", "Kort- och apputbetalningar i Belgien."],
          ["EPS", "EUR", "Bankbetalningar online i Österrike."],
          [
            "SEPA-autogiro och andra autogiron",
            "Beror på metoden",
            "Betalningen regleras efter flera dagar. Beställningen sparas och levereras först då. Betalningen döljer de här metoderna när en rabattkod med begränsat antal användningar har använts.",
          ],
        ],
      },
      { type: "heading", text: "Inte tillgängliga" },
      {
        type: "list",
        items: [
          "PayPal. Via Stripe är PayPal bara tillgängligt för marknadsplatser som själva tar emot betalningar. Stripe erbjuder det inte till plattformar som quickshop, där varje säljare tar emot betalningar direkt på sitt eget konto.",
          "paysafecard. Stripe stöder inte paysafecard. Det skulle kräva ett separat avtal med paysafecard och en betalningsväg utanför Stripe, som quickshop inte har.",
        ],
      },
      { type: "heading", text: "Återbetalningar" },
      {
        type: "p",
        text: "En återbetalning går tillbaka till metoden som köparen betalade med. För andra metoder än kort behöver Stripe ett tillräckligt tillgängligt saldo på ditt konto, annars misslyckas återbetalningen i stället för att vänta. BLIK, Przelewy24, iDEAL, Bancontact och EPS bekräftar betalningen direkt, så leveransen går lika snabbt som med kort.",
      },
    ],
  },
  {
    section: "Säljarguide",
    slug: "healthy-stripe-account",
    title: "Håll Stripe-kontot friskt",
    summary: "Små inställningar som håller utbetalningarna igång och tvisterna få.",
    blocks: [
      {
        type: "p",
        text: "Stripe håller noga koll på konton som säljer digitala föremål. De flesta problem börjar med en köpare som inte känner igen betalningen eller inte kan nå dig. De här inställningarna tar några minuter i Stripes panel och förebygger de flesta av dem.",
      },
      {
        type: "list",
        items: [
          "Text på kontoutdraget. Under ”Settings”, ”Business details” anger du ett namn som dina spelare känner till, till exempel serverns namn. Köpare ser det på sitt kontoutdrag, och ett namn som ingen känner igen är en vanlig orsak till tvister.",
          "Kontakt-e-post och webbplats. Lägg till en kontakt-e-postadress, ett telefonnummer om du har ett och en länk till butiken i de publika uppgifterna. Stripe visar dem på kvitton. Mojangs riktlinjer kräver också att köparna kan nå dig på annat sätt än via en chatt eller en länk till ett forum.",
          "Tydliga produkter. Skriv exakt vad paketet ger, på vilken server och hur länge. ”VIP i 30 dagar på Survival: /hat och guldnamn” är bättre än ”VIP”.",
          "Återbetalningsregler. Lägg ut dem i butiken och i serverns regler och håll dig till dem. Se [Minderåriga och återbetalningar](#minors-and-refunds).",
          "Leveransunderlag. Varje beställning sparar spelarens namn, köparens e-postadress, leveranstidpunkten och de körda kommandona. Spara också serverloggarna. Det är dina bevis när en betalning hamnar i tvist.",
          "Svara Stripe. När Stripe ber om dokument eller uppgifter, svara snabbt. Sidan ”Plånbok” visar när Stripe väntar på något.",
          "Håll tvisterna få. Kortnätverken tar företag med många tvister under bevakning. Återbetala vid ett ärligt misstag innan köparen går till sin bank.",
        ],
      },
      { type: "note", text: "Stripe-kontot är ditt och regleras direkt av Stripes villkor. quickshop kan inte häva en begränsning som Stripe lägger på det." },
    ],
  },
  {
    section: "Säljarguide",
    slug: "disputes",
    title: "Tvister och chargebacks",
    summary: "Vad som händer när en köpare vänder sig till banken och hur du svarar.",
    blocks: [
      {
        type: "p",
        text: "En tvist, eller chargeback, börjar när en köpare ber sin bank att dra tillbaka en kortbetalning. Stripe drar direkt tvistens belopp och eventuell tvistavgift från ditt saldo och meddelar dig sedan. Då godtar du tvisten eller skickar bevis före tidsfristen, oftast 7 till 21 dagar beroende på kortnätverket. Köparens bank avgör.",
      },
      {
        type: "p",
        text: "Köpare kan oftast väcka en tvist upp till ungefär 120 dagar efter betalningen. quickshop markerar beställningen som ”Tvistad” och, om den inte redan har levererats, håller den tillbaka tills Stripe har stängt tvisten.",
      },
      { type: "heading", text: "Så svarar du på en tvist" },
      {
        type: "steps",
        items: [
          "Öppna tvisten i Stripes panel och notera orsaken och tidsfristen.",
          "Öppna beställningen i quickshop. Notera spelarens namn, köparens e-postadress, tidpunkt för beställning och leverans samt de körda kommandona.",
          "Lägg till bevis för att spelaren fick köpet: serverloggar med kommandona, att spelaren loggade in på servern efter köpet och använde det som köptes.",
          "Lägg till dina återbetalningsregler och meddelanden som utbytts med köparen.",
          "Skriv en kort, saklig sammanfattning och skicka in. Stripe tar bara emot ett svar, så bifoga allt på en gång.",
        ],
      },
      {
        type: "table",
        columns: ["Orsak", "Vad som hjälper"],
        rows: [
          [
            "Bedrägeri (Fraudulent)",
            "Bevis för att kortinnehavarens spelare köpte: samma spelare loggade in på servern före och efter köpet, använde föremålen eller hade handlat tidigare utan problem. Om betalningen bekräftades med 3D Secure bifogar Stripe det åt dig.",
          ],
          ["Produkten kom inte fram (Product not received)", "Leveranstidpunkten och kommandona från beställningssidan samt serverloggar som visar att föremålen kom fram."],
          ["Produkten oacceptabel (Product unacceptable)", "Produktbeskrivningen från köpögonblicket och det spelaren fick."],
          ["Okänd betalning (Unrecognized)", "Din text på kontoutdraget, bekräftelsemejlet och beställningens uppgifter. Ofta kände köparen helt enkelt inte igen namnet."],
          ["Dubblett (Duplicate)", "Bevis för att varje betalning var en separat beställning, eller en återbetalning av dubbletten."],
          ["Ej genomförd återbetalning (Credit not processed)", "Dina återbetalningsregler och skälet till att den här beställningen inte kvalificerade, eller bevis på återbetalning."],
        ],
      },
      { type: "heading", text: "Förfrågningar" },
      {
        type: "p",
        text: "Vissa tvister börjar med en förfrågan, alltså en begäran om information före en chargeback. Svara alltid på dem. En ignorerad förfrågan blir oftast en chargeback som inte går att vinna.",
      },
      { type: "heading", text: "När du ska godta" },
      {
        type: "p",
        text: "Om köparen har rätt, eller beloppet inte är värt din tid, godta tvisten. En förlorad tvist räknas här som en återbetalning, och en tillbakahållen beställning levereras då aldrig. En återbetalning som görs innan köparen väcker tvisten gör att du helt undviker tvistavgiften.",
      },
    ],
  },
  {
    section: "Säljarguide",
    slug: "minors-and-refunds",
    title: "Minderåriga och återbetalningar",
    summary: "Många spelare är under 18. Var förberedd på det.",
    blocks: [
      {
        type: "p",
        text: "Många Minecraft-spelare är barn eller tonåringar, och en del betalar med en förälders kort utan att fråga. När föräldern ser debiteringen ringer hen ofta banken, och du får en bedrägeritvist som är svår att vinna. Tydliga regler och en snabb återbetalning kostar mindre än en förlorad tvist.",
      },
      {
        type: "list",
        items: [
          "Skriv ned återbetalningsreglerna och visa dem i butiken och i serverns regler. Skriv när du återbetalar, till exempel för en betalning utan kortinnehavarens tillåtelse, för en beställning som aldrig kom fram eller för en dubblett.",
          "Skriv att spelare under 18 behöver tillåtelse av en förälder eller vårdnadshavare före köpet.",
          "När en förälder berättar om ett köp som hen inte godkände, återbetala beställningen och ta sedan bort föremålen i spelet. En snabb återbetalning stoppar oftast en tvist.",
          "Svara snabbt på önskemål om återbetalning, via e-post. Mojangs riktlinjer kräver också att köpare har tillgång till sin betalnings- och köphistorik; sidan ”Beställningar” hittar varje spelares beställning på spelnamnet.",
          "I vissa länder har konsumenter rätt att ångra ett köp online, med särskilda regler för digitalt innehåll som levereras direkt. Vad som gäller beror på var du och dina köpare befinner er, så kontrollera de lokala konsumentreglerna.",
        ],
      },
      {
        type: "note",
        text: "”Återbetala beställningen” på beställningssidan återbetalar hela beloppet till köparen, och quickshop betalar tillbaka sin avgift till dig. Det går inte att ångra, och föremål som redan har levererats finns kvar i spelet om du inte tar bort dem.",
      },
    ],
  },
  {
    section: "Säljarguide",
    slug: "fraud",
    title: "Bedrägerier, Radar och 3D Secure",
    summary: "Håll stulna kort borta från butiken.",
    blocks: [
      {
        type: "p",
        text: "Digitala föremål som levereras på några sekunder drar till sig stulna kort. En bedrägeritvist kostar dig betalningen, föremålen och en avgift, så det lönar sig att stoppa bedrägerier tidigt.",
      },
      { type: "heading", text: "Vad Stripe gör" },
      {
        type: "list",
        items: [
          "Radar, Stripes system för att upptäcka bedrägerier, granskar kortbetalningar och blockerar de mest riskfyllda. Betalningar i quickshop sker direkt på ditt konto, så dina egna inställningar och Radar-regler gäller.",
          "3D Secure ber köparen bekräfta betalningen hos sin bank, oftast i bankappen. Betalningen använder det när banken eller regler kräver det, till exempel den europeiska starka kundautentiseringen (SCA), och när Radar ber om det.",
          "När en betalning som bekräftats med 3D Secure senare blir en bedrägeritvist går förlusten oftast över på kortets bank. Stripe garanterar inte det för någon enskild betalning.",
          "Med Radar for Fraud Teams, ett betalt tillägg från Stripe, kan du skriva egna regler, till exempel kräva 3D Secure över ett visst belopp eller blockera länder du aldrig säljer till.",
        ],
      },
      { type: "heading", text: "Tecken på ett stulet kort" },
      {
        type: "list",
        items: [
          "Flera beställningar i rad för en spelare, var och en med ett annat kort eller en annan e-postadress.",
          "En helt ny spelare som direkt köper de dyraste paketen.",
          "Många små betalningar, vilket kan betyda att någon testar kort.",
          "En e-postadress som inte har något med spelaren att göra, eller en engångsadress.",
        ],
      },
      { type: "heading", text: "Vad du gör" },
      {
        type: "list",
        items: [
          "Återbetala en betalning som du anser vara bedrägeri innan den blir en tvist, och ta bort föremålen. En återbetalning kostar mindre än en tvist.",
          "Gå igenom betalningar som Radar har flaggat i Stripes panel.",
          "Banna spelare som fortsätter försöka. En beställning i tvist som inte har levererats hålls tillbaka tills Stripe har stängt tvisten.",
        ],
      },
    ],
  },
  {
    section: "Säljarguide",
    slug: "minecraft-rules",
    title: "Vad Minecraft-servrar får sälja",
    summary: "Mojangs riktlinjer med enkla ord.",
    blocks: [
      {
        type: "p",
        text: "Om du säljer något på en Minecraft-server gäller Mojangs Minecraft Usage Guidelines för dig, och det är Mojang som avgör om ett sätt att tjäna pengar följer dem. Det här är en kort sammanfattning. Läs de fullständiga riktlinjerna på minecraft.net/usage-guidelines, eftersom de ändras då och då.",
      },
      { type: "heading", text: "Du får sälja" },
      {
        type: "list",
        items: [
          "Åtkomst till servern, till samma pris för alla och med samma åtkomst för alla som betalar.",
          "Kosmetika, till exempel hattar, husdjur, partiklar, chattfärger eller namnmärken. Inte kappor eller något som ser ut som en Minecraft-kappa.",
          "Tillägg som påverkar spelet, så länge de inte förstör spelet för andra spelare och inte ger en fördel i tävlingar.",
          "Valuta i spelet, om den inte går att ta ut, föra över till andra servrar eller växla mot riktiga pengar och inte ser ut som Minecoins.",
          "Donationer, så länge givaren inte får något som bara hen kan använda. Belöningar till hela servern när ett insamlingsmål nås är i sin ordning.",
        ],
      },
      { type: "heading", text: "Du får inte" },
      {
        type: "list",
        items: [
          "Sälja fördelar gentemot andra spelare, så kallat pay-to-win: till exempel starkare vapen, rustningar eller PvP-set, eller framsteg som andra inte når utan att betala.",
          "Sälja kappor eller något som ska likna dem.",
          "Sälja något som inte passar alla åldersgrupper. Riktlinjerna nämner spel om pengar som olämpligt, så tänk dig noga för innan du säljer betalda slumpmässiga belöningar, till exempel lådnycklar.",
          "Göra åtkomsten till servern beroende av att man äger en annan produkt eller tjänst.",
          "Få butiken att se officiell ut eller kopplad till Mojang eller Microsoft.",
        ],
      },
      { type: "heading", text: "Vad du måste visa" },
      {
        type: "list",
        items: [
          "Ett meddelande i stil med ”NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” i butiken, på webbplatsen och i annonser. En quickshop-butik visar det i sidfoten; lägg till det även på dina egna sidor.",
          "Vem som driver servern och säljer föremålen och hur man når dig i frågor om köp. En länk till en chatt eller ett forum räcker inte, så ange en e-postadress.",
          "Allt innehåll och alla priser innan spelaren går med på servern eller registrerar sig.",
          "Betalnings- och köphistorik för alla som har betalat dig. Det ger bekräftelsemejlen och din sida ”Beställningar”.",
          "Att du ansvarar för dina spelares data och integritet.",
        ],
      },
    ],
  },
  {
    section: "Säljarguide",
    slug: "taxes",
    title: "Skatter och säljarrollen",
    summary: "Du är säljaren. Vad det innebär, i stora drag.",
    blocks: [
      {
        type: "p",
        text: "quickshop ger dig en butik, betalning och leverans, men säljaren är du. Betalningarna sker på ditt eget Stripe-konto, köparna köper av dig, och skatterna på din försäljning är din sak. quickshop lägger inte till någon skatt på dina betalningar och anmäler eller redovisar ingenting åt dig.",
      },
      { type: "heading", text: "Att sälja som privatperson" },
      {
        type: "p",
        text: "Många serverägare börjar utan företag, och Stripe låter dig registrera dig som privatperson. I många länder är regelbunden försäljning i vinstsyfte ändå näringsverksamhet, även när den är liten. Det kan betyda registrering, bokföring, inkomstskatt på intäkterna eller att du måste ta ut moms eller försäljningsskatt. I vissa länder finns belopp under vilka en del av de här skyldigheterna inte gäller, och för digitala föremål kan reglerna bero på var köparen bor.",
      },
      {
        type: "list",
        items: [
          "Om regelbunden försäljning gör dig till näringsidkare där du bor, och om du måste registrera dig.",
          "Hur din intäkt beskattas och vilken bokföring du måste föra. Stripes rapporter och din sida ”Beställningar” hjälper till med det.",
          "Om du måste ta ut moms, GST eller försäljningsskatt, från vilket belopp och för vilka köpare.",
          "Om köparna måste få en faktura eller ett kvitto i en viss form. ”FAKTUROR TILL KÖPARE” på sidan ”Plånbok” gör att Stripe utfärdar fakturorna åt dig.",
          "Om du är under 18, prata först med en förälder eller vårdnadshavare. Om du får ha ett Stripe-konto eller driva verksamhet beror på Stripes villkor och lokal lag.",
        ],
      },
      {
        type: "note",
        text: "Det här är allmän information, inte juridisk rådgivning eller skatterådgivning, och reglerna skiljer sig mellan länder. Innan du börjar sälja, fråga din lokala skattemyndighet eller en revisor och spara svaret skriftligt.",
      },
    ],
  },

  {
    section: "Konto",
    slug: "plans",
    title: "Planer: Free, Pro och Network",
    summary: "Börja gratis och gå vidare när du växer.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Pris per månad", "Gratis, för alltid", planPrices("PRO"), planPrices("NETWORK")],
          ["Plattformsavgift på försäljning", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripes avgifter för betalningshantering", "Betalas till Stripe", "Betalas till Stripe", "Betalas till Stripe"],
          ["Dina butiker", ...planCount("shops", "Obegränsat")],
          ["Servrar per butik", ...planCount("serversPerShop", "Obegränsat")],
          ["Synliga produkter per butik", ...planCount("activeProductsPerShop", "Obegränsat")],
          ["Teammedlemmar per butik", ...planSeats("Bara ägaren", "{n}, med roller")],
          ["Försäljningsdiagram", `${ANALYTICS_DAYS.BASIC} dagar`, `${ANALYTICS_DAYS.PRO} dagar`, `${ANALYTICS_DAYS.NETWORK} dagar`],
          ["Produkter, betalning, leverans via plugin, kuponger och rabattkoder", "Ja", "Ja", "Ja"],
          ["Varianter, paket och lager", ...planHas("advancedProducts", "Ja", "Nej")],
          ["Schemalagda kampanjer och publicering", ...planHas("scheduledPromotions", "Ja", "Nej")],
          ["Avancerade rabattkoder", ...planHas("advancedCoupons", "Ja", "Nej")],
          ["Premiumteman", ...planHas("premiumThemes", "Ja", "Nej")],
          ...(DOMAINS ? [["Egen domän", DOMAINS_ON_BASIC ? "Ja" : "Nej", "Ja", "Ja"]] : []),
          ["Butikswidgetar och avancerat utseende", ...planHas("advancedAppearance", "Ja", "Nej")],
          ["Dölj ”Powered by quickshop”", ...planHas("branding", "Ja", "Nej")],
          ["Avancerade rapporter, CSV-export och säkerhetskopia av butiken", ...planHas("exports", "Ja", "Nej")],
          ["Egen CSS", ...planHas("customCss", "Ja", "Nej")],
          ["Teamroller", ...planHas("advancedRoles", "Ja", "Nej")],
          ["Skrivskyddat REST API", ...planHas("apiAccess", "Ja", "Nej")],
          ["Översikt över alla butiker och servrar", ...planHas("networkManagement", "Ja", "Nej")],
          ["Prioriterad support", ...planHas("prioritySupport", "Ja", "Nej")],
        ],
      },
      {
        type: "p",
        text: "Obegränsat betyder ingen gräns i planen, inom rimlig användning. Synliga produkter är de som inte är dolda, en server är en intern adress i dina serverlägen och väntande inbjudningar räknas som teammedlemmar. Stripes avgifter för betalningshantering ingår inte i någon plan: Stripe drar dem från ditt eget Stripe-saldo.",
      },
      { type: "heading", text: "Vad varje plan innehåller" },
      {
        type: "p",
        text: `Med Free öppnar du ${FREE_LIMITS.shops} butik med ${FREE_LIMITS.serversPerShop} server och upp till ${FREE_LIMITS.activeProductsPerShop} synliga produkter. Du säljer ranker, kits och nycklar som pluginet levererar, ger rabattkoder med procentrabatt, användningsgräns och slutdatum, använder standardtemana, en meddelanderad och en communitywidget, och ser ${ANALYTICS_DAYS.BASIC} dagars försäljningsdiagram. Varje plan har sidan ”Servrar” och en leveranstidslinje på varje beställning, från betalningen till servern som utförde leveransen. Bara du hanterar butiken.`,
      },
      {
        type: "p",
        text: `Pro är för växande servrar: upp till ${PRO_LIMITS.shops} butiker, ${PRO_LIMITS.serversPerShop} servrar och ${PRO_LIMITS.activeProductsPerShop} synliga produkter per butik, ${PRO_LIMITS.teamMembers} teammedlemmar per butik, ${ANALYTICS_DAYS.PRO} dagars försäljningsdiagram och en plattformsavgift på ${PRO_FEE}. Pro lägger till:`,
      },
      {
        type: "list",
        items: [
          "Varianter och paket: sälj VIP för 30, 90 och 365 dagar som alternativ till en och samma produkt, paketera produkter tillsammans och sluta sälja vid det lager du anger.",
          "Schemalagda kampanjer och publicering: en kampanj eller en ny produkt startar och slutar vid de tider du väljer.",
          "Avancerade rabattkoder: ett fast belopp i rabatt, ett startdatum, en minsta varukorg, koder som bara gäller vissa produkter eller kategorier och en gräns per spelare.",
          DOMAINS
            ? "Premiumteman, en egen domän, butikswidgetar för ett försäljningsmål och senaste köp, samt avancerade inställningar för utseendet."
            : "Premiumteman, butikswidgetar för ett försäljningsmål och senaste köp, samt avancerade inställningar för utseendet.",
          "Avancerade rapporter, CSV-export av dina beställningar och din försäljning, och en säkerhetskopia av hela butiken.",
          "Inställningar för varumärket, till exempel att dölja ”Powered by quickshop” i din butik.",
        ],
      },
      {
        type: "p",
        text: `Network är för nätverk med många servrar och mycket personal: ingen plattformsavgift (${NETWORK_FEE}), ingen gräns i planen för butiker, servrar eller produkter, ${NETWORK_LIMITS.teamMembers} teammedlemmar per butik och ${ANALYTICS_DAYS.NETWORK} dagars försäljningsdiagram. Network innehåller allt i Pro och lägger till:`,
      },
      {
        type: "list",
        items: [
          "Teamroller, så att supportpersonal kan hantera beställningar och leveranser utan att röra produkter eller utbetalningar.",
          "Ett skrivskyddat REST API för dina egna verktyg och paneler.",
          "Egen CSS ovanpå vilket tema som helst.",
          "En översikt över alla dina butiker och servrar.",
          "Prioriterad support.",
        ],
      },
      {
        type: "p",
        text: "En administratör kan också bevilja ett konto Pro eller Network, med eller utan slutdatum. Sidan ”Konto” visar då planen som beviljad och till när; du får den högre av planen du betalar för och den beviljade, och när beviljandet upphör gäller åter planen du betalar för.",
      },
      {
        type: "p",
        text: "Du betalar för en betald plan i PLN, EUR eller USD. Betalningen föreslår en valuta utifrån webbläsarens språk, och du kan ändra den; prenumerationen och dess fakturor förblir i den valutan. Stripes avgifter för behandling gäller i varje plan, och en individuell avgift som har avtalats med dig ersätter planens sats.",
      },
      {
        type: "p",
        text: "Betalning, utbetalningar, pluginet, serverlägen, kuponger, MOTD och Look-sidan fungerar likadant i varje plan. Ingen plan tar bort beställningar; diagramhistoriken begränsar bara vad diagrammen visar.",
      },
      { type: "heading", text: "Byta plan" },
      {
        type: "p",
        text: "Öppna ”Konto” och sedan ”Se planer” eller ”Hantera plan”. Från Free öppnar valet av Pro eller Network en Stripe-betalning som ber om en faktureringsadress; företagsnamn och skattenummer är valfria. Planen byts när betalningen har bekräftats och förnyas varje månad tills du avbryter den.",
      },
      {
        type: "p",
        text: "På en betald plan öppnar ”Byt till Pro” eller ”Byt till Network” en Stripe-sida som före bekräftelsen visar ett belopp proportionerligt mot resten av faktureringsperioden. Prenumerationen behåller sin valuta; för att betala i en annan, avbryt planen och starta en ny när den gamla har löpt ut.",
      },
      { type: "p", text: "”Byt till Free” öppnar Stripes faktureringssida, där du avbryter planen. Planen gäller till slutet av den betalda perioden, och sidan ”Konto” visar till när." },
      { type: "p", text: "Varje betalning får en faktura, som syns under ”Fakturor” på sidan ”Konto” med PDF. Se [Fakturor och kvitton](#invoices)." },
      {
        type: "p",
        text: `Ett byte till en mindre plan tar inte bort något. Butiker, servrar, produkter och teammedlemmar över de nya gränserna fortsätter att fungera; du kan bara inte lägga till fler så länge du är över en gräns. När du går tillbaka till Free får ny försäljning avgiften ${FEE}, de längre försäljningsdiagrammen låses${DOMAINS && !DOMAINS_ON_BASIC ? ", egna domäner slutar öppna butiken men förblir sparade" : ""}, butiker med ett premiumtema går över till standardutseendet och egen CSS slutar gälla. Schemalagda kampanjer som du redan har ställt in fortsätter att köras.`,
      },
      { type: "note", text: "quickshop och quickpay delar konto, så en plan gäller för båda." },
    ],
  },
  {
    section: "Konto",
    slug: "api",
    title: "REST-API",
    summary: "Läs dina beställningar, produkter och din försäljning från egna verktyg.",
    blocks: [
      { type: "p", text: "Planen Network har ett skrivskyddat REST-API för butikerna du äger. Använd det för att mata en Discord-bot, ett kalkylark eller en egen översikt. Det ändrar aldrig något i dina butiker." },
      { type: "heading", text: "API-nycklar" },
      { type: "p", text: `Öppna ”Konto” i panelen och leta upp ”Network-API”. Välj ”Alla dina butiker” eller en butik och klicka på ”Ny API-nyckel”. Nyckeln börjar med qsa_ och visas i sin helhet bara en gång, så kopiera den direkt. Du kan ha upp till ${MAX_API_KEYS} API-nycklar, se när var och en senast användes och återkalla vilken som helst av dem.` },
      { type: "note", text: "API-nycklar och pluginnycklar är skilda åt. En pluginnyckel fungerar aldrig mot REST-API:t och en API-nyckel fungerar aldrig i pluginet. Behandla API-nycklar som lösenord." },
      { type: "p", text: "Bara ägaren till en butik kan skapa en nyckel för den. Butiker som du bara hjälper till att driva som teammedlem ingår inte i API:t. Nyckeln kontrollerar din plan vid varje förfrågan: om planen inte längre har API-åtkomst avvisas förfrågningarna med 403 och koden plan_feature tills du är tillbaka på Network. Att återkalla en nyckel fungerar på alla planer." },
      { type: "heading", text: "Skicka förfrågningar" },
      { type: "p", text: "Skicka nyckeln i rubriken Authorization som Bearer-token. Varje svar är JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Ändpunkt", "Vad den returnerar"],
        rows: [
          ["GET /api/v1/shops", "Butikerna som nyckeln kan läsa, äldst först: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Beställningar, nyast först. limit (1 till ${ORDER_PAGE_MAX}, standard ${ORDER_PAGE_DEFAULT}), cursor (next_cursor från föregående sida) och since (ett ISO 8601-datum eller unix-sekunder; beställningar skapade vid den tidpunkten eller senare).`],
          ["GET /api/v1/shops/{id}/products", `Alla produkter, även dolda, i en stabil ordning. limit (1 till ${ORDER_PAGE_MAX}, standard ${ORDER_PAGE_DEFAULT}) och cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Intäkter och antal beställningar per UTC-dygn för de senaste days dagarna, i dag inräknat, utan återbetalda beställningar. days från 1 till ${PLANS.NETWORK.analyticsDays}, standard 30.`],
        ],
      },
      { type: "p", text: "Beställningar och produkter kommer i sidor som { \"data\": [...], \"next_cursor\": \"...\" }. Skicka tillbaka next_cursor som cursor för nästa sida; när den är null finns inga fler sidor. Butiker kommer som { \"data\": [...] } och försäljning som ett enda objekt { \"data\": {...} }. Tider är unix-sekunder, försäljningsdagar är datum i formen YYYY-MM-DD och belopp är vanliga tal." },
      {
        type: "list",
        items: [
          "En beställning har id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed och created_at. Köparnas e-postadresser ingår aldrig i API:t.",
          "En produkt har id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at och updated_at.",
          "Försäljningen har currency, days, revenue, orders och series, med en post { day, revenue, orders } per dag.",
        ],
      },
      { type: "heading", text: "Fel och gränser" },
      { type: "p", text: "Ett fel är JSON med error: true och ett message, och de flesta fel har också en code." },
      {
        type: "table",
        columns: ["Status", "Betydelse"],
        rows: [
          ["400", "En parameter är ogiltig (koden bad_request), till exempel ett värde för cursor, since eller days. Meddelandet säger vilken."],
          ["401", "Nyckeln saknas, är fel, är återkallad eller är ingen API-nyckel (koden unauthorized)."],
          ["403", "Din plan har inte API-åtkomst (koden plan_feature)."],
          ["404", "Ingen butik med det id:t för den här nyckeln (koden not_found): butiken är inte din, eller nyckeln gäller en annan butik."],
          ["429", `För många förfrågningar. Varje nyckel får göra ${API_REQUESTS_PER_MINUTE} förfrågningar per minut; vänta det antal sekunder som Retry-After anger.`],
        ],
      },
    ],
  },
  {
    section: "Konto",
    slug: "account",
    title: "Ditt konto",
    summary: "Inloggning, nycklar, dataexport och borttagning av kontot.",
    blocks: [
      {
        type: "p",
        text: "Du loggar in via Discord; det finns inget lösenord. Sidan ”Konto” innehåller din plan, planfakturor, dokument med avgifter och kreditfakturor under ”Fakturor”, API-nycklar under ”Nycklar”, ”Begär dina data” och ”Ta bort konto”.",
      },
      { type: "heading", text: "Fakturor" },
      {
        type: "p",
        text: "”Fakturor” listar dina senaste dokument, upp till 24 fakturor och 24 kreditfakturor: planfakturor med nummer, datum, summa och status (”Betald”, ”Förfallen”, ”Annullerad” eller ”Obetald”), de månatliga dokumenten under ”PLATTFORMSAVGIFTER” och under dem kreditfakturor, alla med PDF. ”Faktureringsuppgifter” öppnar Stripes faktureringssida, där du ändrar för- och efternamn eller företagsnamn, adress, skattenummer eller e-postadress på kommande dokument; företagsnamn och skattenummer är valfria. Knappen visas när du redan har en faktureringsprofil, alltså efter den första betalningen för en plan eller det första dokumentet med avgifter.",
      },
      { type: "heading", text: "Hämta dina data" },
      {
        type: "p",
        text: "”Mejla mig mina data” skickar till din e-postadress från Discord en fil med allt som är sparat om ditt konto i quickshop och quickpay - butiker, produkter, beställningar, servrar, sidor, försäljning och köp. Du kan be om det två gånger per timme.",
      },
      { type: "heading", text: "Ta bort kontot" },
      {
        type: "p",
        text: "quickshop och quickpay delar konto, så borttagningen stänger båda och går inte att ångra. Nästa sida listar allt som först måste regleras och ber dig skriva en fras för att bekräfta.",
      },
      {
        type: "list",
        items: [
          "Ta först bort dina butiker. Det raderar deras beställningar permanent, så hämta dina data före det.",
          "Avbryt planen Pro eller Network och vänta tills prenumerationen har löpt ut.",
          "Det som rör quickpay, till exempel utbetalningar från Discord-servrar, sidprenumerationer, öppna tvister och väntande utbetalningsansökningar, reglerar du i quickpay.",
        ],
      },
      {
        type: "p",
        text: "Direkt tas bort: inloggningen via Discord, alla sessioner, pluginets API-nycklar, dina medlemskap i andras butiker, inbjudningar som skickats till dig samt ditt namn, din e-postadress, din avatar och ditt Discord-användarnamn. Utan ditt namn och din e-postadress finns kvar: quickpays försäljningsposter, som bokföringsregler och regler för chargebacks kräver. Själva Stripe-kontot tas inte bort - du hanterar det i Stripe. Om du loggar in igen senare skapas ett nytt, tomt konto.",
      },
    ],
  },
  {
    section: "Konto",
    slug: "legal",
    title: "Villkor, integritet och cookies",
    summary: "Dokumenten och valen som gäller dig och dina köpare.",
    blocks: [
      {
        type: "p",
        text: "Användarvillkoren, Säljarvillkoren, Personuppgiftsbiträdesavtalet, Integritetspolicyn och Cookiepolicyn publiceras på polska och engelska. När du skapar en butik, ansluter Stripe och köper en plan ombeds du godkänna de aktuella versionerna om de har ändrats.",
      },
      { type: "p", text: "Du är säljaren: dina köpare köper av dig, och quickshop sköter betalningen på ditt Stripe-konto. Butiken berättar det för köparna vid betalningsknappen." },
      {
        type: "p",
        text: "quickshop använder nödvändiga cookies för att inloggningen ska fungera. Räkningen av besök med Vercel Analytics slås på först när du klickar på ”Godkänn analys”; ”Neka analys” håller den avstängd. Du kan ändra ditt val när som helst med knappen ”Cookie settings” på sidan Cookiepolicy.",
      },
      {
        type: "note",
        text: "quickshop är inte en officiell Minecraft-produkt och är inte godkänd av eller kopplad till Mojang eller Microsoft. Se till att det du säljer följer Minecrafts EULA och Mojangs riktlinjer för kommersiell användning.",
      },
    ],
  },

  {
    section: "Hjälp",
    slug: "troubleshooting",
    title: "Felsökning",
    summary: "Vanliga problem och vad du gör åt dem.",
    blocks: [
      { type: "heading", text: "En beställning står som ”Väntar”" },
      {
        type: "list",
        items: [
          "Är servern igång, och visar butikens ”Inställningar” ”Pluginet är anslutet”? Om inte, kontrollera shopId och apiKey och skriv /quickshop test, och på Velocity /quickshopv test.",
          "Öppna butikens sida ”Servrar”: där listas varje server vars plugin hämtar beställningar, när var och en senast hörde av sig och vilka beställningar som väntar på den. Beställningens egen sida visar leveranshistoriken (skickad, levererad, försökt igen eller markerad för hand), det senaste felet som ett nyare plugin rapporterade och, när det går, ”Försök leverera igen”.",
          "I ett nätverk: stämmer beställningens SERVER exakt med serverInternalIp för någon backend, med samma versaler och gemener och samma port? En backend får bara beställningar för sin adress, så en avvikelse lämnar beställningen som ”Väntar” utan någon rad i loggen. Att ändra ett läges adress flyttar dess väntande beställningar, så sätt också serverInternalIp till den nya adressen.",
          "Är deliverToOfflinePlayers satt till false och köparen offline? Beställningen levereras när köparen går med på servern.",
          "Är beställningen ”Pausad”? En betalning i tvist väntar på Stripe.",
          "Titta i serverloggen. Pluginet loggar en gång att det hoppar över en beställning med ett ogiltigt spelnamn eller en som är för stor för API:t (kör dess kommandon själv och sedan ”Markera som levererad”). Beställningar som hålls tillbaka för köpare som är offline loggas bara med debug: true.",
          "Står det ”LEVERERA FÖR HAND” på beställningssidan? Beställningen omfattar flera servrar och sparades innan beställningar började delas upp. Kör dess kommandon på rätt servrar och sedan ”Markera som levererad”.",
        ],
      },
      { type: "heading", text: "Meddelanden som spelarna ser" },
      { type: "p", text: "Spelarna ser meddelandena på butikens språk. Nedan finns de i den svenska versionen." },
      {
        type: "table",
        columns: ["Meddelande", "Varför", "Vad du gör"],
        rows: [
          ["Den här butiken har inte öppnat än", "Butiken har inget tema ännu.", "Installera ett tema i den."],
          ["Den här butiken kan inte ta emot betalningar än", "Stripe är inte anslutet eller inte klart.", "Slutför Stripe på sidan ”Plånbok”."],
          ["Minsta ordervärde är ...", "Summan efter rabattkoder är lägre än Stripes minimum för valutan.", "Lägg till föremål. Gratisföremål fungerar med en kod på 100 % eller en kupong."],
          [
            "Den här beställningen är lägre än den minsta betalning butiken kan ta emot",
            "Efter omräkning till utbetalningsvalutan är summan lägre än minimum för den valutan.",
            "Lägg till föremål eller sätt butikens priser i utbetalningsvalutan.",
          ],
          ["Den här butiken är stängd", "En kupong för en butik vars ägare har tagit bort sitt konto eller håller på att göra det.", "Inget att göra; butiken levererar inte längre några föremål."],
          ["Inte längre tillgängligt och borttaget ur din varukorg", "En produkt dolds eller togs bort efter att sidan lästes in.", "Inget; resten går fortfarande att köpa."],
          ["Ange ditt användarnamn i spelet: 3 till 16 bokstäver, siffror eller understreck", "Spelnamnet är inte ett namn från Java Edition.", "Använd det exakta Minecraft-namnet."],
          ["Den koden är inte giltig / Den koden är förbrukad", "Fel kod, eller inga användningar kvar.", "Kontrollera den på sidan ”Rabattkoder”."],
          ["Du har redan en öppen kassa med den här koden", "En användning är reserverad för en ofullbordad betalning.", "Slutför den eller vänta cirka 30 minuter."],
          ["Den kupongkoden är inte giltig / Den här kupongen har redan lösts in", "Fel kod, eller redan använd.", "Kontrollera den på sidan ”Vouchers”."],
          ["Det gick inte att starta kassan", "Stripe avvisade betalningen.", "Försök igen eller kontrollera ditt Stripe-konto."],
          ["Too many requests (alltid på engelska)", "För många försök inom en minut.", "Vänta en minut."],
        ],
      },
      { type: "heading", text: "Meddelanden som du ser" },
      {
        type: "table",
        columns: ["Meddelande", "Vad du gör"],
        rows: [
          [
            "”Couldn't connect. Check your shopId and apiKey.” (i spelet)",
            "Kopiera båda igen från ”Inställningar”. En borttagen nyckel, eller en butiksnyckel som används för en annan butik, fungerar inte heller. Om båda är rätt svarade quickshop med ett fel: försök igen lite senare.",
          ],
          ["”quickshop is rate limiting this shop right now. Try again in ...” (i spelet)", "Fler än 20 tester per minut för den här butiken. Vänta så länge som anges."],
          ["”Inget plugin har anslutit ännu”", "Inget plugin har ännu anslutit till quickshop för den här butiken. Kontrollera konfigurationen, ladda om och testa sedan."],
          ["”... includes up to ... stores. ... raises the limit.”", "Planens gräns för antal butiker. Dina butiker fortsätter att fungera; ta bort en butik som du inte längre behöver, eller byt till en större plan under ”Konto”."],
          ["”Dagens växelkurs kunde inte laddas, så ingenting ändrades”", "Att spara en ny valuta kräver en kurs. Försök igen om några minuter."],
          ["”... have an open Stripe dispute / are not delivered yet / are still open”", "Butiken går inte att ta bort ännu. Se [Butiksinställningar](#shop-settings)."],
          ["”Det här temat ingår i planerna Pro och Network”", "Premiumteman kräver Pro eller Network på butiksägarens konto."],
          ["”Bara butiksägaren kan ändra temat”", "Be ägaren installera det."],
          ["”You can keep at most 10 credentials”", "Ta bort en nyckel som du inte använder på sidan ”Konto”."],
        ],
      },
      { type: "p", text: "Läses ingenting in? Statussidan visar om quickshop, dess API och de egna domänerna fungerar: https://status.kotelek.dev" },
      { type: "p", text: "Fungerar det fortfarande inte? Fråga på quickshops Discord: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
