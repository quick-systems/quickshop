// Dutch documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Dutch versions show them.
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

export const CURRENCY_NAMES_NL = Object.freeze({
  PLN: "Poolse zloty",
  EUR: "euro",
  USD: "Amerikaanse dollar",
  GBP: "Brits pond",
  CAD: "Canadese dollar",
  AUD: "Australische dollar",
  CHF: "Zwitserse frank",
  SEK: "Zweedse kroon",
  NOK: "Noorse kroon",
  DKK: "Deense kroon",
  CZK: "Tsjechische kroon",
  BRL: "Braziliaanse real",
  JPY: "Japanse yen",
});

export const LANGUAGE_NAMES_NL = Object.freeze({
  en: "Engels",
  pl: "Pools",
  de: "Duits",
  fr: "Frans",
  es: "Spaans",
  it: "Italiaans",
  pt: "Portugees (Brazilië)",
  nl: "Nederlands",
  sv: "Zweeds",
  nb: "Noors",
  da: "Deens",
  fi: "Fins",
  cs: "Tsjechisch",
  sk: "Slowaaks",
  hu: "Hongaars",
  ro: "Roemeens",
  tr: "Turks",
  uk: "Oekraïens",
  ja: "Japans",
});

export const VARIABLE_DESCRIPTIONS_NL = Object.freeze({
  player: "De Minecraft-naam van de koper",
  product: "De naam van dit product",
  price: "De prijs van één stuk in jouw shop, vóór promocodes",
  currency: "De valutacode van jouw shop",
  shop: "De naam van jouw shop",
  order_id: "De bestelling-ID, handig in logs en bij het helpen van kopers",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Geen" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_NL[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_NL[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("nl-NL");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("nl-NL")} tot ${max.toLocaleString("nl-NL")}`];
});

const CUSTOM_DOMAIN = {
  section: "Verkopen",
  slug: "custom-domain",
  title: "Eigen domein",
  summary: "Open je shop op je eigen domein, bijvoorbeeld shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Je shop kan draaien op een domein dat je zelf bezit, bijvoorbeeld shop.example.com, in plaats van op een quickshop-link. Betalen, de plugin en levering werken hetzelfde, kopers komen na het betalen bij Stripe terug op jouw domein en je quickshop-link blijft gewoon werken.",
    },
    { type: "heading", text: "Instellen" },
    {
      type: "steps",
      items: [
        "Open de “Instellingen” van je shop, zoek “Eigen domein”, vul je domein in en klik op “Domein toevoegen”. Het dashboard laat zien waar je de DNS van dat domein beheert, bijvoorbeeld bij Cloudflare.",
        DOMAIN_CONNECT
          ? "Biedt het dashboard “Koppelen met Cloudflare” aan, klik er dan op, log zo nodig in bij Cloudflare en keur de wijziging goed. Cloudflare voegt beide records toe met “DNS only” en stuurt je terug naar “Instellingen”, waar de DNS zichzelf controleert. Anders, of als je dat liever doet, klik je op “Records handmatig toevoegen”."
          : "Log in waar je de DNS van dat domein beheert (bij je registrar, Cloudflare, OVH enzovoort).",
        `${DOMAIN_CONNECT ? "Om de records handmatig toe te voegen, maak je" : "Maak"} elk record precies zo aan als in de tabel in het dashboard: type, naam, waarde en, bij Cloudflare, “Proxy status” op “DNS only”.`,
        "Wacht een paar minuten en klik op “DNS controleren”. Zodra beide controles slagen, krijgt het domein de status “Live”.",
        "Open het domein. Het eerste bezoek kan een paar seconden duren, want dan wordt het HTTPS-certificaat uitgegeven.",
      ],
    },
    { type: "heading", text: "Records" },
    {
      type: "table",
      columns: ["Jouw domein", "Record", "Waarde", "Proxy"],
      rows: [
        ["Subdomein, bijvoorbeeld shop.example.com", "CNAME met de naam shop", PROXY_HOST, "DNS only"],
        ["Hoofddomein, bijvoorbeeld example.com", "A-record met de naam @", "Het IP-adres uit het dashboard", "DNS only"],
        ["Elk domein", "TXT met de naam _quickshop.shop (of _quickshop voor een hoofddomein)", "quickshop-verify= en de code uit het dashboard", "Zonder proxy"],
      ],
    },
    {
      type: "p",
      text: "Het TXT-record bewijst dat het domein van jou is en koppelt het aan deze shop, zodat niemand anders het kan koppelen. Verwijder het niet. Je geeft de namen op ten opzichte van je eigen domein, zoals de meeste DNS-providers willen: shop, @ of _quickshop.shop. Vraagt je provider de volledige naam, bijvoorbeeld _quickshop.shop.example.com, gebruik dan de grijze naam die het dashboard onder elk record toont.",
    },
    {
      type: "note",
      text: "Bij Cloudflare moet het CNAME- of A-record op “DNS only” staan (grijs wolkje), nooit op “Proxied” (oranje wolkje). Het oranje wolkje verbergt het quickshop-adres, waardoor “DNS controleren” niet slaagt en het domein geen HTTPS-certificaat krijgt. Het dashboard schrijft “DNS only” bij elk record dat een proxyschakelaar heeft.",
    },
    {
      type: "note",
      text: `Een subdomein is het eenvoudigst. Bij de meeste providers kan een hoofddomein geen CNAME-record hebben, dus daar gebruik je een A-record. ALIAS, ANAME of CNAME flattening op het hoofddomein, gericht op ${PROXY_HOST}, werkt ook. Een shop kan je eigen domein (example.com) of één subdomein daarvan (shop.example.com) gebruiken, geen dieper zoals a.shop.example.com.`,
    },
    { type: "heading", text: "Hoe lang het duurt" },
    {
      type: "p",
      text: "De meeste providers publiceren nieuwe records binnen een paar minuten, sommige pas na een paar uur, en in zeldzame gevallen duurt het tot 48 uur. “DNS controleren” controleert de records elke keer opnieuw, dus slaagt een controle nog niet, klik er dan later nog eens op. Een gewijzigd record kan in de cache blijven zolang zijn oude TTL duurt, daarom helpt een TTL van 300 seconden tijdens het instellen.",
    },
    { type: "heading", text: "Abonnementen en team" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Een eigen domein werkt op elk abonnement."
        : "Een eigen domein zit in de abonnementen Pro en Network. Gaat de eigenaar van de shop terug naar Free, dan opent het domein de shop niet meer, maar het blijft opgeslagen en werkt weer zodra de eigenaar Pro of Network heeft.",
    },
    { type: "p", text: "Alleen de eigenaar van de shop kan een domein toevoegen, koppelen, controleren of verwijderen. Inloggen, het dashboard en de juridische documenten openen altijd op quickshop zelf." },
    { type: "heading", text: "Een domein verwijderen" },
    { type: "p", text: "Klik op “Verwijderen” in “Instellingen”. De shop stopt meteen met werken op dat domein; verwijder daarna de records bij je DNS-provider." },
    { type: "heading", text: "Problemen oplossen" },
    {
      type: "table",
      columns: ["Wat je ziet", "Oplossing"],
      rows: [
        ["“Not pointing to quickshop yet: No CNAME record / No A record”", "Het record ontbreekt of is nog niet gepubliceerd. Controleer de naam en wacht een paar minuten."],
        ["“Via Cloudflare geproxied”", "Het record staat op “Proxied” (oranje wolkje). Bewerk het in Cloudflare en zet “Proxy status” op “DNS only” (grijs wolkje)."],
        ["“Wijst ergens anders naartoe”", "Het CNAME- of A-record heeft een andere waarde. Wijzig die naar de waarde uit het dashboard."],
        ["“Een ander record zit in de weg”", "Een extra A-record of een AAAA-record (IPv6) wijst ergens anders heen, waardoor een deel van de bezoekers niet in de shop terechtkomt. Verwijder het record dat in de melding staat."],
        ["“Eigendoms-TXT nog niet gevonden”", "Maak het TXT-record aan met de naam en waarde uit het dashboard en wacht een paar minuten."],
        ["“Eigendoms-TXT heeft een andere waarde”", "Kopieer de waarde opnieuw uit het dashboard, zonder aanhalingstekens en spaties."],
        [
          "“Dit domein is gekoppeld aan een andere quickshop-winkel”",
          "Iemand heeft het eerder toegevoegd. Is het domein van jou, voeg dan het getoonde TXT-record toe, verwijder elk ander quickshop-verify= TXT-record met dezelfde naam, wacht een paar minuten en voeg het domein opnieuw toe: het gaat dan over naar jouw shop.",
        ],
        ["“Rootdomeinen zijn nog niet beschikbaar”", "Gebruik een subdomein, bijvoorbeeld shop.example.com."],
        [
          "Een certificaat- of privacywaarschuwing in de browser",
          "Wacht een minuut en ververs de pagina; het certificaat wordt bij het eerste bezoek uitgegeven. Blijft de waarschuwing, klik dan op “DNS controleren”: het domein moet de status “Live” hebben.",
        ],
        ["Een gewone pagina “Niet gevonden” op het domein", "Het domein heeft niet de status “Live”: het is nog niet geverifieerd, de shop is nog niet open of de eigenaar heeft geen Pro of Network."],
      ],
    },
  ],
};

export const DOCS_NL = [
  {
    section: "Aan de slag",
    slug: "introduction",
    title: "Introductie",
    summary: "Wat quickshop is en hoe verkopen werkt.",
    blocks: [
      {
        type: "p",
        text: "Met quickshop verkoop je items op je gameserver - ranks, keys, kits en alles wat je maar wilt - en ze worden automatisch geleverd zodra een speler heeft betaald. Op dit moment worden Minecraft Java Edition-servers ondersteund op Spigot en Paper vanaf 1.8.8, Folia vanaf 1.20.1 en netwerken met BungeeCord, Waterfall en Velocity. Andere games volgen later. Details staan in het artikel [Ondersteunde platforms](#platforms).",
      },
      {
        type: "p",
        text: "Het geheel bestaat uit drie delen. In het dashboard maak je shops, producten en betalingen aan. In de shop kopen spelers. De quickshop-plugin op je server haalt betaalde bestellingen op en voert hun commando's uit in de console.",
      },
      {
        type: "p",
        text: "Het geld blijft bij jou. Betalingen lopen via je eigen Stripe-account, quickshop houdt nooit je saldo vast en Stripe betaalt het geld volgens zijn gewone schema uit op je bankrekening. Begin gratis en stap over op Pro of Network wanneer je een lagere commissie of meer shops nodig hebt.",
      },
      {
        type: "note",
        text: "Je hebt een Discord-account nodig om in te loggen, een Stripe-account dat betalingen in jouw land kan ontvangen en een Minecraft-server waarop je plugins mag installeren. Het dashboard is er ook in het Nederlands; namen van knoppen staan hier tussen aanhalingstekens.",
      },
      {
        type: "p",
        text: "Pas begonnen? Lees achtereenvolgens [Een shop aanmaken](#create-a-shop), [Stripe koppelen](#connect-stripe) en [Checklist voor de lancering](#go-live). [Problemen oplossen](#troubleshooting) verzamelt de meest voorkomende meldingen en zegt wat je ermee moet doen.",
      },
    ],
  },
  {
    section: "Aan de slag",
    slug: "create-a-shop",
    title: "Een shop aanmaken",
    summary: "Je eerste shop open je in een minuut.",
    blocks: [
      { type: "p", text: "Log in met Discord, open het dashboard en klik op “Nieuwe winkel”. De wizard vraagt om vijf dingen en toont ernaast een live voorbeeld van je shop:" },
      {
        type: "table",
        columns: ["Stap", "Wat je kiest"],
        rows: [
          ["“Name”", `De naam in de kop van de shop, maximaal ${MAX_SHOP_NAME} tekens.`],
          ["“Spel”", "Minecraft. Andere games volgen later."],
          ["“Valuta”", "De valuta waarin spelers betalen. In die valuta stel je de productprijzen in en die valuta rekent Stripe af. Zie [Valuta's en talen](#currencies-languages)."],
          [
            "“Taal”",
            "De taal van de shop, de winkelwagen, de meldingen en de betaling bij Stripe. In het begin is dat de taal van je browser, en kies je een valuta zoals PLN of JPY, dan stelt de wizard een bijpassende taal voor, tot je er zelf een kiest.",
          ],
          ["“Controleren”", "Controleer alles en klik op “Winkel maken”. “Bewerken” brengt je terug naar een willekeurige stap."],
        ],
      },
      { type: "p", text: "De naam, valuta en taal wijzig je later in de “Instellingen” van de shop." },
      { type: "heading", text: "Na het aanmaken" },
      {
        type: "p",
        text: "Je komt op de pagina van de shop. Daar zie je de totale omzet, een verkoopgrafiek, de omzet van de afgelopen 24 uur, 7 en 30 dagen en het raster “Beheren”: “Producten”, “Servermodi”, “Kortingscodes”, “Tegoedbonnen”, “Bestellingen”, “Team”, “MOTD” en “Instellingen”. “Bewerken” opent de instellingen en “Bekijken” opent de shop in een nieuw tabblad.",
      },
      {
        type: "note",
        text: "Een nieuwe shop is nog niet open. De pagina antwoordt met “not found” en betalingen worden geweigerd totdat je een thema installeert. De banner “Kies een thema” brengt je daar. Zie [Checklist voor de lancering](#go-live).",
      },
      { type: "heading", text: "Hoeveel shops" },
      {
        type: "p",
        text: `Free bevat ${SHOP_LIMIT} shop van jezelf, Pro tot ${PRO_LIMITS.shops} en Network heeft geen limiet in het abonnement, binnen redelijk gebruik. Shops die anderen met je delen, tellen niet mee. Meestal maak je één shop per server of netwerk. Shops die je al hebt, blijven werken na een overstap naar een kleiner abonnement; je kunt alleen geen nieuwe openen.`,
      },
      {
        type: "p",
        text: "Vraagt quickshop je om de actuele documenten te accepteren, lees dan de genoemde documenten, vink het vakje aan en ga verder. Bekijken, je gegevens exporteren en je account verwijderen vragen dat nooit.",
      },
    ],
  },
  {
    section: "Aan de slag",
    slug: "connect-stripe",
    title: "Stripe koppelen",
    summary: "Stel betalingen in voordat je gaat verkopen.",
    blocks: [
      {
        type: "p",
        text: "Open “Portemonnee” in het menu van het dashboard en klik op “Stripe koppelen”. Stripe vraagt op zijn eigen pagina's om je bedrijfsgegevens en bankrekening en stuurt je daarna terug. Zonder dit verkoop je niets, want betalingen komen rechtstreeks op jouw account binnen.",
      },
      {
        type: "table",
        columns: ["Status", "Wat het betekent"],
        rows: [
          ["“Niet gekoppeld”", "Je hebt nog geen Stripe-account. Klik op “Stripe koppelen”."],
          ["“Instellen niet afgerond”", "Stripe heeft nog gegevens nodig. Klik op “Stripe-setup afronden”; de pagina laat zien op hoeveel punten Stripe nog wacht."],
          [
            "“In beoordeling”",
            "De gegevens zijn verstuurd en Stripe controleert ze. Meestal duurt dat hooguit een dag en hoef je niets te doen. Een account in testmodus kan hier blijven staan totdat je het naar de livemodus zet.",
          ],
          ["“Gekoppeld”", "Je kunt verkopen. De pagina toont je land en de valuta van je uitbetalingen."],
        ],
      },
      {
        type: "p",
        text: "De lijst onder de status volgt “Bedrijfsgegevens verstuurd”, “Kaartbetalingen ingeschakeld” en “Uitbetalingen naar je bank ingeschakeld”. “Stripe-dashboard” opent je Stripe-account, waar je betalingen, terugbetalingen, geschillen en uitbetalingen ziet. Na het koppelen zet de schakelaar “FACTUREN VOOR KOPERS” daaronder Stripe-facturen aan voor je verkopen (zie [Facturen en bevestigingen](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop ziet nooit kaartgegevens of Stripe API-sleutels. Eén Stripe-account dient al je shops. Shops die je alleen als teamlid helpt beheren, ontvangen betalingen op het Stripe-account van hun eigenaar, niet op het jouwe.",
      },
    ],
  },
  {
    section: "Aan de slag",
    slug: "go-live",
    title: "Checklist voor de lancering",
    summary: "Alles wat je shop nodig heeft voordat spelers gaan kopen.",
    blocks: [
      {
        type: "steps",
        items: [
          "De pagina “Portemonnee” toont Stripe als “Gekoppeld”.",
          "De shop heeft een thema. Open “Thema's”, kies een thema en installeer het op de shop - daarmee gaat de shop open.",
          "Er is minstens één product met commando's en “Tonen in winkel” aan.",
          "De plugin is geïnstalleerd, de shop-ID en de API-sleutel staan in de configuratie en /quickshop test antwoordt met “Connected to the API successfully.”",
          "De “Instellingen” van de shop tonen “Plugin verbonden” onder “JE SERVER KOPPELEN”.",
          "Doe een proeflevering: genereer één voucher, wissel die in op de shop met je eigen naam en kijk hoe de commando's worden uitgevoerd. Het kost niets en in “Bestellingen” verschijnt het als een gratis bestelling.",
        ],
      },
      {
        type: "p",
        text: "Deel daarna de link van de knop “Bekijken” op de pagina van de shop: https://quickshop.kotelek.dev/shop/<jouw shop-ID>. Linkvoorbeelden op Discord en elders tonen je logo en de naam van je shop.",
      },
    ],
  },

  {
    section: "Jouw shop",
    slug: "shop-settings",
    title: "Shopinstellingen",
    summary: "Elke optie op de pagina “Instellingen”.",
    blocks: [
      {
        type: "p",
        text: "Open je shop en klik op “Instellingen” (of “Bewerken”). Wijzigingen verzamelen zich in de balk onderaan het scherm: “Wijzigingen opslaan” (of Ctrl+S / Cmd+S) slaat ze op, “Verwerpen” gooit ze weg en verlaat je de pagina met niet-opgeslagen wijzigingen, dan krijg je een vraag.",
      },
      {
        type: "table",
        columns: ["Optie", "Wat het doet", "Limieten"],
        rows: [
          ["“Winkelnaam”", "Zichtbaar in de kop van de shop en in linkvoorbeelden.", `Maximaal ${MAX_SHOP_NAME} tekens.`],
          ["“Logo”", "Zichtbaar in de kop van de shop en in linkvoorbeelden.", "PNG, JPG, WEBP of GIF, maximaal 2 MB."],
          ["“Valuta”", "De valuta waarin spelers betalen. Een nieuwe valuta opslaan rekent de prijzen van alle producten om, details hieronder.", `Eén van de ${CURRENCIES.length} ondersteunde valuta's.`],
          [
            "“Winkeltaal”",
            "In deze taal zien spelers de shop, de winkelwagen en de betaling bij Stripe. Productnamen en beschrijvingen blijven zoals jij ze schrijft.",
            `Eén van de ${LOCALES.length} ondersteunde talen.`,
          ],
          [
            "“Netwerkadres”",
            "Het openbare adres waarmee spelers verbinden, bijvoorbeeld play.example.net. De shop toont dan het aantal spelers dat nu online is en de knop “Kopieer IP”. Laat het leeg om beide te verbergen.",
            `Maximaal ${MAX_NETWORK_ADDRESS} tekens.`,
          ],
        ],
      },
      { type: "heading", text: "De valuta wijzigen" },
      {
        type: "p",
        text: "Een nieuwe valuta opslaan vraagt om bevestiging en rekent daarna de prijzen van alle producten en de oorspronkelijke (doorgestreepte) prijzen om tegen de koers van vandaag, afgerond op centen (op hele yen voor JPY). Spelers zien de nieuwe prijzen meteen. Oude bestellingen houden hun eigen valuta. Promocodes met een percentage hoeven niet te veranderen. Ook prijzen van opties, vaste actieprijzen, codes met een vast bedrag, minimumbedragen voor de winkelwagen en het maanddoel worden omgerekend.",
      },
      {
        type: "note",
        text: "Kan de koers van vandaag niet worden opgehaald, dan wordt er niets opgeslagen en toont het dashboard “Today's exchange rate could not be loaded, so nothing was changed.” Probeer het over een paar minuten opnieuw.",
      },
      { type: "heading", text: "Thema" },
      {
        type: "p",
        text: "Het paneel “THEMA” toont het geïnstalleerde thema. Heeft het thema meer dan één kleurenpalet, dan kan de eigenaar hier tussen paletten wisselen en gebruikt de shop meteen de nieuwe kleuren. “Thema wijzigen” opent de themawinkel en “Uiterlijk aanpassen” opent de pagina Look van de shop. Zie [Thema's](#themes) en [Look](#look).",
      },
      { type: "heading", text: "Je server koppelen" },
      {
        type: "p",
        text: "Dit gedeelte leidt je door het instellen van de plugin: “Maak een sleutel voor deze winkel”, “ID kopiëren”, beide waarden in de configuratie van de plugin plakken en het commando /quickshop test. De status eronder verandert zodra de plugin verbinding maakt met quickshop. Zie [De plugin installeren](#install-plugin).",
      },
      { type: "heading", text: "Een shop verwijderen" },
      {
        type: "p",
        text: "Alleen de eigenaar ziet “GEVAARLIJKE ZONE”. “Winkel verwijderen” verwijdert de shop definitief, samen met producten, servermodi, promocodes, vouchers, bestellingen en geüploade afbeeldingen. Wil je de bestelgeschiedenis bewaren, gebruik dan eerst “Vraag je gegevens op” op de pagina “Account”. Verwijderen wordt geweigerd wanneer:",
      },
      {
        type: "list",
        items: [
          "een bestelling een open geschil bij Stripe heeft - wacht tot Stripe het sluit;",
          "een bestelling van de afgelopen 120 dagen, betaald of gratis, niet is geleverd en ook niet is terugbetaald - lever haar eerst, markeer haar als geleverd of betaal het geld terug;",
          "een Stripe-betaling in deze shop nog openstaat of wacht op een uitgestelde betaling, bijvoorbeeld een bankoverschrijving - wacht tot die is betaald of verloopt (betalingen verlopen na ongeveer 30 minuten).",
        ],
      },
    ],
  },
  {
    section: "Jouw shop",
    slug: "currencies-languages",
    title: "Valuta's en talen",
    summary: "Waarin spelers betalen en in welke taal ze lezen.",
    blocks: [
      { type: "heading", text: "Valuta's" },
      {
        type: "p",
        text: `Een shop heeft één valuta: ${CURRENCY_LIST}. Spelers betalen altijd in die valuta - de shop heeft geen valutaschakelaar. Wijkt ze af van de valuta van je uitbetalingen, dan rekent Stripe haar om.`,
      },
      {
        type: "p",
        text: "Elke betaalde bestelling moet na promocodes minstens het minimum van Stripe voor die valuta bedragen. De winkelwagen toont het minimum zolang het totaal lager is en de betaling antwoordt met “De minimale bestelwaarde is ...” met het bedrag. Een gratis bestelling (een code van 100% of een voucher) heeft geen minimum. De prijs van één product valt binnen de bereiken in de tabel.",
      },
      {
        type: "table",
        columns: ["Valuta", "Kleinste betaalde bestelling", "Prijs van één product"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY kent geen decimalen: prijzen zijn in hele yen.",
          "Krijg je Stripe-uitbetalingen in een andere valuta, dan rekent Stripe het totaal om en dat moet ook aan het minimum van die valuta voldoen (bijvoorbeeld 2.00 PLN of 15.00 CZK). Een te klein totaal krijgt de melding “Deze bestelling is lager dan de kleinste betaling die deze winkel kan aannemen. Voeg meer artikelen toe.” Prijzen in de valuta van je uitbetalingen voorkomen dit.",
        ],
      },
      { type: "heading", text: "Talen" },
      { type: "p", text: `De shop spreekt de taal die je in “Instellingen” instelt: ${LANGUAGE_LIST}. Spelers kunnen die niet wijzigen.` },
      {
        type: "p",
        text: "Vertaald worden: knoppen, de winkelwagen, meldingen en fouten en de betaalpagina van Stripe (voor Oekraïens kiest Stripe zelf de taal). Niet vertaald worden: alles wat je zelf invult (shopnaam, producten, servermodi, MOTD), bevestigingsmails en linkvoorbeelden. Juridische documenten bestaan in het Engels en het Pools; de andere talen linken naar de Engelse versie.",
      },
    ],
  },
  {
    section: "Jouw shop",
    slug: "team",
    title: "Mensen uitnodigen voor je shop",
    summary: "Laat je team de shop beheren zonder je inlog te delen.",
    blocks: [
      {
        type: "p",
        text: `Open je shop en klik op “Team” (in het menu van de shop of in het raster “Beheren”) om iemand uit te nodigen om te helpen. Je nodigt uit via een e-mailadres of een Discord-gebruikersnaam - die met de @ waarmee je inlogt, niet de weergavenaam. Teamplekken horen bij het abonnement van de eigenaar van de shop: geen op Free, tot ${PRO_LIMITS.teamMembers} mensen per shop op Pro en ${NETWORK_LIMITS.teamMembers} op Network, openstaande uitnodigingen meegeteld. Wie al in het team zit, blijft na een overstap naar een kleiner abonnement.`,
      },
      {
        type: "steps",
        items: [
          "Open je shop en dan “Team”.",
          "Vul een e-mailadres of een Discord-gebruikersnaam in en klik op “Uitnodigen”.",
          "De uitgenodigde persoon krijgt een e-mail met een link. Is er geen adres om een e-mail naar te sturen, dan komt de link op je klembord en stuur je hem zelf door. “Openstaande uitnodigingen” toont elke link met een kopieerknop.",
          "De persoon logt in met Discord en accepteert de uitnodiging. De shop verschijnt dan in haar of zijn dashboard met het label “Met je gedeeld”.",
        ],
      },
      {
        type: "p",
        text: "Een uitnodiging werkt alleen voor de persoon die erin staat: een uitnodiging per e-mail voor het Discord-account met dat e-mailadres, een uitnodiging per naam voor het account met die Discord-gebruikersnaam. Ze is 7 dagen geldig, tot ze wordt gebruikt of ingetrokken. Je kunt tot 20 uitnodigingen per uur versturen.",
      },
      {
        type: "p",
        text: "Op Pro beheert iedereen in het team de hele shop: producten, servermodi, promocodes, vouchers, MOTD, bestellingen en terugbetalingen. Op Network geef je elke persoon een rol die bepaalt wat die mag doen, bijvoorbeeld supportmedewerkers die bestellingen en leveringen afhandelen, maar geen producten. Een API-sleutel die een teamlid aanmaakt, werkt ook voor deze shop, dus die persoon kan de plugin op een eigen server laten draaien.",
      },
      {
        type: "note",
        text: "Alleen jij, de eigenaar, kunt de shop verwijderen, het thema, het palet of de Look wijzigen, bestellingen handmatig als geleverd markeren en mensen uitnodigen en verwijderen - je abonnement, je andere shops en je Stripe-uitbetalingen blijven van jou. Verwijder je iemand op de pagina “Team”, dan eindigt de toegang meteen, inclusief de API-sleutels van die persoon voor deze shop. Een teamlid kan de shop ook zelf verlaten.",
      },
      { type: "heading", text: "Wanneer een uitnodiging wordt geweigerd" },
      {
        type: "table",
        columns: ["Melding", "Wat te doen"],
        rows: [
          ["“This invitation was sent to ...”", "De persoon is ingelogd met een ander Discord-account. Laat haar of hem inloggen met het uitgenodigde account."],
          ["“Sign out and sign in with Discord again ...”", "quickshop kon de huidige Discord-gebruikersnaam niet uitlezen. Opnieuw inloggen ververst die."],
          ["“Meer dan één account komt overeen met deze Discord-gebruikersnaam”", "Nodig deze persoon uit via e-mail."],
          ["“Deze uitnodiging is niet meer geldig”", "De uitnodiging is verlopen, gebruikt of ingetrokken. Stuur een nieuwe."],
        ],
      },
    ],
  },
  {
    section: "Jouw shop",
    slug: "motd",
    title: "Bericht van de dag (MOTD)",
    summary: "Nieuws en links bovenaan je shop.",
    blocks: [
      {
        type: "p",
        text: "Open je shop en klik op “MOTD”. Zet “Tonen in mijn winkel” aan, vul de velden in die je nodig hebt en sla op (Ctrl+S / Cmd+S). Het voorbeeld toont het bericht op desktop en mobiel. Er wordt niets getoond als de schakelaar uit staat of alle velden leeg zijn.",
      },
      {
        type: "table",
        columns: ["Veld", "Wat het is", "Limiet"],
        rows: [
          ["“Markering”", "Een korte regel op de banner met een toon: “Info”, “Succes”, “Waarschuwing” of “Gevaar”.", `${MOTD_LIMITS.highlight} tekens`],
          ["“Titel”", "Een kop van één regel.", `${MOTD_LIMITS.title} tekens`],
          [
            "“BERICHT”",
            "De hoofdtekst. Ondersteunt **vet**, *cursief*, [label](https://example.com) en regeleinden; al het andere wordt als gewone tekst getoond.",
            `${MOTD_LIMITS.body} tekens`,
          ],
          ["“MELDING”", "Een kleinere notitie, bijvoorbeeld de uren van onderhoud. Ondersteunt vet, cursief en links.", `${MOTD_LIMITS.notice} tekens`],
          ["“Links”", "Knoppen, bijvoorbeeld Discord of Regels.", `Maximaal ${MOTD_LIMITS.links}, labels maximaal ${MOTD_LIMITS.linkLabel} tekens`],
        ],
      },
      { type: "note", text: "Alleen https://-links worden geaccepteerd, zonder gebruikersnaam en wachtwoord in het adres. Waar de MOTD op de pagina verschijnt, hangt af van het thema." },
    ],
  },

  {
    section: "Verkopen",
    slug: "add-products",
    title: "Producten toevoegen",
    summary: "Maak de items die spelers kunnen kopen.",
    blocks: [
      { type: "p", text: `Open “Producten” in je shop en klik op “Product toevoegen”. Een product heeft een naam, een prijs en meestal commando's nodig die het leveren. Free toont tot ${FREE_LIMITS.activeProductsPerShop} producten in een shop en Pro tot ${PRO_LIMITS.activeProductsPerShop}; Network heeft geen limiet in het abonnement. Verborgen producten tellen niet mee.` },
      {
        type: "table",
        columns: ["Veld", "Wat het doet", "Limieten"],
        rows: [
          ["“Name”", "Dit ziet de speler, bijvoorbeeld “VIP-rank”.", `Verplicht, maximaal ${PRODUCT_LIMITS.name} tekens.`],
          ["“Beschrijving”", "Zichtbaar onder de naam in de shop. Regeleinden blijven behouden.", `Optioneel, maximaal ${PRODUCT_LIMITS.description} tekens.`],
          ["“Productafbeelding”", "Zichtbaar naast het product op de pagina van de shop.", "Optioneel. PNG, JPG, WEBP of GIF, maximaal 2 MB."],
          [
            "“Servermodus”",
            "Verschijnt als de shop servermodi heeft. Bestellingen gaan naar de server van die modus. Standaard “Geen specifieke modus, verschijnt onder Alle”.",
            "Zie [Servermodi en netwerken](#server-modes).",
          ],
          ["“Commando's”", "Consolecommando's die de aankoop leveren. Zie [Commando's en variabelen](#commands).", `Tot ${PRODUCT_LIMITS.commands} commando's, samen maximaal ${PRODUCT_LIMITS.action} tekens.`],
          [
            "“Prijs”",
            "De prijs van één stuk in de valuta van de shop. Scheid centen met een punt, bijvoorbeeld 9.99; JPY accepteert hele yen. Het formulier waarschuwt als één stuk minder kost dan de kleinste betaalde bestelling.",
            "Van de kleinste eenheid tot ongeveer 100.000 Amerikaanse dollar in jouw valuta, zie [Valuta's en talen](#currencies-languages).",
          ],
          ["“Oorspronkelijke prijs”", "Bij een aanbieding zichtbaar naast de prijs, doorgestreept.", "Optioneel, moet hoger zijn dan de prijs."],
          [
            "“Limiet per bestelling”",
            "Het maximale aantal stuks van dit product in één bestelling. Vul 1 in voor ranks die een speler maar één keer nodig heeft.",
            `Optioneel, van 1 tot ${PRODUCT_LIMITS.maxPerOrder}. Een leeg veld staat 64 toe.`,
          ],
          ["“Tonen in winkel”", "Uitgeschakeld verbergt het product: spelers kunnen het niet zien of kopen, maar de vouchers ervan werken nog.", "Standaard aan."],
        ],
      },
      { type: "p", text: "Een product zonder commando's kun je verkopen, maar de levering doet dan niets op de server - gebruik dat alleen voor dingen die je zelf uitdeelt." },
      { type: "heading", text: "Producten beheren" },
      {
        type: "list",
        items: [
          "De pagina “Producten” toont elk product met prijs, aanbiedingsprijs, het eerste commando en de labels “Verborgen” en “Max” (limiet per bestelling). Met het zoekveld vind je producten op naam of commando.",
          "“Bewerken” opent het formulier. “Dupliceren” bovenaan het formulier opent een kopie met ingevulde velden en de toevoeging “ (kopie)” in de naam; de kopie ontstaat pas nadat je hebt opgeslagen.",
          "Een prijswijziging staat meteen in de shop. Een speler die het item al in de winkelwagen heeft, betaalt de nieuwe prijs op de pagina van Stripe.",
          "Een product verbergen of verwijderen haalt het meteen uit de verkoop. Een speler die het in de winkelwagen heeft, ziet “Niet meer beschikbaar en uit je winkelwagen gehaald” en kan de rest afrekenen.",
          "Een product verwijderen verwijdert ook de vouchers ervan. Geplaatste bestellingen blijven bestaan en niet-geleverde bestellingen worden nog steeds geleverd met de commando's waarmee ze zijn gekocht.",
        ],
      },
    ],
  },
  {
    section: "Verkopen",
    slug: "import",
    title: "Importeren uit Tebex of CraftingStore",
    summary: "Verhuis categorieën en pakketten in een paar minuten.",
    blocks: [
      {
        type: "p",
        text: "Kom je over van Tebex of CraftingStore? Open “Producten” in je shop en klik op “Importeren”. quickshop leest je catalogus met je sleutel, toont wat het heeft gevonden en kopieert de gekozen pakketten als verborgen producten naar je shop.",
      },
      {
        type: "steps",
        items: [
          "Kies Tebex of CraftingStore en plak je sleutel. Bij Tebex is dat het “Public token” in je creatordashboard, onder “Developers”, “API keys”. Bij CraftingStore is het het token van een van je servers, onder “Servers” in zijn dashboard.",
          "Klik op “Pakketten laden”. De lijst toont de naam, prijs, beschrijving en afbeelding van elk pakket, gegroepeerd per categorie, samen met wat quickshop niet kan kopiëren.",
          "Vink de pakketten aan die je wilt en klik op “Importeren”. Pakketten met dezelfde naam als een product dat al in de shop staat, zijn in het begin uitgevinkt.",
          "De volgende pagina toont wat elk product nog nodig heeft. Open ze één voor één, voeg commando's toe, controleer de prijs en zet “Tonen in winkel” aan.",
        ],
      },
      { type: "heading", text: "Wat er wordt gekopieerd" },
      {
        type: "table",
        columns: ["In je oude shop", "In quickshop"],
        rows: [
          ["Pakketnaam", `De productnaam, maximaal ${PRODUCT_LIMITS.name} tekens.`],
          ["Prijs", "Hetzelfde getal. Het wordt niet omgerekend als je oude shop een andere valuta gebruikte, dus controleer het."],
          ["Beschrijving", `Gewone tekst zonder opmaak (regeleinden en opsommingen blijven behouden), maximaal ${PRODUCT_LIMITS.description} tekens.`],
          ["Afbeelding", "Wordt naar quickshop gekopieerd als Tebex of CraftingStore haar zelf host en het een PNG, JPG, WEBP of GIF tot 2 MB is."],
          [
            "Categorie",
            "Een servermodus met dezelfde naam (maximaal 40 tekens) en zonder intern adres, zodat elke server hem kan leveren. Een subcategorie wordt de modus “Categorie / Subcategorie” en een bestaande modus met dezelfde naam wordt hergebruikt. Een shop kan tot 30 modi hebben; producten boven die limiet komen zonder modus binnen. Zet deze optie uit om zonder modi te importeren.",
          ],
          ["Uitgeschakelde hoeveelheid (Tebex)", "Een limiet per bestelling van 1."],
        ],
      },
      { type: "heading", text: "Wat je handmatig aanvult" },
      {
        type: "list",
        items: [
          "Commando's. Noch Tebex noch CraftingStore geeft de commando's van pakketten aan andere apps, dus elk product komt zonder. Zie [Commando's en variabelen](#commands); de naam van de koper is {player}.",
          "Abonnementen. quickshop verkoopt eenmalige aankopen, dus pakketten van Tebex die alleen als abonnement bestaan, worden niet geïmporteerd; pakketten die op beide manieren worden verkocht, komen binnen als eenmalige aankopen.",
          "Gratis pakketten, pakketten zonder prijs en prijzen buiten het bereik van je shop worden niet geïmporteerd. Deel gratis items uit met een voucher of een promocode van 100%.",
          "Opties, variabelen, limieten per speler, aanbiedingen en kortingen worden niet gekopieerd.",
          "Afbeeldingen die ergens anders worden gehost, worden niet gekopieerd. Upload ze in het productformulier.",
          "Pakketten uit dynamische categorieën van Tebex, die Tebex niet aan andere apps toont.",
        ],
      },
      {
        type: "note",
        text: `De sleutel dient alleen voor deze import. quickshop slaat hem niet op en logt hem niet en verandert niets in je oude shop. Geïmporteerde producten blijven verborgen totdat je “Tonen in winkel” aanzet, dus spelers zien nooit een product zonder commando's. Tot ${MAX_IMPORT_PACKAGES} pakketten per import.`,
      },
    ],
  },
  {
    section: "Verkopen",
    slug: "commands",
    title: "Commando's en variabelen",
    summary: "Wat er op de server wordt uitgevoerd wanneer een bestelling wordt geleverd.",
    blocks: [
      {
        type: "p",
        text: `Een product heeft tot ${PRODUCT_LIMITS.commands} consolecommando's. Ze worden van boven naar beneden in de serverconsole uitgevoerd, één keer per gekocht stuk: een winkelwagen met 3 kistsleutels voert het commando voor de sleutel 3 keer uit. Laat de schuine streep aan het begin weg - de editor markeert hem en stelt voor hem te verwijderen.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variabelen" },
      { type: "p", text: "Typ { in een commando of open “Variabelen” om een variabele in te voegen. Onder elk commando toont de editor hoe het wordt uitgevoerd met voorbeeldwaarden." },
      {
        type: "table",
        columns: ["Variabele", "Wordt vervangen door", "Voorbeeld"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_NL[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} wordt ingevuld door de plugin op je server; ook {{player}} en %player% werken. De rest vult quickshop in bij het plaatsen van de bestelling, dus die werken met elke pluginversie. {price} heeft twee decimalen (voor JPY geen). Al het andere tussen accolades wordt precies zo verstuurd als je het typt, en de editor waarschuwt daarvoor.",
      },
      { type: "heading", text: "Sjablonen" },
      {
        type: "p",
        text: "Sjablonen (“Voorinstellingen”) voegen een kant-en-klaar commando in met het deel geselecteerd dat je meestal aanpast, zodat je alleen hoeft te beginnen met typen. Ze vereisen de plugin die ernaast staat op je server. De namen zijn zoals in het dashboard.",
      },
      {
        type: "table",
        columns: ["Sjabloon", "Plugin", "Commando"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Sneltoetsen in de editor" },
      {
        type: "list",
        items: [
          "Enter voegt eronder een nieuw commando toe en splitst de regel op de plek van de cursor. Backspace in een leeg commando verwijdert het.",
          "Alt+pijl omhoog en Alt+pijl omlaag verplaatsen een commando; de pijlknoppen doen hetzelfde.",
          "Meerdere regels plakken maakt één commando per regel.",
          "Ctrl+Enter of Cmd+Enter slaat het product op.",
          "Tabs en andere stuurtekens worden geweigerd.",
        ],
      },
      { type: "note", text: "Commando's worden naar elke bestelling gekopieerd op het moment dat die wordt geplaatst. Een productwijziging achteraf verandert geen bestellingen die al op levering wachten." },
    ],
  },
  {
    section: "Verkopen",
    slug: "promo-codes",
    title: "Promocodes",
    summary: "Geef korting met codes.",
    blocks: [
      { type: "p", text: "Open “Kortingscodes” in je shop. Vul “Code”, “Korting %” en, als je wilt, “Max. gebruik” in en maak de code aan. Hij werkt meteen in de shop." },
      {
        type: "table",
        columns: ["Veld", "Regels"],
        rows: [
          ["“Code”", `Maximaal ${MAX_CODE_LENGTH} tekens, zonder spaties, uniek in de shop. Wordt in hoofdletters opgeslagen; spelers mogen hem met elke hoofdlettergrootte invoeren.`],
          ["“Korting %”", "Een geheel getal van 1 tot 100."],
          ["“Max. gebruik”", `Leeg betekent onbeperkt, anders van 1 tot ${MAX_USES}. Een gebruik telt mee zodra de betaling met de code start en komt terug als die betaling onbetaald verloopt.`],
        ],
      },
      {
        type: "p",
        text: "Elke code heeft de status “Actief” of “Opgebruikt” en een gebruiksbalk. “Bewerken” wijzigt de korting en de gebruikslimiet; een code verwijderen schakelt hem meteen uit. Een code kan een einddatum hebben; heeft hij die niet, verwijder hem dan wanneer de actie voorbij is.",
      },
      { type: "heading", text: "Bij het afrekenen" },
      {
        type: "list",
        items: [
          "Spelers voeren de code in het veld “Promocode (optioneel)” in de winkelwagen in. De korting verschijnt op de betaalpagina van Stripe.",
          "Het percentage gaat van elk product in de winkelwagen af, per stuk afgerond. Met Pro en Network kan een code ook een vast bedrag korting geven of alleen voor bepaalde producten of categorieën gelden.",
          "Een code van 100% maakt de bestelling gratis: Stripe wordt overgeslagen, er is geen minimum en de bestelling gaat meteen naar levering.",
          "In alle andere gevallen moet het totaal na korting nog steeds de kleinste betaalde bestelling voor jouw valuta halen.",
        ],
      },
      { type: "heading", text: "Codes met een gebruikslimiet" },
      {
        type: "p",
        text: "Wanneer een speler een betaling met een code start, wordt er ongeveer 30 minuten één gebruik voor hem vastgehouden, zodat een code nooit vaker wordt gebruikt dan de limiet toestaat. Een verlaten betaling geeft het gebruik terug zodra Stripe haar laat verlopen. Bij een code met limiet kan één koper, herkend aan het netwerkadres, per half uur één betaling met die code starten (twee bij codes met minstens 20 gebruiken), betaald of niet; een volgende poging ziet “Je bent al aan het afrekenen met deze code. Rond dat af of probeer het later opnieuw.” Voor betalingen met een code met limiet worden alleen methoden aangeboden die direct worden bevestigd, geen overschrijvingen of bonnen die pas na een paar dagen worden verrekend.",
      },
      { type: "note", text: "Daarom kan een code met 1 gebruik maximaal een half uur lang opgebruikt lijken terwijl iemand op de pagina van Stripe zit en niet betaalt." },
    ],
  },
  {
    section: "Verkopen",
    slug: "vouchers",
    title: "Vouchers",
    summary: "Eenmalige codes die een product gratis geven.",
    blocks: [
      { type: "p", text: "Een voucher is een eenmalige code die één stuk van een product gratis geeft. Handig bij wedstrijden, evenementen en bij het helpen van spelers." },
      {
        type: "steps",
        items: [
          "Open “Tegoedbonnen” in je shop. De shop moet minstens één product hebben.",
          "Kies “Product” en “Hoeveel”, tot 50 tegelijk, en klik op “Genereren”.",
          "Kopieer de code of alle nieuwe codes tegelijk en deel ze uit. Codes zien er zo uit: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Spelers wisselen ze in op de pagina van je shop: “Voucher inwisselen”, daarna de code en hun naam in het spel. Betalen is niet nodig. quickshop slaat een gratis bestelling op en de plugin levert die zoals elke andere, waarbij de commando's van het product één keer worden uitgevoerd.",
      },
      {
        type: "list",
        items: [
          "Elke code werkt één keer. De lijst toont “Klaar” of “Ingewisseld” en door wie; filter op “Alle”, “Niet ingewisseld” of “Ingewisseld”.",
          "Vouchers werken ook voor verborgen producten, dus beloningen kunnen buiten de shop blijven.",
          "Een voucher verwijderen schakelt hem meteen uit. Een product verwijderen verwijdert zijn vouchers.",
          "De shop moet open zijn (hij heeft een thema nodig) om vouchers te kunnen inwisselen.",
        ],
      },
    ],
  },
  {
    section: "Verkopen",
    slug: "storefront",
    title: "De pagina van je shop",
    summary: "Wat spelers in de shop zien en doen.",
    blocks: [
      {
        type: "p",
        text: `Je shop draait op /shop/<jouw shop-ID>${DOMAINS ? " en kan ook draaien op je eigen domein (zie [Eigen domein](#custom-domain))" : ""}. De indeling hangt af van het thema. De onderdelen zijn de slogan, het serveradres met het aantal spelers, de MOTD, de producten (met navigatie per servermodus als je die gebruikt) en de topkopers.`,
      },
      { type: "heading", text: "Kopen" },
      {
        type: "steps",
        items: [
          "De speler voegt producten toe aan de winkelwagen. De knop + stopt bij de limiet per bestelling van dat product.",
          "In de winkelwagen vult hij zijn naam in het spel in en, als hij er een heeft, een promocode, en klikt dan op “Afrekenen”.",
          "Hij betaalt op de betaalpagina van Stripe, in de taal en valuta van je shop, met de [betaalmethoden](#payment-methods) die Stripe hem aanbiedt.",
          "Terug in de shop ziet hij “Afrekenen voltooid. Je items worden in-game geleverd zodra de betaling is bevestigd.” De bestelling wordt opgeslagen zodra Stripe de betaling bevestigt, ook als de speler het tabblad sluit, en quickshop stuurt de koper een bevestigingsmail met een link naar het Stripe-bewijs (en naar de factuur als “FACTUREN VOOR KOPERS” aan staat).",
          "De plugin levert de aankoop op je server, meestal binnen een paar seconden. Zie [Hoe levering werkt](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "De naam moet 3 tot 16 letters, cijfers of underscores bevatten - net als namen in Java Edition. De shop controleert dit vóór het betalen of het inwisselen van een voucher, in de taal van de shop; Bedrock-namen met spaties of een punt aan het begin worden geweigerd.",
          "Zolang het totaal van de winkelwagen lager is dan de kleinste betaalde bestelling voor jouw valuta, meldt het betaalvenster dat.",
          "Eén bestelling kan tot 20 verschillende producten en tot 64 stuks van elk bevatten.",
          "De winkelwagen wordt opgeslagen in de browser van de speler en blijft dus bewaard als de pagina wordt ververst.",
          "Als je servermodi gebruikt, kan één winkelwagen producten bevatten uit modi met verschillende serveradressen. De bestelling wordt dan gesplitst in één deel per server en de plugin van elke server levert alleen zijn eigen deel, dus stel serverInternalIp in op elke backend.",
          "Betalingen die pas na een paar dagen worden bevestigd, bijvoorbeeld automatische incasso's, worden geleverd zodra Stripe ze bevestigt.",
        ],
      },
      { type: "heading", text: "Topkopers" },
      {
        type: "p",
        text: "Het onderdeel “Topkopers” toont de vijf spelers die in de shop het meest hebben uitgegeven, met hun skins en totalen in de valuta van de shop. Terugbetaalde bestellingen en bestellingen die zijn betaald in een valuta die de shop niet meer gebruikt, tellen niet mee. Of het onderdeel zichtbaar is, hangt af van het thema.",
      },
      { type: "heading", text: "Het kleine lettertype" },
      {
        type: "p",
        text: "De voettekst van elke shop bevat de zin “quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” (in het Engels, in de bewoording die Mojang vereist) en links naar de voorwaarden, het privacybeleid en het cookiebeleid. Naast de betaalknop leest de speler dat hij koopt van jou, de eigenaar van de shop, en dat quickshop de betaling verzorgt.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Verkopen",
    slug: "themes",
    title: "Thema's",
    summary: "Verander het uiterlijk van je shop.",
    blocks: [
      {
        type: "p",
        text: "Open “Thema's” in het menu van het dashboard om de themawinkel te bekijken. Zoek op naam, auteur, beschrijving of tag, filter op “Alle”, “Free”, “Premium”, “In gebruik” of een tag en sorteer op “Aanbevolen”, “Naam A tot Z” of “Nieuwste versie”.",
      },
      {
        type: "p",
        text: "Open een thema om schermafbeeldingen, een live voorbeeld en een vergelijking naast elkaar (“Naast elkaar vergelijken”) te zien. Kies bij “INSTALLEREN OP EEN WINKEL” een shop en, als het thema die heeft, een kleurenpalet, en bevestig dan. De shop verandert meteen; producten, bestellingen en instellingen blijven ongewijzigd.",
      },
      {
        type: "list",
        items: [
          "Het eerste thema installeren opent een nieuwe shop voor spelers.",
          "Alleen de eigenaar van de shop kan een thema installeren of het palet wijzigen. Teamleden kunnen het voorbeeld bekijken, maar niet installeren.",
          `Een palet is een andere set kleuren voor dezelfde indeling. Een thema heeft een standaardpalet en tot ${MAX_PALETTES} extra. Paletten wissel je op elk moment in de “Instellingen” van de shop.`,
          "Een thema met het label “Uit de roulatie” blijft werken waar het is geïnstalleerd, maar als je naar een ander thema overstapt, kun je er niet meer naar terug.",
        ],
      },
      { type: "heading", text: "Premiumthema's" },
      {
        type: "p",
        text: "Thema's die in de themawinkel het label “Premium” hebben, nu Forge, Nebula, Obsidian, Prism en Realm, zitten in de abonnementen Pro en Network op het account van de eigenaar van de shop, betaald of toegekend.",
      },
      {
        type: "list",
        items: [
          "Free-accounts kunnen ze openen, het live voorbeeld bekijken en vergelijken, maar niet installeren.",
          "Geen enkel abonnement laat toe een premiumthema als uitgangspunt in “Ontwerp je eigen” te gebruiken, en een concept dat met zo'n thema is begonnen, kan niet worden ingediend.",
          "Look werkt op premiumthema's net zo als op elk ander thema.",
          "Eindigt het betaalde abonnement van de eigenaar, dan houden zijn shops het premiumthema, maar tonen ze het standaarduiterlijk totdat de eigenaar weer Pro of Network heeft.",
          "Hetzelfde geldt als een toegekend Pro of Network eindigt.",
        ],
      },
      { type: "note", text: "Een shop waarvan de auteur het thema heeft verwijderd, draait ook verder met het standaarduiterlijk. Een ander thema installeer je op elk moment." },
    ],
  },
  {
    section: "Verkopen",
    slug: "look",
    title: "Uiterlijk (Look)",
    summary: "Maak de shop op elk thema naar je hand.",
    blocks: [
      {
        type: "p",
        text: "Open “Uiterlijk” in het menu van de shop of “Uiterlijk aanpassen” in de “Instellingen” van de shop. Look verandert alleen die ene shop bovenop het thema, zonder dat je een eigen thema hoeft te bouwen, en werkt met elk thema, ook premium, op elk abonnement. Alleen de eigenaar van de shop kan het wijzigen; teamleden zien het alleen om te lezen.",
      },
      {
        type: "list",
        items: [
          "“Kleuren”: de paletten van het thema en je eigen accent- en markeerkleuren. Bij het accent zie je hoe goed leesbaar het is op de achtergrond van de pagina.",
          "“Typografie”: de lettertypen voor tekst en koppen.",
          "“Koptekst”: de stijl van de kop, een vastgezette kop en de stijl van het welkomstonderdeel.",
          "“Producten”: indeling, aantal kolommen, kaartstijl, productkaart en prijsbadge.",
          "“Navigatie en knoppen”: navigatie per categorie, stijl en vorm van de knoppen.",
          "“Onderdelen”: de volgorde van de onderdelen van de shop.",
          "“Voettekst en beweging”: de stijl van de voettekst en de ingangsanimaties.",
        ],
      },
      {
        type: "p",
        text: "Het voorbeeld naast de instellingen is je echte shop met je eigen producten, op desktop of mobiel. Wijzigingen zie je daar meteen, maar spelers zien ze pas nadat je op “Opslaan” (Ctrl+S) hebt geklikt. “Thema-standaard” bij een instelling zet de waarde van het thema terug; “Alles terugzetten” wist alle wijzigingen. Verlaat je de pagina met niet-opgeslagen wijzigingen, dan krijg je een vraag.",
      },
      { type: "note", text: "Je Look blijft behouden na een palet- of themaupdate. Hij hoort bij het thema dat de shop op dat moment gebruikt, dus kijk na een themawissel opnieuw naar Look." },
    ],
  },
  {
    section: "Verkopen",
    slug: "theme-editor",
    title: "Ontwerp je eigen thema",
    summary: "Bouw een thema en dien het in bij de themawinkel.",
    blocks: [
      {
        type: "p",
        text: "Klik op “Ontwerp je eigen” in de themawinkel. Concepten zie alleen jij en ze veranderen nooit een draaiende shop; je kunt er tot 20 hebben. Begin met “Leeg” of met een gratis thema. Premiumthema's kunnen op geen enkel abonnement als uitgangspunt dienen en een concept dat met zo'n thema is begonnen, kan niet worden ingediend.",
      },
      {
        type: "p",
        text: "De editor groepeert alle opties: “Details” (naam, slug, beschrijving, versie, tags), “Kleuren”, “Paletten”, “Typografie”, “Indeling” (kop, welkomstonderdeel, productindeling en kolommen, volgorde van de onderdelen), “Onderdelen” (knoppen, velden, kaarten, afrondingen, beweging), “Responsief” en “Eigen CSS”. Het voorbeeld ernaast gebruikt voorbeeldproducten op desktop-, tablet- en telefoonbreedte. Wijzigingen worden vanzelf opgeslagen, Ctrl+S / Cmd+S slaat meteen op en “Terugzetten naar basis” gaat terug naar het thema waarmee het concept begon.",
      },
      { type: "heading", text: "Regels voor eigen CSS" },
      {
        type: "list",
        items: [
          "Elke selector begint met .qs-store en gebruikt klassen van de shop zelf. Geen id's, geen * en geen !important.",
          "Niet toegestaan: url(), @import, @font-face, position fixed of sticky, content met aanhalingstekens en al het andere dat bestanden laadt.",
          "@media is de enige @-regel, met maximaal 4 queries in één regel. @-regels mogen niet genest worden.",
          "Tot 64 KB CSS. Fouten staan onder de editor, samen met wat je moet verbeteren.",
        ],
      },
      { type: "heading", text: "Hoe je in de themawinkel komt" },
      {
        type: "p",
        text: "Een concept kun je niet direct op een shop installeren. Koppel GitHub (“GitHub koppelen”) en klik dan op “Indienen ter beoordeling”: quickshop opent een pull request naar de openbare repository quickshop-themes onder jouw GitHub-naam. Het thema doorloopt “Ingediend”, “In beoordeling”, “Goedgekeurd” en “Gepubliceerd”; een afwijzing komt met een notitie en ontgrendelt het concept voor wijzigingen. Na publicatie is het een gratis thema in de winkel dat iedereen, ook jij, kan installeren. “Status verversen” in “Mijn inzendingen” controleert de pull request; sluit je hem op GitHub, dan wordt de inzending ingetrokken.",
      },
      {
        type: "p",
        text: "Om een thema weg te halen, verwijder je het uit je concepten of gebruik je “Verwijdering aanvragen” in “Mijn inzendingen”. Een gepubliceerd thema verdwijnt meteen uit de themawinkel en wordt verwijderd nadat een beheerder het heeft bevestigd; shops die het gebruiken, gaan over op het standaarduiterlijk.",
      },
    ],
  },

  {
    section: "De plugin",
    slug: "platforms",
    title: "Ondersteunde platforms",
    summary: "Op welke servers, proxy's en versies de plugin draait.",
    blocks: [
      {
        type: "p",
        text: "Eén JAR-bestand van de plugin ondersteunt alle ondersteunde platforms. Het is gebouwd voor Java 8, dus het laadt zowel op oude als op nieuwe servers; alleen het Velocity-deel vereist Java 17. Alleen Minecraft Java Edition wordt ondersteund.",
      },
      {
        type: "table",
        columns: ["Platform", "Versies", "Waar je hem installeert"],
        rows: [
          ["Spigot en Paper en hun forks", "Minecraft 1.8.8 en nieuwer", "Op elke server die bestellingen levert."],
          ["Folia", "1.20.1 en nieuwer", "Op elke server die bestellingen levert. De plugin herkent Folia zelf en gebruikt de schedulers ervan."],
          ["Velocity", "Gebouwd voor de Velocity-API 3.4, Java 17", "Optioneel, op de proxy, voor producten waarvan de commando's proxycommando's zijn. Backendservers hebben de plugin nog steeds nodig."],
          ["BungeeCord en Waterfall", "Geen plugin op de proxy", "Niet op de proxy. Installeer hem op elke backendserver."],
        ],
      },
      {
        type: "p",
        text: "De shop accepteert alleen namen uit Java Edition: 3 tot 16 letters, cijfers of underscores. Namen met spaties of een punt aan het begin, zoals Bedrock-spelers die vaak hebben, worden geweigerd.",
      },
      { type: "heading", text: "BungeeCord- en Waterfall-netwerken" },
      {
        type: "steps",
        items: [
          "Laat de proxy zoals hij is. Er is geen pluginversie voor BungeeCord of Waterfall.",
          "Zet hetzelfde JAR-bestand in de map plugins van elke backendserver die bestellingen moet leveren, met op elk dezelfde shopId en API-sleutel.",
          "Voeg in de shop voor elke backend een servermodus toe met het interne adres ervan en zet op elke backend serverInternalIp op dat adres.",
          "Wijs elk product een modus toe, zodat elke bestelling op haar eigen backend wordt uitgevoerd. Zie [Servermodi en netwerken](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Commando's worden altijd in de console van de backendserver uitgevoerd. Een beloning voor alle servers van het netwerk vereist een commando dat vanaf een backend werkt, bijvoorbeeld een LuckPerms-commando als LuckPerms de gegevens deelt tussen je backends.",
      },
      { type: "heading", text: "Velocity-netwerken" },
      {
        type: "p",
        text: "Installeer de plugin op elke backend, zoals hierboven. Hetzelfde JAR-bestand kun je ook op de Velocity-proxy zetten voor producten waarvan de commando's proxycommando's zijn, en de proxy een eigen modus geven. Zie [De plugin installeren](#install-plugin).",
      },
    ],
  },
  {
    section: "De plugin",
    slug: "install-plugin",
    title: "De plugin installeren",
    summary: "Koppel je server aan quickshop.",
    blocks: [
      {
        type: "p",
        text: "De plugin draait op je server, vraagt quickshop regelmatig om betaalde bestellingen en voert hun commando's uit. Eén JAR-bestand werkt op Spigot, Paper en hun forks vanaf Minecraft 1.8.8, op Folia vanaf 1.20.1 en op Velocity-proxy's (gebouwd voor de Velocity-API 3.4, Java 17). Bij BungeeCord en Waterfall installeer je hem op de backendservers, niet op de proxy (zie [Ondersteunde platforms](#platforms)). Je downloadt hem met de knop “Downloaden” op de pagina van de shop of via de releases van de plugin op GitHub.",
      },
      {
        type: "steps",
        items: [
          "Zet het JAR-bestand in de map plugins van de server en start de server één keer, zodat plugins/quickshop/config.yml wordt aangemaakt.",
          "Maak een API-sleutel aan: “Maak een sleutel voor deze winkel” op de pagina “Instellingen” van de shop (werkt alleen voor die shop) of “Nieuwe sleutel” op de pagina “Account” (werkt voor elke shop die je hebt of helpt beheren). Kopieer hem meteen - hij wordt maar één keer getoond.",
          "Kopieer de ID van de shop met de knop “ID kopiëren” op dezelfde pagina “Instellingen”.",
          "Plak beide in config.yml als shopId en apiKey.",
          "Typ /quickshop reload of herstart de server.",
          "Typ /quickshop test. Het antwoord “Connected to the API successfully.” betekent dat het klaar is.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<gekopieerde sleutel>'" },
      {
        type: "p",
        text: "/quickshop test vereist de permissie quickshop.test, die operators standaard hebben, en werkt ook vanuit de console. “Couldn't connect. Check your shopId and apiKey.” betekent dat quickshop dit paar heeft geweigerd: de sleutel is onjuist of verwijderd, de shop-ID bevat een typefout of de sleutel hoort bij een andere shop. Dezelfde melding verschijnt als quickshop met een fout antwoordt, dus zijn beide goed, probeer het dan iets later opnieuw. Meer dan 20 tests per minuut voor één shop geven “quickshop is rate limiting this shop right now.” met erbij hoelang je moet wachten.",
      },
      {
        type: "p",
        text: "“Instellingen” en de pagina “Account” tonen wanneer de plugin voor het laatst met quickshop verbinding maakte: “Plugin connected, last seen ...”, “Last contact ...” (meer dan een dag geleden, dus de server staat waarschijnlijk uit) of “Er is nog geen plugin verbonden”. Een sleutel met het label “Nooit gebruikt” heeft quickshop nooit bereikt.",
      },
      {
        type: "note",
        text: "Houd de API-sleutel geheim. quickshop bewaart alleen de vingerafdruk ervan, daarom zie je de volledige sleutel maar één keer. Raak je hem kwijt, verwijder hem dan op de pagina “Account” en maak een nieuwe aan.",
      },
      { type: "heading", text: "Op een Velocity-proxy" },
      {
        type: "p",
        text: "Hetzelfde JAR-bestand werkt ook op de proxy, voor producten waarvan de commando's proxycommando's zijn, bijvoorbeeld lpv user {player} parent add vip voor LuckPerms op Velocity. Backendservers leveren hun bestellingen nog steeds met het JAR-bestand in hun eigen map plugins.",
      },
      {
        type: "steps",
        items: [
          "Zet het JAR-bestand in de map plugins van de proxy en start de proxy één keer, zodat plugins/quickshop/config.yml wordt aangemaakt.",
          "Vul shopId en apiKey op dezelfde manier in. De proxy kan dezelfde sleutel gebruiken als de backends.",
          "Typ /quickshopv reload en daarna /quickshopv test.",
        ],
      },
      { type: "p", text: "De proxy voert elk commando uit in zijn eigen console. Leveren ook de backends bestellingen, geef de proxy dan een eigen servermodus, zie [Servermodi en netwerken](#server-modes)." },
      {
        type: "note",
        text: "Op Folia hoef je niets extra in te stellen: de plugin herkent Folia zelf en gebruikt de regioschedulers ervan. Folia voert elk consolecommando uit in de globale regio, dus een productcommando dat iets bij een speler verandert, moet zelf met Folia overweg kunnen.",
      },
    ],
  },
  {
    section: "De plugin",
    slug: "plugin-config",
    title: "Pluginconfiguratie",
    summary: "Elke optie in config.yml en elk commando.",
    blocks: [
      {
        type: "p",
        text: "De configuratie staat in plugins/quickshop/config.yml. Ontbrekende of verkeerd getypte sleutels vallen bij het opstarten en na /quickshop reload terug op de standaardwaarden, en dat commando past ook meteen het nieuwe controle-interval toe. Op Velocity overschrijft de plugin config.yml nooit, dus je opmerkingen blijven staan: een ontbrekende of foute sleutel wordt bij het opstarten en na /quickshopv reload in het log vermeld en de plugin gebruikt de standaardwaarde.",
      },
      {
        type: "table",
        columns: ["Sleutel", "Wat het doet", "Standaard"],
        rows: [
          ["shopId", "De shop waarvoor deze server bestellingen levert. Kopieer hem uit de “Instellingen” van de shop.", "leeg"],
          ["apiKey", "De API-sleutel van deze shop. Zolang een van beide leeg is, vraagt de plugin nergens om.", "leeg"],
          [
            "serverInternalIp",
            "Alleen in netwerken: het interne adres van de modus van deze server, precies zoals in de modus, bijvoorbeeld 10.0.0.5:25565, of proxy op een Velocity-proxy die bestellingen levert. Laat leeg op een losse server.",
            "leeg",
          ],
          ["checkIntervalSeconds", "Hoe vaak er naar nieuwe bestellingen wordt gevraagd, in seconden.", "5, minimaal 3"],
          [
            "deliverToOfflinePlayers",
            "true levert ook als de koper offline is; false houdt de bestelling vast totdat de koper online is: op Spigot, Paper en Folia op deze server, op Velocity op een willekeurige server van het netwerk. Zie [Hoe levering werkt](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true kondigt de aankoop aan iedereen aan, op Velocity aan elke speler in het netwerk; false meldt het alleen aan de koper en, als die offline is, aan niemand.", "true"],
          ["boughtMessage", "De regels die bij een aankoop worden verstuurd. %player% is de koper en %item% het product. Een lege lijst stuurt niets.", "bericht van 4 regels"],
          ["debug", "Meer details in het serverlog.", "false"],
          ["update-check.enabled", "Zoekt op GitHub naar een nieuwere release van de plugin. Resultaten komen alleen in de console.", "true"],
          ["update-check.interval-hours", "Uren tussen controles; 0 controleert alleen bij het opstarten.", "24, in het bereik van 1 tot 720"],
          ["update-check.download", "Downloadt daarnaast een nieuwer JAR-bestand naar plugins/quickshop/updates/ en controleert het. Je vervangt het handmatig.", "false"],
        ],
      },
      { type: "heading", text: "Commando's" },
      {
        type: "table",
        columns: ["Commando", "Wat het doet", "Permissie"],
        rows: [
          ["/quickshop help", "Toont de commando's. /qs is een kortere alias voor /quickshop.", "geen"],
          ["/quickshop test", "Controleert of shopId en apiKey een geldig paar vormen.", "quickshop.test (operators)"],
          ["/quickshop reload", "Laadt config.yml opnieuw.", "quickshop.reload (operators)"],
          ["/quickshopv help, test, reload", "Dezelfde commando's op een Velocity-proxy, zodat ze /quickshop op de backends nooit overschaduwen. /qsv is een kortere alias.", "dezelfde permissies"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin geeft beide permissies. Velocity kent geen operators, dus geef ze daar via een permissieplugin, bijvoorbeeld LuckPerms; de proxyconsole kan deze commando's altijd uitvoeren. De plugin verbindt altijd met https://quickshop.kotelek.dev; er is geen adres om in te stellen. De oude sleutel apiBaseUrl wordt genegeerd en Spigot, Paper en Folia verwijderen hem bovendien uit de configuratie.",
      },
      { type: "heading", text: "Updates" },
      {
        type: "p",
        text: "Staat update-check.enabled aan, dan vraagt de plugin GitHub om de nieuwste release van de quickshop-plugin, slaat testreleases over en schrijft alleen in de console als er een nieuwere is. Er verandert niets vanzelf.",
      },
      {
        type: "p",
        text: "Met update-check.download: true downloadt de plugin daarnaast het nieuwe JAR-bestand naar plugins/quickshop/updates/ en controleert het: SHA-256 met de controlesom die GitHub voor de release publiceert (overgeslagen als de release er geen heeft), de grootte en of het echt een pluginbestand is. Het draaiende JAR-bestand wordt nooit vervangen. Om te updaten stop je de server, vervang je het JAR-bestand in de map plugins en start je de server opnieuw.",
      },
    ],
  },
  {
    section: "De plugin",
    slug: "delivery",
    title: "Hoe levering werkt",
    summary: "Wat er na een aankoop gebeurt.",
    blocks: [
      {
        type: "p",
        text: "Zodra Stripe de betaling bevestigt, slaat quickshop de bestelling op samen met haar commando's. Om de paar seconden (checkIntervalSeconds) vraagt de plugin om niet-geleverde bestellingen, claimt elk ervan (quickshop markeert het meteen als geleverd, dus geen enkele andere server pakt het) en voert dan de commando's in de console uit. Een betaalde bestelling is meestal binnen een paar seconden in het spel.",
      },
      {
        type: "list",
        items: [
          "Server uit op het moment van de aankoop: de bestelling wacht bij quickshop en wordt geleverd zodra de plugin er de volgende keer om vraagt.",
          "Koper offline: standaard wordt de bestelling toch geleverd. Zie hieronder “Wanneer de koper offline is”.",
          "Elk commando van elk product wordt één keer per gekocht stuk uitgevoerd, na elkaar, maximaal 50 commando's per servertick. Een commando dat mislukt, komt in het log en de rest wordt toch uitgevoerd.",
          "Na een aankoop stuurt de plugin boughtMessage naar iedereen of alleen naar de koper.",
          "Op een Velocity-proxy worden bestellingen één voor één in de proxyconsole uitgevoerd en een commando dat langer dan 30 seconden duurt, wordt in het log vermeld voordat het volgende begint.",
          "Een bestelling waarvan de naam geen geldige Minecraft-naam is, wordt nooit uitgevoerd en blijft niet geleverd; ze komt één keer in het log.",
          "Terugbetaalde bestellingen worden nooit geleverd. Een bestelling met een open geschil wordt vastgehouden totdat Stripe het geschil sluit.",
        ],
      },
      { type: "heading", text: "Wanneer de koper offline is" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, de standaardinstelling, voert de commando's uit, ook als de koper niet online is. Een commando dat een speler in het spel nodig heeft, bijvoorbeeld give, werkt niet als de speler offline is, dus gebruik commando's die ook voor offline spelers werken, zoals LuckPerms-commando's.",
          "Bij false controleert de plugin dit vóór het claimen: de bestelling van een offline koper blijft bij quickshop als “Wachtend” staan en wordt bij volgende verzoeken opnieuw bekeken, en geleverd zodra de plugin erop stuit terwijl de koper online is.",
          "Op Spigot, Paper en Folia betekent online op deze server, dus in een netwerk moet de koper op de backend zitten die de bestelling levert. Op een Velocity-proxy betekent het op een willekeurige server van het netwerk.",
          "Deze instelling geldt per server, in zijn config.yml, en dekt elke bestelling die die server levert. Je kunt haar niet per product instellen.",
          "Verlaat de koper het spel tussen het claimen en het uitvoeren van de commando's, dan wacht de bestelling in het leveringslogboek van de plugin, ook al toont het dashboard al “Afgeleverd”, en wordt ze uitgevoerd als de koper terugkomt. Vullen 256 van zulke bestellingen het logboek, dan worden de oudste toch geleverd, met een waarschuwing in de console.",
        ],
      },
      { type: "heading", text: "Eén keer geclaimd" },
      {
        type: "p",
        text: "Elke claim heeft een token dat de plugin in plugins/quickshop/delivery-journal.json opslaat voordat hij het verzoek doet. Gaat het antwoord op een claim onderweg verloren, dan claimt de plugin de bestelling opnieuw met hetzelfde token. Crasht de server midden in een bestelling, dan gaat de plugin verder vanaf het laatst opgeslagen commando, en het commando dat tijdens de crash liep, wordt niet opnieuw uitgevoerd: het staat in het serverlog, zodat je het kunt controleren en zelf kunt uitvoeren. Een bestelling waarvan het logboek na het claimen verloren gaat, wordt als geleverd gemarkeerd maar niet uitgevoerd, dus houd plugins/quickshop op een schijf die een herstart overleeft. Een andere server, of een claim zonder token, krijgt als antwoord dat de bestelling al is geleverd. Bewerk het logboek niet terwijl de server draait.",
      },
      {
        type: "note",
        text: "De plugin leest bestellingen in pagina's van maximaal 50 stuks en maximaal 512 KiB. Een bestelling die te groot is voor één pagina wordt zonder commando's weergegeven en nooit geclaimd: voer haar commando's zelf uit en gebruik dan “Markeren als afgeleverd” in de bestelling. De bestellingen erna worden gewoon geleverd.",
      },
      { type: "p", text: "De pagina van de bestelling in het dashboard toont “Afgeleverd” met de tijd of “Niet afgeleverd”, de server waarheen de bestelling wordt gestuurd en de exacte commando's die erin zitten." },
    ],
  },
  {
    section: "De plugin",
    slug: "server-modes",
    title: "Servermodi en netwerken",
    summary: "Bestellingen sturen in een BungeeCord-, Waterfall- of Velocity-netwerk.",
    blocks: [
      {
        type: "p",
        text: "Heb je een netwerk met meerdere backendservers - SkyBlock, BedWars enzovoort - achter BungeeCord, Waterfall of Velocity? Open “Servermodi” in je shop en voeg voor elk een modus toe: een logo, “Naam van de modus” en “Intern adres” van die backendserver.",
      },
      {
        type: "steps",
        items: [
          "Voeg één modus per backendserver toe, elk met zijn interne adres, bijvoorbeeld 10.0.0.5:25565.",
          "Installeer de plugin op elke backendserver, met dezelfde shopId.",
          "Zet in de configuratie van elke server serverInternalIp op het adres van die server. Het moet precies met de modus overeenkomen - dezelfde tekst, dezelfde hoofdletters, dezelfde poort.",
          "Wijs elk product een “Servermodus” toe.",
        ],
      },
      {
        type: "p",
        text: "Elke bestelling wordt gestuurd naar het adres van de modus van haar producten en een backend voert alleen bestellingen uit die aan hem zijn gericht. In de shop kiezen spelers een modus en zien ze de producten ervan; modi zonder producten worden niet getoond. Eén winkelwagen kan producten uit meerdere modi bevatten; de bestelling wordt dan gesplitst in één deel per server.",
      },
      {
        type: "p",
        text: "Verandert een modus tijdens het betalen, dan kan een betaalde bestelling producten voor meerdere servers bevatten. quickshop splitst haar dan: elke server krijgt alleen de commando's van zijn eigen producten, als aparte levering, en de bestelling heeft de status “Afgeleverd” zodra elk deel is geleverd. De pagina van de bestelling toont de delen onder “LEVERINGEN”. Dit werkt met elke pluginversie.",
      },
      { type: "heading", text: "Leveren op een Velocity-proxy" },
      {
        type: "p",
        text: "Op Velocity kan de plugin ook op de proxy zelf draaien, voor producten waarvan de commando's proxycommando's zijn, bijvoorbeeld lpv user {player} parent add vip. Voeg een modus voor de proxy toe met een intern adres, bijvoorbeeld proxy, zet serverInternalIp: 'proxy' in de config.yml van de proxy en wijs elk product een modus toe. Zonder dat kan de proxy een bestelling claimen die voor een backend bedoeld is, en een commando als give bestaat niet in de proxyconsole.",
      },
      {
        type: "p",
        text: "De proxy voert alleen bestellingen van zijn eigen modus en bestellingen zonder modus uit, en beschouwt de koper als online wanneer hij op een willekeurige server van het netwerk zit. Backends houden hun modi zoals hierboven.",
      },
      { type: "heading", text: "Regels die je moet kennen" },
      {
        type: "list",
        items: [
          "Een product zonder modus (“Geen specifieke modus, verschijnt onder Alle”) heeft geen adres. Zijn bestellingen gaan naar de backend die ze als eerste claimt. Wijs in een netwerk elk product een modus toe, tenzij elke server het kan leveren.",
          "Een backend met een lege serverInternalIp voert elke bestelling uit, ook die voor andere servers. Stel hem in een netwerk op elke backend in.",
          "Een modus zonder intern adres werkt als geen modus: zijn bestellingen worden door elke server geleverd. Gebruik dat om producten in de shop te groeperen zonder bestellingen te sturen.",
          "Het adres van een modus wijzigen verplaatst zijn wachtende bestellingen naar het nieuwe adres en het dashboard meldt hoeveel dat er waren. Bestellingen die de plugin al heeft geclaimd, blijven waar ze zijn uitgevoerd. Zet ook serverInternalIp op de server op het nieuwe adres. Gebruikt een andere modus nog het oude adres, dan worden alleen bestellingen verplaatst die uitsluitend uit producten van deze modus bestaan.",
          "Een modus verwijderen verplaatst zijn producten naar “Alle”, zonder modus.",
          "Tot 30 modi per shop, namen tot 40 tekens, adressen tot 100.",
        ],
      },
      { type: "note", text: "Een losse server heeft hier niets van nodig - laat “Servermodi” leeg en serverInternalIp leeg, en elke bestelling wordt op die ene server geleverd." },
    ],
  },
  {
    section: "De plugin",
    slug: "player-count",
    title: "Live spelersaantal",
    summary: "Toon hoeveel spelers online zijn.",
    blocks: [
      {
        type: "p",
        text: "Stel in de “Instellingen” van de shop het “Netwerkadres” in - het openbare adres waarmee spelers verbinden (in een netwerk je proxy, bijvoorbeeld play.example.net). De pagina van de shop toont dan hoeveel spelers online zijn, en de knop “Kopieer IP”. Laat leeg om beide te verbergen.",
      },
      {
        type: "p",
        text: "Het aantal komt van een openbare statusdienst voor Minecraft-servers, wordt ongeveer een minuut onthouden en ververst zichzelf zolang de pagina open is. Is de server onbereikbaar, dan verdwijnt het aantal en zie je alleen het adres.",
      },
      { type: "note", text: "Dit is het openbare adres, niet het interne adres van een servermodus." },
    ],
  },
  {
    section: "De plugin",
    slug: "api-keys",
    title: "API-sleutels",
    summary: "Wat een sleutel kan en welke API achter de plugin zit.",
    blocks: [
      {
        type: "table",
        columns: ["Sleutel", "Waar", "Werkt voor"],
        rows: [
          ["Shopsleutel", "“Instellingen” van de shop, “Maak een sleutel voor deze winkel”", "Alleen die shop."],
          ["Accountsleutel", "“Account”, “Sleutels”, “Nieuwe sleutel”", "Elke shop die je hebt of helpt beheren, nu en in de toekomst."],
        ],
      },
      {
        type: "list",
        items: [
          "Je kunt tot 10 sleutels hebben en er tot 10 per uur aanmaken. Een sleutel heeft 64 tekens; quickshop bewaart alleen de vingerafdruk en de eerste 8 tekens, daarom zie je hem maar één keer volledig.",
          "De pagina “Account” toont elke sleutel met zijn bereik (“Al je winkels” of “Alleen” en de naam van een shop) en de datum van het laatste gebruik. Een sleutel die je daar verwijdert, werkt meteen niet meer.",
          "Een sleutel kan alleen niet-geleverde bestellingen opvragen, ze claimen, een mislukt commando melden en de verbinding testen. Hij verandert geen producten, doet geen terugbetaling en ziet geen uitbetalingen.",
          "Toegang wordt bij elk verzoek gecontroleerd: een sleutel werkt niet meer voor een shop die je verlaat. Sleutels worden samen met het account verwijderd en shopsleutels samen met de shop.",
        ],
      },
      { type: "heading", text: "Voor je eigen tools" },
      { type: "p", text: "De plugin gebruikt vier endpoints en je kunt ze ook zelf aanroepen. Stuur de sleutel mee in de header x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Wat het doet"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Controleert de sleutel en de shop-ID. Antwoordt met de naam van de shop."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Niet-geleverde, niet-terugbetaalde bestellingen zonder geschil, oudste eerst: id, product, nickname, server en actions (commando's). Optioneel limit (van 1 tot 50), ip (alleen bestellingen voor dat adres of zonder adres, plus het deel van deze server in bestellingen voor meerdere servers) en cursor (next_cursor van de vorige pagina).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Claimt een bestelling: JSON { shop_id, order_id, claim_token }. Antwoordt claimed: true, 409 already_delivered, refunded, disputed of oversized, 404 Order not found of 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Een bestelling waarvan de producten naar meerdere servers gaan, wordt getoond als één vermelding per server, met de ID <order id>~<part>; elk claim je als een gewone bestelling. Het claimen van alleen de bestelling-ID wordt geweigerd met code 409.",
      },
      {
        type: "p",
        text: "Fouten: 400 voor een ontbrekende of onjuiste shop_id, order_id of claim_token, 401 Missing API key of Invalid API key, 404 No shop with that id for this key en 429 met de header Retry-After (in seconden) als een shop te vaak vraagt: 20 tests, 180 bestellijsten en 300 claims per minuut, gezamenlijk voor alle servers van de shop. Het laatste gebruik en het laatste contact veranderen alleen bij verzoeken die de controle van sleutel en limiet doorstaan.",
      },
      { type: "heading", text: "Meldingen van nieuwere plugins" },
      { type: "p", text: "Nieuwere versies van de plugin kunnen quickshop wat meer vertellen. Dat is allemaal optioneel: pluginversies ouder dan 1.10.0 sturen niets hiervan en werken ongewijzigd. Bij het opvragen van bestellingen kan de plugin deze parameters meesturen. quickshop slaat ze hooguit één keer per minuut per server op en toont ze op de pagina “Servers” van de shop. Een waarde die quickshop niet kan lezen, wordt genegeerd en het verzoek wordt gewoon beantwoord." },
      {
        type: "table",
        columns: ["Parameter", "Waarde"],
        rows: [
          ["players", `Spelers online, een geheel getal tot ${(100000).toLocaleString("nl-NL")}.`],
          ["max_players", `Aantal spelersplaatsen, een geheel getal tot ${(100000).toLocaleString("nl-NL")}. Is players hoger, dan wordt players genegeerd.`],
          ["platform", "De serversoftware, bijvoorbeeld Paper 1.21.4: tot 40 letters, cijfers, spaties en . _ ( ) + / -"],
          ["version", "De pluginversie: tot 32 letters, cijfers en . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail meldt dat het uitvoeren van een bestelling is mislukt: JSON { shop_id, order_id, claim_token, error }, waarbij order_id ook een vermelding <order id>~<part> mag zijn. Met het token van de claim op een bestelling of deel gaat de bestelling met de fout terug naar niet geleverd en wordt ze niet opnieuw uitgevoerd totdat de verkoper de levering opnieuw probeert of haar als geleverd markeert. Zonder token blijft een bestelling die nog niet geclaimd is openstaan, dus de plugin probeert het bij een volgende opvraging opnieuw. De verkoper ziet de fout op de pagina van de bestelling als “LAATSTE FOUT” en in de geschiedenis. Dezelfde fout die opnieuw wordt gemeld, wordt maar één keer vastgelegd. Het antwoord is recorded: true of false, 409 already_delivered, refunded of disputed, of 404 Order not found, en er zijn 120 meldingen per minuut per shop toegestaan." },
    ],
  },

  {
    section: "Bestellingen en geld",
    slug: "orders",
    title: "Bestellingen",
    summary: "Volg elke verkoop van betaling tot levering.",
    blocks: [
      {
        type: "p",
        text: "Open “Bestellingen” in je shop om de bestellingen ervan te zien, nieuwste eerst, of “Laatste bestellingen” op de startpagina van het dashboard voor al je shops. Er worden er 100 tegelijk geladen; “Oudere bestellingen laden” onderaan de lijst haalt de volgende 100 op. Zoek op product, speler of bestelling-ID en filter op status, binnen de geladen bestellingen. De tegels tellen de bestellingen uit de lijst en “Behouden omzet in deze lijst” telt de niet-terugbetaalde op, per valuta apart.",
      },
      {
        type: "table",
        columns: ["Status", "Betekenis"],
        rows: [
          ["“Wachtend”", "Betaald, wacht tot de plugin haar levert."],
          ["“Afgeleverd”", "De plugin heeft de bestelling geclaimd en voert de commando's ervan in het spel uit."],
          ["“Mislukt”", "Een commando is mislukt op de server. Los de oorzaak op en gebruik dan “Levering opnieuw proberen” of markeer de bestelling als geleverd."],
          ["“Vastgehouden”", "Vastgehouden omdat de betaling in een geschil zit. De plugin levert haar niet totdat Stripe het geschil sluit."],
          ["“Terugbetaald”", "Het geld is naar de koper teruggegaan. Telt niet mee in de totalen en wordt nooit geleverd."],
        ],
      },
      {
        type: "p",
        text: "De pagina van een bestelling toont de naam in het spel, het e-mailadres van de koper bij Stripe, het totaal, het tijdstip van bestelling en levering, de server waarheen de bestelling wordt gestuurd, de bestelling-ID en de leveringscommando's. Gratis bestellingen met een code van 100% of een voucher hebben een totaal van 0 en geen e-mailadres.",
      },
      { type: "heading", text: "Markeren als geleverd" },
      {
        type: "p",
        text: "De eigenaar van de shop kan een wachtende bestelling met de hand afhandelen: als hij de items zelf heeft uitgedeeld of de plugin haar niet kan leveren (te groot voor de plugin of een bestelling voor meerdere servers van vóór het splitsen van bestellingen). “Markeren als afgeleverd” vraagt om bevestiging en slaat de bestelling daarna op als “Handmatig afgeleverd”, met datum en persoon. De plugin voert haar daarna nooit meer uit, ook niet als hij haar al in de wachtrij had, en de bestelling blokkeert het verwijderen van de shop niet meer. Dit kan niet ongedaan worden gemaakt en terugbetaalde bestellingen en bestellingen met een open geschil kun je zo niet markeren.",
      },
      { type: "note", text: "Een bestelling die op “Wachtend” blijft hangen, heeft een eigen onderdeel in [Problemen oplossen](#troubleshooting)." },
    ],
  },
  {
    section: "Bestellingen en geld",
    slug: "refunds-disputes",
    title: "Terugbetalingen en geschillen",
    summary: "Betaal geld terug en handel chargebacks af.",
    blocks: [
      {
        type: "p",
        text: "Op de pagina van een bestelling betaalt “Bestelling terugbetalen” de koper het volledige bedrag terug vanaf je Stripe-account en geeft quickshop je zijn commissie over dat bedrag terug. Dit kan niet ongedaan worden gemaakt. Een niet-geleverde bestelling wordt nooit meer geleverd; items die al in het spel zijn uitgedeeld, worden niet automatisch afgepakt, dus verwijder ze zo nodig zelf.",
      },
      {
        type: "list",
        items: [
          "Een volledige terugbetaling in het Stripe-dashboard markeert de bestelling hier ook als terugbetaald, maar geeft de platformcommissie niet terug; betaal het geld via quickshop terug om de commissie terug te krijgen. Een gedeeltelijke terugbetaling in Stripe laat de bestelling ongewijzigd.",
          "Na een volledige terugbetaling krijgt de koper een e-mail dat het geld naar hem terugkomt. Heeft de betaling een factuur, dan krijgt elke terugbetaling een creditnota, ook een gedeeltelijke en een die in het Stripe-dashboard is gedaan, en de e-mail linkt ernaar.",
          "Gratis bestellingen hebben geen betaling, dus er valt niets terug te betalen.",
          "Weigert Stripe, dan wordt er niets terugbetaald en noemt de melding de reden, bijvoorbeeld een geschil over de betaling of een te laag Stripe-saldo.",
          "Teamleden kunnen bestellingen terugbetalen van shops die ze helpen beheren.",
        ],
      },
      { type: "heading", text: "Geschillen" },
      {
        type: "p",
        text: "Betwist een koper de betaling bij zijn bank, dan krijgt de bestelling de status “Betwist” en wordt ze, als ze nog niet was geleverd, vastgehouden, zodat er niets wordt uitgedeeld zolang het geld in een geschil zit. Reageer in het Stripe-dashboard vóór de deadline van Stripe. Winnen of sluiten als vraag geeft de vastgehouden bestelling vrij en levert haar; verliezen zorgt ervoor dat de bestelling als terugbetaald telt. Een al geleverde bestelling blijft in beide gevallen geleverd.",
      },
      { type: "note", text: "Jij bent de verkoper van alles wat je shop verkoopt, dus terugbetalingen en chargebacks handel je zelf af, op je eigen Stripe-account." },
    ],
  },
  {
    section: "Bestellingen en geld",
    slug: "fees-and-payouts",
    title: "Commissies en uitbetalingen",
    summary: "Wat je betaalt en hoe je je geld krijgt.",
    blocks: [
      {
        type: "p",
        text: `Een shop openen is gratis. quickshop rekent over elke verkoop een platformcommissie die afhangt van het abonnement van de eigenaar van de shop: ${FEE} op Free, ${PRO_FEE} op Pro en ${PLANS.NETWORK.feePercent === 0 ? "geen" : NETWORK_FEE} op Network. Stripe rekent daar zijn eigen verwerkingskosten bovenop, die van je Stripe-saldo worden afgeschreven. De pagina “Portemonnee” toont de commissie die voor jou geldt, ook een individueel tarief als dat met je is afgesproken.`,
      },
      {
        type: "p",
        text: "Stripe houdt de platformcommissie in op het moment van de verkoop, dus achteraf is er niets te betalen. Een bestelling terugbetalen via quickshop geeft je de commissie terug. Gratis bestellingen hebben geen kosten. Elke maand krijg je één document met de commissies die je de maand ervoor hebt betaald; zie [Facturen en bevestigingen](#invoices).",
      },
      {
        type: "p",
        text: "Stripe betaalt het saldo automatisch uit op je bankrekening volgens zijn gewone schema. Je hoeft geen uitbetaling aan te vragen en niet op quickshop te wachten. “Portemonnee” toont je omzet in elke valuta na terugbetalingen en je laatste 30 dagen.",
      },
      { type: "note", text: "Jij bent de verkoper van alles wat je shop verkoopt, dus belastingen, terugbetalingen en chargebacks regel je zelf en in je eigen Stripe-dashboard." },
    ],
  },
  {
    section: "Bestellingen en geld",
    slug: "invoices",
    title: "Facturen en bevestigingen",
    summary: "Welke documenten jij en je kopers krijgen.",
    blocks: [
      {
        type: "p",
        text: "Drie soorten betalingen krijgen documenten: wat spelers aan je shops betalen, waarbij jij de verkoper bent, en wat jij betaalt voor je abonnement en de commissies op je verkopen, waarbij quickshop de verkoper is.",
      },
      { type: "heading", text: "Bevestigingen voor kopers" },
      {
        type: "list",
        items: [
          "Elke betaalde bestelling krijgt van quickshop een bevestigingsmail op het adres dat de koper bij Stripe heeft opgegeven: de items, het totaal, de bestelling-ID en een link naar het Stripe-bewijs, dat de naam van je bedrijf en de openbare gegevens van je Stripe-account toont.",
          "Stripe kan ook zijn eigen bewijs sturen. Zet in het Stripe-dashboard “Successful payments” en “Refunds” aan onder “Settings”, “Customer emails” en stel je branding en openbare bedrijfsgegevens in; dat is wat kopers zien.",
          "Gratis bestellingen hebben geen betaling, dus ook geen bewijs.",
        ],
      },
      { type: "heading", text: "Facturen voor kopers" },
      { type: "p", text: "Standaard uit. Zet “FACTUREN VOOR KOPERS” aan op de pagina “Portemonnee” en Stripe maakt vanaf je Stripe-account bij elke betaling een betaalde factuur." },
      {
        type: "list",
        items: [
          "De betaling vraagt dan om een factuuradres en laat toe te kopen als bedrijf, met een bedrijfsnaam en btw-nummer die op de factuur komen.",
          "De factuur gebruikt je factuurinstellingen bij Stripe: nummering en voorvoegsel, voettekst, branding en je belastingnummer. Stel ze in het Stripe-dashboard in onder “Settings”, “Billing”, “Invoices” voordat je dit aanzet.",
          "De bevestigingsmail linkt naar de pdf van de factuur. Stripe stuurt de factuur ook zelf als “Successful payments” aan staat.",
          "Stripe rekent kosten voor elke zo gemaakte factuur, van je Stripe-saldo.",
          "Deze instelling hoort bij je Stripe-account, dus geldt ook voor verkopen in quickpay, en werkt voor betalingen die een minuut na de wijziging beginnen.",
          "Staat het uit, dan vraagt een koper die een factuur nodig heeft er bij jou om en maak jij die in je boekhoudprogramma of in het Stripe-dashboard. De bestelling toont zijn e-mailadres.",
        ],
      },
      { type: "heading", text: "Terugbetalingen en creditnota's" },
      {
        type: "p",
        text: "Een volledige terugbetaling stuurt de koper een e-mail dat het geld naar hem terugkomt, met het Stripe-bewijs. Heeft de betaling een factuur, dan maakt quickshop op je Stripe-account een creditnota voor elke terugbetaling, ook voor die in het Stripe-dashboard, en de e-mail over de terugbetaling linkt ernaar. Gedeeltelijke terugbetalingen krijgen een creditnota voor het terugbetaalde bedrag, zonder e-mail. Een creditnota die niet kon worden gemaakt, komt in het log en kun je maken vanaf de factuur in het Stripe-dashboard.",
      },
      { type: "heading", text: "Facturen voor je abonnement" },
      {
        type: "list",
        items: [
          "Elke betaling voor Pro of Network krijgt een factuur in de valuta die je bij het betalen kiest: PLN, EUR of USD. “Account”, “Facturen” toont ze met pdf en een link naar de factuurpagina van Stripe, plus een creditnota voor elk terugbetaald bedrag, ook een gedeeltelijk.",
          "Overstappen tussen Pro en Network verrekent Stripe naar verhouding, en de factuur laat dat zien.",
          "De betaling vraagt om je voor- en achternaam en een factuuradres. Bedrijfsnaam en belastingnummer zijn optioneel: als particulier laat je ze leeg en tonen de documenten alleen je naam en adres. “Factuurgegevens” opent de factuurpagina van Stripe, waar je ze voor volgende documenten wijzigt.",
        ],
      },
      { type: "heading", text: "Documenten met platformcommissies" },
      {
        type: "list",
        items: [
          "Op de tweede dag van elke maand krijgt elke verkoper die de maand ervoor commissies heeft betaald een document dat ze apart opsomt per app, quickshop en quickpay, en per valuta.",
          "De commissies zijn al ingehouden op elke verkoop, dus het document wordt als betaald uitgegeven. Er valt niets te betalen.",
          "Een Stripe-document betreft één valuta, dus bij verkopen in meerdere valuta's krijg je per valuta één document.",
          "Je ziet ze in “Facturen” op de pagina “Account”, onder de abonnementsfacturen, met pdf.",
        ],
      },
      {
        type: "p",
        text: "Abonnementsfacturen, documenten met commissies en hun creditnota's bevatten de naam en het adres van de uitgever en de vermelding dat de uitgever is vrijgesteld van btw op grond van art. 113 ust. 1 van de Poolse btw-wet (Polish VAT Act), dus ze tonen geen btw en er wordt geen btw berekend.",
      },
      {
        type: "note",
        text: "Jij bent de verkoper in je shops, dus btw en andere belastingen over je verkopen komen voor jouw rekening en quickshop rekent geen belasting over je betalingen. De platformcommissie zie je bij elke betaling in het Stripe-dashboard als applicatiekosten (application fee).",
      },
    ],
  },
  {
    section: "Bestellingen en geld",
    slug: "analytics",
    title: "Verkoop en statistieken",
    summary: "Hoe je de verkoopgrafieken leest.",
    blocks: [
      {
        type: "p",
        text: "De pagina van de shop toont een verkoopgrafiek van de laatste 7, 30, 90 of 365 dagen, met de omzet, het aantal bestellingen (inclusief gratis) en de verandering van beide ten opzichte van hetzelfde aantal dagen ervoor. Terugbetaalde bestellingen worden overal weggelaten.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Verkoopgrafieken", `${ANALYTICS_DAYS.BASIC} dagen`, `${ANALYTICS_DAYS.PRO} dagen`, `${ANALYTICS_DAYS.NETWORK} dagen`],
          ["Bereiken", "7d en 30d", "7d, 30d en 90d", "7d, 30d, 90d en 365d"],
          ["Vergelijking met de vorige periode", "7d", "7d en 30d", "7d, 30d en 90d"],
        ],
      },
      {
        type: "p",
        text: "De tegels onder de grafiek - de laatste 24 uur, 7 dagen, 30 dagen en de totale omzet - hangen niet van het abonnement af. De startpagina van het dashboard telt de shops op waarvan je eigenaar bent, zonder de shops die met je zijn gedeeld: het aantal shops, verkochte producten (bestellingen die niet zijn terugbetaald), omzet en je laatste 30 dagen. De geschiedenis beperkt alleen de grafieken; geen enkel abonnement verwijdert bestellingen.",
      },
    ],
  },
  {
    section: "Bestellingen en geld",
    slug: "payment-methods",
    title: "Betaalmethoden",
    summary: "Welke betaalmethoden kopers zien en hoe je er meer toevoegt.",
    blocks: [
      {
        type: "p",
        text: "De betaling loopt via je eigen Stripe-account en Stripe kiest de methoden die het elke koper toont: de methoden die op je account zijn ingeschakeld en passen bij het land van de koper, de valuta van de shop en het bedrag. Kaarten, Apple Pay en Google Pay werken vrijwel overal. Lokale methoden, zoals BLIK, Przelewy24, iDEAL, Bancontact en EPS, verschijnen waar ze passen.",
      },
      {
        type: "p",
        text: "De pagina “Portemonnee” toont de methoden die op je account actief zijn en de methoden die zijn ingeschakeld maar nog op Stripe wachten. “Meer aanzetten in Stripe” opent het Stripe-dashboard onder “Settings”, “Payment methods”. Voor sommige methoden heeft Stripe extra gegevens van je nodig voordat het ze activeert.",
      },
      {
        type: "table",
        columns: ["Methode", "Valuta van de shop", "Goed om te weten"],
        rows: [
          ["Kaarten, Apple Pay, Google Pay, Link", "Elke", "Apple Pay en Google Pay verschijnen op apparaten en in browsers waarop de koper ze heeft ingesteld."],
          ["BLIK", "PLN", "Kopers in Polen bevestigen de betaling met een code uit de app van hun bank."],
          ["Przelewy24", "PLN of EUR", "Snelle online overschrijvingen in Polen."],
          ["iDEAL", "EUR", "Online bankbetalingen in Nederland."],
          ["Bancontact", "EUR", "Betalingen met kaart en in de app in België."],
          ["EPS", "EUR", "Online bankbetalingen in Oostenrijk."],
          [
            "SEPA-incasso en andere automatische incasso's",
            "Hangt van de methode af",
            "De betaling wordt pas na een paar dagen verrekend. De bestelling wordt dan pas opgeslagen en geleverd. Bij een promocode met gebruikslimiet verbergt de betaling deze methoden.",
          ],
        ],
      },
      { type: "heading", text: "Niet beschikbaar" },
      {
        type: "list",
        items: [
          "PayPal. Via Stripe is PayPal alleen beschikbaar voor marktplaatsen die zelf betalingen innen. Stripe biedt het niet aan voor platforms zoals quickshop, waar elke verkoper betalingen rechtstreeks op zijn eigen account ontvangt.",
          "paysafecard. Stripe ondersteunt paysafecard niet. Het zou een aparte overeenkomst met paysafecard vereisen en een betaalroute buiten Stripe om, die quickshop niet heeft.",
        ],
      },
      { type: "heading", text: "Terugbetalingen" },
      {
        type: "p",
        text: "Een terugbetaling gaat terug naar de methode waarmee de koper heeft betaald. Bij andere methoden dan kaarten heeft Stripe voldoende beschikbaar saldo op je account nodig, anders mislukt de terugbetaling in plaats van te wachten. BLIK, Przelewy24, iDEAL, Bancontact en EPS bevestigen de betaling direct, dus de levering is even snel als bij een kaart.",
      },
    ],
  },
  {
    section: "Verkopersgids",
    slug: "healthy-stripe-account",
    title: "Houd je Stripe-account gezond",
    summary: "Kleine instellingen waardoor uitbetalingen blijven stromen en er weinig geschillen zijn.",
    blocks: [
      {
        type: "p",
        text: "Stripe houdt accounts die digitale items verkopen goed in de gaten. De meeste problemen beginnen met een koper die een betaling niet herkent of je niet kan bereiken. Deze instellingen kosten een paar minuten in het Stripe-dashboard en voorkomen de meeste ervan.",
      },
      {
        type: "list",
        items: [
          "Omschrijving op het afschrift. Stel onder “Settings”, “Business details” een naam in die je spelers kennen, bijvoorbeeld de naam van je server. Kopers zien hem op hun bankafschrift en een naam die niemand herkent, is een veelvoorkomende reden voor geschillen.",
          "Contact-e-mail en website. Voeg een contact-e-mailadres, een telefoonnummer als je er een hebt en een link naar je shop toe aan je openbare gegevens. Stripe toont ze op bewijzen van betaling. De richtlijnen van Mojang vereisen ook dat kopers je op een andere manier kunnen bereiken dan via een chat of een link naar een forum.",
          "Duidelijke producten. Schrijf precies op wat een pakket geeft, op welke server en voor hoelang. “VIP voor 30 dagen op Survival: /hat en een gouden naam” is beter dan “VIP”.",
          "Terugbetalingsbeleid. Zet het in je shop en in de regels van je server en houd je eraan. Zie [Minderjarigen en terugbetalingen](#minors-and-refunds).",
          "Bewijs van levering. Elke bestelling bewaart de naam van de speler, het e-mailadres van de koper, het tijdstip van levering en de uitgevoerde commando's. Bewaar ook de logs van je server. Dat is je bewijs als een betaling in een geschil terechtkomt.",
          "Reageer op Stripe. Vraagt Stripe om documenten of gegevens, reageer dan snel. De pagina “Portemonnee” toont wanneer Stripe ergens op wacht.",
          "Houd geschillen zeldzaam. Kaartorganisaties nemen bedrijven met veel geschillen op in monitoringprogramma's. Betaal bij een eerlijke vergissing het geld terug voordat de koper naar zijn bank stapt.",
        ],
      },
      { type: "note", text: "Het Stripe-account is van jou en de voorwaarden van Stripe gelden er rechtstreeks voor. quickshop kan een beperking die Stripe op het account legt niet opheffen." },
    ],
  },
  {
    section: "Verkopersgids",
    slug: "disputes",
    title: "Geschillen en chargebacks",
    summary: "Wat er gebeurt als een koper naar zijn bank stapt en hoe je reageert.",
    blocks: [
      {
        type: "p",
        text: "Een geschil, ofwel chargeback, begint wanneer een koper zijn bank vraagt een kaartbetaling terug te draaien. Stripe schrijft het bedrag van het geschil en eventuele kosten voor het geschil meteen af van je saldo en laat het je daarna weten. Dan accepteer je het geschil of stuur je vóór de deadline bewijs, meestal 7 tot 21 dagen afhankelijk van de kaartorganisatie. De bank van de koper beslist.",
      },
      {
        type: "p",
        text: "Kopers kunnen meestal tot ongeveer 120 dagen na de betaling een geschil aanmaken. quickshop markeert de bestelling als “Betwist” en houdt haar, als ze nog niet was geleverd, vast totdat Stripe het geschil sluit.",
      },
      { type: "heading", text: "Zo reageer je op een geschil" },
      {
        type: "steps",
        items: [
          "Open het geschil in het Stripe-dashboard en noteer de reden en de deadline.",
          "Open de bestelling in quickshop. Noteer de naam van de speler, het e-mailadres van de koper, het tijdstip van bestelling en levering en de uitgevoerde commando's.",
          "Voeg bewijs toe dat de speler de aankoop heeft gekregen: serverlogs met de commando's, de speler die na de aankoop op de server komt en gebruikmaakt van wat hij heeft gekocht.",
          "Voeg je terugbetalingsbeleid en de berichten toe die je met de koper hebt gewisseld.",
          "Schrijf een korte, zakelijke samenvatting en verstuur. Stripe accepteert maar één reactie, dus voeg alles in één keer toe.",
        ],
      },
      {
        type: "table",
        columns: ["Reden", "Wat helpt"],
        rows: [
          [
            "Fraude (Fraudulent)",
            "Bewijs dat de speler van de kaarthouder heeft gekocht: dezelfde speler kwam voor en na de aankoop op de server, gebruikte de items of had eerder al zonder problemen gekocht. Is de betaling bevestigd met 3D Secure, dan voegt Stripe dat voor je toe.",
          ],
          ["Product niet ontvangen (Product not received)", "Het tijdstip van levering en de commando's van de pagina van de bestelling, plus serverlogs die laten zien dat de items zijn aangekomen."],
          ["Product niet acceptabel (Product unacceptable)", "De beschrijving van het product op het moment van de aankoop en wat de speler heeft gekregen."],
          ["Betaling niet herkend (Unrecognized)", "Je omschrijving op het afschrift, de bevestigingsmail en de gegevens van de bestelling. Vaak herkende de koper de naam gewoon niet."],
          ["Dubbele betaling (Duplicate)", "Bewijs dat elke betaling een aparte bestelling was, of een terugbetaling van het duplicaat."],
          ["Terugbetaling niet verwerkt (Credit not processed)", "Je terugbetalingsbeleid en de reden waarom deze bestelling er niet voor in aanmerking kwam, of bewijs van de terugbetaling."],
        ],
      },
      { type: "heading", text: "Vragen" },
      {
        type: "p",
        text: "Sommige geschillen beginnen met een vraag, een verzoek om informatie vóór een chargeback. Reageer er altijd op. Een genegeerde vraag verandert meestal in een chargeback die je niet kunt winnen.",
      },
      { type: "heading", text: "Wanneer je moet accepteren" },
      {
        type: "p",
        text: "Heeft de koper gelijk of is het bedrag je tijd niet waard, accepteer het geschil dan. Een verloren geschil telt hier als een terugbetaling en een vastgehouden bestelling wordt dan nooit geleverd. Een terugbetaling die je doet voordat de koper een geschil aanmaakt, voorkomt de kosten van het geschil helemaal.",
      },
    ],
  },
  {
    section: "Verkopersgids",
    slug: "minors-and-refunds",
    title: "Minderjarigen en terugbetalingen",
    summary: "Veel spelers zijn jonger dan 18. Bereid je erop voor.",
    blocks: [
      {
        type: "p",
        text: "Veel Minecraft-spelers zijn kinderen of tieners en sommigen betalen zonder te vragen met de kaart van een ouder. Ziet de ouder de afschrijving, dan belt die vaak de bank en krijg jij een fraudegeschil dat moeilijk te winnen is. Duidelijke regels en een snelle terugbetaling kosten minder dan een verloren geschil.",
      },
      {
        type: "list",
        items: [
          "Schrijf je terugbetalingsbeleid op en toon het in je shop en in de regels van je server. Noem wanneer je geld terugbetaalt, bijvoorbeeld bij een betaling zonder toestemming van de kaarthouder, een bestelling die nooit is aangekomen of een dubbele betaling.",
          "Vermeld dat spelers onder de 18 vóór een aankoop toestemming van een ouder of voogd nodig hebben.",
          "Vertelt een ouder je over een aankoop waarvoor geen toestemming was, betaal de bestelling dan terug en verwijder daarna de items in het spel. Een snelle terugbetaling stopt een geschil meestal.",
          "Reageer snel op verzoeken om terugbetaling, per e-mail. De richtlijnen van Mojang vereisen ook dat kopers toegang hebben tot hun betalings- en aankoopgeschiedenis; op de pagina “Bestellingen” vind je elke bestelling van een speler op naam.",
          "In sommige landen hebben consumenten het recht een online aankoop te herroepen, met bijzondere regels voor digitale inhoud die direct wordt geleverd. Wat geldt, hangt af van waar jij en je kopers zijn, dus controleer de lokale consumentenwetgeving.",
        ],
      },
      {
        type: "note",
        text: "“Bestelling terugbetalen” op de pagina van een bestelling betaalt de koper het volledige bedrag terug en quickshop geeft je zijn commissie terug. Dit kan niet ongedaan worden gemaakt en items die al zijn geleverd, blijven in het spel tenzij je ze verwijdert.",
      },
    ],
  },
  {
    section: "Verkopersgids",
    slug: "fraud",
    title: "Fraude, Radar en 3D Secure",
    summary: "Houd gestolen kaarten buiten je shop.",
    blocks: [
      {
        type: "p",
        text: "Digitale items die binnen een paar seconden worden geleverd, trekken gestolen kaarten aan. Een fraudegeschil kost je de betaling, de items en de kosten, dus het loont om fraude vroeg te stoppen.",
      },
      { type: "heading", text: "Wat Stripe doet" },
      {
        type: "list",
        items: [
          "Radar, het fraudedetectiesysteem van Stripe, controleert kaartbetalingen en blokkeert de risicovolste. Betalingen in quickshop lopen rechtstreeks via je eigen account, dus je eigen instellingen en Radar-regels gelden.",
          "3D Secure vraagt de koper de betaling bij zijn bank te bevestigen, meestal in de bankapp. De betaling gebruikt het als de bank of de regelgeving het vereist, zoals de Europese sterke klantauthenticatie (SCA), en als Radar erom vraagt.",
          "Komt een betaling die met 3D Secure is bevestigd later als fraude in een geschil terecht, dan gaat het verlies meestal naar de bank van de kaart. Stripe garandeert dat niet voor elke afzonderlijke betaling.",
          "Met Radar for Fraud Teams, een betaalde toevoeging van Stripe, kun je eigen regels schrijven, bijvoorbeeld 3D Secure vereisen boven een bepaald bedrag of landen blokkeren waaraan je nooit verkoopt.",
        ],
      },
      { type: "heading", text: "Tekenen van een gestolen kaart" },
      {
        type: "list",
        items: [
          "Meerdere bestellingen achter elkaar voor één speler, elk met een andere kaart of een ander e-mailadres.",
          "Een gloednieuwe speler die meteen de duurste pakketten koopt.",
          "Veel kleine betalingen, wat kan betekenen dat iemand kaarten test.",
          "Een e-mailadres dat niets met de speler te maken heeft, of een wegwerpadres.",
        ],
      },
      { type: "heading", text: "Wat je kunt doen" },
      {
        type: "list",
        items: [
          "Betaal een betaling die je voor fraude houdt terug voordat ze in een geschil komt en verwijder de items. Een terugbetaling kost minder dan een geschil.",
          "Bekijk de betalingen die Radar heeft gemarkeerd in het Stripe-dashboard.",
          "Ban spelers die het blijven proberen. Een bestelling in geschil die nog niet was geleverd, wordt vastgehouden totdat Stripe het geschil sluit.",
        ],
      },
    ],
  },
  {
    section: "Verkopersgids",
    slug: "minecraft-rules",
    title: "Wat Minecraft-servers mogen verkopen",
    summary: "De richtlijnen van Mojang in gewone woorden.",
    blocks: [
      {
        type: "p",
        text: "Verkoop je iets op een Minecraft-server, dan gelden voor jou de Minecraft Usage Guidelines van Mojang, en Mojang bepaalt of een manier van geld verdienen daarmee in overeenstemming is. Dit is een korte samenvatting. Lees de volledige richtlijnen op minecraft.net/usage-guidelines, want ze veranderen af en toe.",
      },
      { type: "heading", text: "Wat je mag verkopen" },
      {
        type: "list",
        items: [
          "Toegang tot de server, tegen dezelfde prijs voor iedereen en met dezelfde toegang voor iedereen die betaalt.",
          "Cosmetica, zoals hoeden, huisdieren, deeltjes, chatkleuren of naamlabels. Geen capes en niets dat op een Minecraft-cape lijkt.",
          "Extra's die invloed hebben op het spel, zolang ze het spel voor andere spelers niet bederven en geen voordeel geven in competitie.",
          "Valuta in het spel, als die niet kan worden uitbetaald, naar andere servers kan worden overgezet of kan worden ingewisseld voor echt geld en niet op Minecoins lijkt.",
          "Donaties, zolang de donateur niets krijgt wat alleen hij kan gebruiken. Beloningen voor de hele server nadat een inzamelingsdoel is bereikt, zijn prima.",
        ],
      },
      { type: "heading", text: "Wat je niet mag" },
      {
        type: "list",
        items: [
          "Voordeel ten opzichte van andere spelers verkopen, ook wel pay-to-win genoemd: bijvoorbeeld sterkere wapens, harnassen of PvP-kits of voortgang die anderen niet bereiken zonder te betalen.",
          "Capes verkopen of iets wat erop moet lijken.",
          "Iets verkopen dat niet geschikt is voor alle leeftijdsgroepen. De richtlijnen noemen gokken als ongeschikt, dus bedenk je goed voordat je betaalde willekeurige beloningen, zoals kistsleutels, gaat verkopen.",
          "Toegang tot de server laten afhangen van het bezit van een ander product of een andere dienst.",
          "Je shop laten lijken op een officiële shop of een shop die met Mojang of Microsoft verbonden is.",
        ],
      },
      { type: "heading", text: "Wat je moet tonen" },
      {
        type: "list",
        items: [
          "Een vermelding als “NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” in je shop, op je website en in aankondigingen. De quickshop-shop toont die in de voettekst; zet haar ook op je eigen pagina's.",
          "Wie de server beheert en de items verkoopt en hoe je te bereiken bent over aankopen. Een link naar een chat of forum is niet genoeg, dus geef een e-mailadres.",
          "Alle inhoud en prijzen voordat een speler de server betreedt of zich registreert.",
          "De betalings- en aankoopgeschiedenis voor iedereen die je heeft betaald. De bevestigingsmails en je pagina “Bestellingen” zorgen daarvoor.",
          "Dat jij verantwoordelijk bent voor de gegevens en de privacy van je spelers.",
        ],
      },
    ],
  },
  {
    section: "Verkopersgids",
    slug: "taxes",
    title: "Belastingen en de rol van verkoper",
    summary: "Jij bent de verkoper. Wat dat in grote lijnen betekent.",
    blocks: [
      {
        type: "p",
        text: "quickshop geeft je een shop, betaling en levering, maar jij bent de verkoper. Betalingen lopen via je eigen Stripe-account, kopers kopen van jou en belastingen over je verkopen komen voor jouw rekening. quickshop berekent geen belasting over je betalingen en meldt of verrekent niets voor je.",
      },
      { type: "heading", text: "Verkopen als particulier" },
      {
        type: "p",
        text: "Veel serverbeheerders beginnen zonder bedrijf en Stripe laat toe je als particulier te registreren. In veel landen is regelmatig verkopen om winst te maken echter een bedrijfsactiviteit, ook als het klein is. Dat kan betekenen dat je je moet registreren, een administratie moet bijhouden, inkomstenbelasting over je winst moet betalen of btw of omzetbelasting moet berekenen. In sommige landen zijn er bedragen waaronder een deel van die verplichtingen niet geldt, en bij digitale items kunnen de regels afhangen van waar de koper woont.",
      },
      {
        type: "list",
        items: [
          "Of regelmatig verkopen je een ondernemer maakt waar je woont en of je je moet registreren.",
          "Hoe je winst wordt belast en welke administratie je moet bijhouden. De rapporten van Stripe en je pagina “Bestellingen” helpen daarbij.",
          "Of je btw, GST of omzetbelasting moet berekenen, vanaf welk bedrag en voor welke kopers.",
          "Of kopers een factuur of bon in een bepaalde vorm moeten krijgen. “FACTUREN VOOR KOPERS” op de pagina “Portemonnee” laat Stripe de facturen voor je maken.",
          "Ben je jonger dan 18, praat dan eerst met een ouder of voogd. Of je een Stripe-account mag hebben of een bedrijf mag drijven, hangt af van de voorwaarden van Stripe en de lokale wet.",
        ],
      },
      {
        type: "note",
        text: "Dit is algemene informatie, geen juridisch of fiscaal advies, en de regels verschillen per land. Vraag het bij je lokale belastingdienst of een boekhouder voordat je gaat verkopen en bewaar hun antwoord schriftelijk.",
      },
    ],
  },

  {
    section: "Mijn account",
    slug: "plans",
    title: "Abonnementen: Free, Pro en Network",
    summary: "Begin gratis en stap over als je groeit.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Prijs per maand", "Gratis, voor altijd", planPrices("PRO"), planPrices("NETWORK")],
          ["Platformcommissie op verkopen", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Verwerkingskosten van Stripe", "Betaald aan Stripe", "Betaald aan Stripe", "Betaald aan Stripe"],
          ["Jouw shops", ...planCount("shops", "Onbeperkt")],
          ["Servers per shop", ...planCount("serversPerShop", "Onbeperkt")],
          ["Zichtbare producten per shop", ...planCount("activeProductsPerShop", "Onbeperkt")],
          ["Teamleden per shop", ...planSeats("Alleen de eigenaar", "{n}, met rollen")],
          ["Verkoopgrafieken", `${ANALYTICS_DAYS.BASIC} dagen`, `${ANALYTICS_DAYS.PRO} dagen`, `${ANALYTICS_DAYS.NETWORK} dagen`],
          ["Producten, betaling, levering via de plugin, vouchers en promocodes", "Ja", "Ja", "Ja"],
          ["Varianten, bundels en voorraad", ...planHas("advancedProducts", "Ja", "Nee")],
          ["Geplande acties en publicatie", ...planHas("scheduledPromotions", "Ja", "Nee")],
          ["Geavanceerde promocodes", ...planHas("advancedCoupons", "Ja", "Nee")],
          ["Premiumthema's", ...planHas("premiumThemes", "Ja", "Nee")],
          ...(DOMAINS ? [["Eigen domein", DOMAINS_ON_BASIC ? "Ja" : "Nee", "Ja", "Ja"]] : []),
          ["Shopwidgets en geavanceerd uiterlijk", ...planHas("advancedAppearance", "Ja", "Nee")],
          ["“Powered by quickshop” verbergen", ...planHas("branding", "Ja", "Nee")],
          ["Geavanceerde rapporten, CSV-exports en back-up van de shop", ...planHas("exports", "Ja", "Nee")],
          ["Eigen CSS", ...planHas("customCss", "Ja", "Nee")],
          ["Teamrollen", ...planHas("advancedRoles", "Ja", "Nee")],
          ["Alleen-lezen REST API", ...planHas("apiAccess", "Ja", "Nee")],
          ["Overzicht van alle shops en servers", ...planHas("networkManagement", "Ja", "Nee")],
          ["Prioriteitsondersteuning", ...planHas("prioritySupport", "Ja", "Nee")],
        ],
      },
      {
        type: "p",
        text: "Onbeperkt betekent geen limiet in het abonnement, binnen redelijk gebruik. Zichtbare producten zijn de producten die niet verborgen zijn, een server is één intern adres in je servermodi en bij teamleden tellen openstaande uitnodigingen mee. De verwerkingskosten van Stripe horen bij geen enkel abonnement: Stripe haalt ze van je eigen Stripe-saldo af.",
      },
      { type: "heading", text: "Wat elk abonnement bevat" },
      {
        type: "p",
        text: `Met Free open je ${FREE_LIMITS.shops} shop met ${FREE_LIMITS.serversPerShop} server en tot ${FREE_LIMITS.activeProductsPerShop} zichtbare producten. Je verkoopt ranks, kits en keys die de plugin levert, geeft promocodes met een percentage korting, een gebruikslimiet en een einddatum, gebruikt de standaardthema's, een mededelingenbalk en een communitywidget, en ziet ${ANALYTICS_DAYS.BASIC} dagen aan verkoopgrafieken. Elk abonnement heeft de pagina “Servers” en bij elke bestelling een tijdlijn van de levering, van de betaling tot de server die de levering uitvoerde. Alleen jij beheert de shop.`,
      },
      {
        type: "p",
        text: `Pro is voor groeiende servers: tot ${PRO_LIMITS.shops} shops, ${PRO_LIMITS.serversPerShop} servers en ${PRO_LIMITS.activeProductsPerShop} zichtbare producten per shop, ${PRO_LIMITS.teamMembers} teamleden per shop, ${ANALYTICS_DAYS.PRO} dagen aan verkoopgrafieken en ${PRO_FEE} platformcommissie. Pro voegt toe:`,
      },
      {
        type: "list",
        items: [
          "Varianten en bundels: verkoop VIP voor 30, 90 en 365 dagen als opties van één product, bundel producten samen en stop met verkopen bij de voorraad die je instelt.",
          "Geplande acties en publicatie: een actie of een nieuw product begint en eindigt op de tijden die jij kiest.",
          "Geavanceerde promocodes: een vast bedrag korting, een startdatum, een minimaal winkelmandje, codes voor alleen bepaalde producten of categorieën en een limiet per speler.",
          DOMAINS
            ? "Premiumthema's, een eigen domein, shopwidgets voor een verkoopdoel en recente aankopen, en geavanceerde instellingen voor het uiterlijk."
            : "Premiumthema's, shopwidgets voor een verkoopdoel en recente aankopen, en geavanceerde instellingen voor het uiterlijk.",
          "Geavanceerde rapporten, CSV-exports van je bestellingen en verkopen, en een back-up van de hele shop.",
          "Instellingen voor branding, zoals “Powered by quickshop” verbergen in je shop.",
        ],
      },
      {
        type: "p",
        text: `Network is voor netwerken met veel servers en medewerkers: geen platformcommissie (${NETWORK_FEE}), geen limiet in het abonnement op shops, servers of producten, ${NETWORK_LIMITS.teamMembers} teamleden per shop en ${ANALYTICS_DAYS.NETWORK} dagen aan verkoopgrafieken. Het bevat alles uit Pro en voegt toe:`,
      },
      {
        type: "list",
        items: [
          "Teamrollen, zodat supportmedewerkers bestellingen en leveringen kunnen afhandelen zonder aan producten of uitbetalingen te komen.",
          "Een alleen-lezen REST API voor je eigen tools en dashboards.",
          "Eigen CSS bovenop elk thema.",
          "Eén overzicht van al je shops en servers.",
          "Prioriteitsondersteuning.",
        ],
      },
      {
        type: "p",
        text: "Een beheerder kan een account ook Pro of Network toekennen, met of zonder einddatum. De pagina “Account” toont het abonnement dan als toegekend en tot wanneer; je krijgt het hoogste van het abonnement waarvoor je betaalt en het toegekende, en eindigt de toekenning, dan geldt weer het abonnement waarvoor je betaalt.",
      },
      {
        type: "p",
        text: "Voor een betaald abonnement betaal je in PLN, EUR of USD. De betaling stelt een valuta voor op basis van de taal van je browser en je kunt die wijzigen; het abonnement en de facturen ervan blijven in die valuta. De verwerkingskosten van Stripe gelden op elk abonnement en een individuele commissie die met je is afgesproken, vervangt het tarief van het abonnement.",
      },
      {
        type: "p",
        text: "Betaling, uitbetalingen, de plugin, servermodi, vouchers, MOTD en de pagina Look werken op elk abonnement hetzelfde. Geen enkel abonnement verwijdert bestellingen; de geschiedenis van de grafieken beperkt alleen wat ze tonen.",
      },
      { type: "heading", text: "Van abonnement wisselen" },
      {
        type: "p",
        text: "Open “Account” en dan “Plannen bekijken” of “Plan beheren”. Vanaf Free opent het kiezen van Pro of Network een betaling bij Stripe die om een factuuradres vraagt; bedrijfsnaam en belastingnummer zijn optioneel. Het abonnement verandert zodra de betaling is bevestigd en wordt elke maand verlengd totdat je het opzegt.",
      },
      {
        type: "p",
        text: "Op een betaald abonnement opent “Overstappen naar Pro” of “Overstappen naar Network” een pagina van Stripe die vóór de bevestiging het bedrag toont dat naar verhouding bij de rest van de factuurperiode hoort. Het abonnement behoudt zijn valuta; om in een andere valuta te betalen, zeg je het abonnement op en begin je een nieuw als het oude afloopt.",
      },
      { type: "p", text: "“Overstappen naar Free” opent de factuurpagina van Stripe, waar je het abonnement opzegt. Het abonnement loopt door tot het einde van de betaalde periode en de pagina “Account” toont tot wanneer." },
      { type: "p", text: "Elke betaling krijgt een factuur, zichtbaar in “Facturen” op de pagina “Account” met pdf. Zie [Facturen en bevestigingen](#invoices)." },
      {
        type: "p",
        text: `Overstappen naar een kleiner abonnement verwijdert niets. Shops, servers, producten en teamleden boven de nieuwe limieten blijven werken; je kunt alleen niets meer toevoegen zolang je boven een limiet zit. Na terugkeer naar Free betaal je op nieuwe verkopen ${FEE} commissie, worden langere verkoopgrafieken vergrendeld${DOMAINS && !DOMAINS_ON_BASIC ? ", openen eigen domeinen de shop niet meer, maar blijven ze opgeslagen" : ""}, gaan shops met een premiumthema over op het standaarduiterlijk en wordt eigen CSS niet meer toegepast. Geplande acties die je al hebt ingesteld, blijven lopen.`,
      },
      { type: "note", text: "quickshop en quickpay delen één account, dus één abonnement geldt voor beide." },
    ],
  },
  {
    section: "Mijn account",
    slug: "api",
    title: "REST-API",
    summary: "Lees je bestellingen, producten en verkopen uit met je eigen tools.",
    blocks: [
      { type: "p", text: "Het Network-abonnement bevat een alleen-lezen REST-API voor de shops die van jou zijn. Gebruik hem voor een Discord-bot, een spreadsheet of je eigen dashboard. Hij verandert nooit iets in je shops." },
      { type: "heading", text: "API-sleutels" },
      { type: "p", text: `Open “Account” in het dashboard en zoek “Network API”. Kies “Al je winkels” of één shop en klik op “Nieuwe API-sleutel”. De sleutel begint met qsa_ en wordt maar één keer volledig getoond, dus kopieer hem meteen. Je kunt tot ${MAX_API_KEYS} API-sleutels hebben, zien wanneer elke sleutel voor het laatst is gebruikt en elke sleutel intrekken.` },
      { type: "note", text: "API-sleutels en pluginsleutels staan los van elkaar. Een pluginsleutel werkt nooit op de REST-API en een API-sleutel werkt nooit in de plugin. Behandel API-sleutels als wachtwoorden." },
      { type: "p", text: "Alleen de eigenaar van een shop kan er een sleutel voor maken. Shops die je alleen als teamlid helpt beheren, vallen niet onder de API. De sleutel controleert je abonnement bij elk verzoek: als je abonnement geen API-toegang meer bevat, worden verzoeken geweigerd met 403 en code plan_feature, tot je weer op Network zit. Een sleutel intrekken kan met elk abonnement." },
      { type: "heading", text: "Verzoeken doen" },
      { type: "p", text: "Stuur de sleutel mee in de header Authorization als Bearer-token. Elk antwoord is JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Wat het teruggeeft"],
        rows: [
          ["GET /api/v1/shops", "De shops die de sleutel kan lezen, oudste eerst: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Bestellingen, nieuwste eerst. limit (van 1 tot ${ORDER_PAGE_MAX}, standaard ${ORDER_PAGE_DEFAULT}), cursor (de next_cursor van de vorige pagina) en since (een ISO 8601-datum of unix-seconden; bestellingen die op of na dat moment zijn gemaakt).`],
          ["GET /api/v1/shops/{id}/products", `Elk product, ook verborgen producten, in een vaste volgorde. limit (van 1 tot ${ORDER_PAGE_MAX}, standaard ${ORDER_PAGE_DEFAULT}) en cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Omzet en aantal bestellingen per UTC-dag over de laatste days dagen, vandaag meegerekend, zonder terugbetaalde bestellingen. days van 1 tot ${PLANS.NETWORK.analyticsDays}, standaard 30.`],
        ],
      },
      { type: "p", text: "Bestellingen en producten komen in pagina's als { \"data\": [...], \"next_cursor\": \"...\" }. Stuur next_cursor terug als cursor voor de volgende pagina; als hij null is, zijn er geen pagina's meer. Shops komen als { \"data\": [...] } en verkopen als één object { \"data\": {...} }. Tijden zijn unix-seconden, verkoopdagen zijn datums in de vorm YYYY-MM-DD en bedragen zijn gewone getallen." },
      {
        type: "list",
        items: [
          "Een bestelling heeft id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed en created_at. E-mailadressen van kopers zitten nooit in de API.",
          "Een product heeft id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at en updated_at.",
          "Verkopen hebben currency, days, revenue, orders en series, met één vermelding { day, revenue, orders } per dag.",
        ],
      },
      { type: "heading", text: "Fouten en limieten" },
      { type: "p", text: "Een fout is JSON met error: true en een message, en de meeste fouten hebben ook een code." },
      {
        type: "table",
        columns: ["Status", "Betekenis"],
        rows: [
          ["400", "Een parameter is ongeldig (code bad_request), bijvoorbeeld een waarde voor cursor, since of days. De melding zegt welke."],
          ["401", "De sleutel ontbreekt, is onjuist, is ingetrokken of is geen API-sleutel (code unauthorized)."],
          ["403", "Je abonnement bevat geen API-toegang (code plan_feature)."],
          ["404", "Geen shop met die id voor deze sleutel (code not_found): de shop is niet van jou, of de sleutel hoort bij een andere shop."],
          ["429", `Te veel verzoeken. Elke sleutel mag ${API_REQUESTS_PER_MINUTE} verzoeken per minuut doen; wacht het aantal seconden uit Retry-After af.`],
        ],
      },
    ],
  },
  {
    section: "Mijn account",
    slug: "account",
    title: "Je account",
    summary: "Inloggen, sleutels, gegevens exporteren en je account verwijderen.",
    blocks: [
      {
        type: "p",
        text: "Je logt in met Discord; er is geen wachtwoord. De pagina “Account” bevat je abonnement, abonnementsfacturen, documenten met commissies en creditnota's in “Facturen”, API-sleutels in “Sleutels”, “Vraag je gegevens op” en “Account verwijderen”.",
      },
      { type: "heading", text: "Facturen" },
      {
        type: "p",
        text: "“Facturen” toont je nieuwste documenten, tot 24 facturen en 24 creditnota's: abonnementsfacturen met nummer, datum, totaal en status (“Betaald”, “Openstaand”, “Geannuleerd” of “Onbetaald”), de maandelijkse documenten onder “PLATFORMVERGOEDINGEN” en daaronder de creditnota's, elk met pdf. “Factuurgegevens” opent de factuurpagina van Stripe, waar je je naam of bedrijfsnaam, adres, belastingnummer of e-mailadres op volgende documenten wijzigt; bedrijfsnaam en belastingnummer zijn optioneel. De knop verschijnt zodra je een factuurprofiel hebt, dus na je eerste abonnementsbetaling of het eerste document met commissies.",
      },
      { type: "heading", text: "Je gegevens downloaden" },
      {
        type: "p",
        text: "“Mail me mijn gegevens” stuurt naar je Discord-e-mailadres een bestand met alles wat quickshop en quickpay over je account hebben opgeslagen - shops, producten, bestellingen, servers, pagina's, verkopen en aankopen. Je kunt dit twee keer per uur aanvragen.",
      },
      { type: "heading", text: "Je account verwijderen" },
      {
        type: "p",
        text: "quickshop en quickpay delen één account, dus verwijderen sluit beide en kan niet ongedaan worden gemaakt. De volgende pagina toont alles wat eerst moet worden afgehandeld en vraagt je een zin in te typen ter bevestiging.",
      },
      {
        type: "list",
        items: [
          "Verwijder eerst je shops. Daarmee worden hun bestellingen definitief verwijderd, dus download eerst je gegevens.",
          "Zeg je abonnement Pro of Network op en wacht tot het is afgelopen.",
          "Zaken van quickpay, zoals uitbetalingen van Discord-servers, abonnementen op pagina's, open geschillen en openstaande uitbetalingsverzoeken, handel je af in quickpay.",
        ],
      },
      {
        type: "p",
        text: "Meteen verwijderd worden: de Discord-login, alle sessies, de API-sleutels van de plugin, je lidmaatschappen van de shops van anderen, uitnodigingen aan jou en je naam, e-mailadres, avatar en Discord-gebruikersnaam. Zonder je naam en e-mailadres blijven bewaard: de verkoopgegevens van quickpay, die de boekhoudregels en de regels voor chargebacks vereisen. Het Stripe-account zelf wordt niet verwijderd - dat beheer je in Stripe. Later opnieuw inloggen maakt een nieuw, leeg account aan.",
      },
    ],
  },
  {
    section: "Mijn account",
    slug: "legal",
    title: "Voorwaarden, privacy en cookies",
    summary: "Documenten en keuzes die jou en je kopers aangaan.",
    blocks: [
      {
        type: "p",
        text: "De Algemene voorwaarden, de Verkoopvoorwaarden, de Verwerkersovereenkomst, het Privacybeleid en het Cookiebeleid zijn gepubliceerd in het Pools en het Engels. Een shop aanmaken, Stripe koppelen en een abonnement kopen vragen je de actuele versies te accepteren als ze zijn veranderd.",
      },
      { type: "p", text: "Jij bent de verkoper: je kopers kopen van jou en quickshop verzorgt de betaling op je Stripe-account. De shop zegt dat tegen kopers naast de betaalknop." },
      {
        type: "p",
        text: "quickshop gebruikt noodzakelijke cookies om het inloggen te laten werken. Bezoeken tellen met Vercel Analytics wordt pas ingeschakeld nadat je op “Analytics accepteren” klikt; “Analytics weigeren” laat het uit. Je wijzigt je keuze op elk moment met de knop “Cookie settings” op de pagina van het Cookiebeleid.",
      },
      {
        type: "note",
        text: "quickshop is geen officieel Minecraft-product en is niet goedgekeurd door of verbonden met Mojang of Microsoft. Zorg ervoor dat wat je verkoopt in overeenstemming is met de Minecraft EULA en de richtlijnen van Mojang voor commercieel gebruik.",
      },
    ],
  },

  {
    section: "Hulp",
    slug: "troubleshooting",
    title: "Problemen oplossen",
    summary: "Veelvoorkomende problemen en wat je eraan doet.",
    blocks: [
      { type: "heading", text: "Een bestelling blijft op “Wachtend” staan" },
      {
        type: "list",
        items: [
          "Draait de server en tonen de “Instellingen” van de shop “Plugin verbonden”? Zo niet, controleer dan shopId en apiKey en typ /quickshop test, en op Velocity /quickshopv test.",
          "Open de pagina “Servers” van de shop: daar staat elke server waarvan de plugin bestellingen opvraagt, wanneer elke server voor het laatst contact had en welke bestellingen op hem wachten. De pagina van de bestelling zelf toont de leveringsgeschiedenis (verstuurd, geleverd, opnieuw geprobeerd of met de hand gemarkeerd), de laatste fout die een nieuwere plugin meldde en, als het kan, “Levering opnieuw proberen”.",
          "In een netwerk: komt de SERVER van de bestelling precies overeen met de serverInternalIp van een backend, met dezelfde hoofdletters en poort? Een backend krijgt alleen bestellingen voor zijn eigen adres, dus een verschil laat de bestelling op “Wachtend” staan zonder een regel in het log. Het adres van een modus wijzigen verplaatst zijn wachtende bestellingen, dus zet ook serverInternalIp op het nieuwe adres.",
          "Staat deliverToOfflinePlayers op false en is de koper offline? De bestelling wordt geleverd zodra hij de server betreedt.",
          "Is de bestelling “Vastgehouden”? Een betaling in geschil wacht op Stripe.",
          "Kijk in het serverlog. De plugin vermeldt één keer dat hij een bestelling met een ongeldige naam of een bestelling die te groot is voor de API overslaat (voer de commando's zelf uit en gebruik dan “Markeren als afgeleverd”). Bestellingen die voor offline kopers worden vastgehouden, komen alleen met debug: true in het log.",
          "Zegt de pagina van de bestelling “HANDMATIG AFLEVEREN”? De bestelling omvat meerdere servers en is opgeslagen voordat bestellingen werden gesplitst. Voer haar commando's uit op de juiste servers en gebruik dan “Markeren als afgeleverd”.",
        ],
      },
      { type: "heading", text: "Meldingen die spelers zien" },
      { type: "p", text: "Spelers zien meldingen in de taal van de shop. Hieronder staan ze in de Nederlandse versie." },
      {
        type: "table",
        columns: ["Melding", "Waarom", "Wat te doen"],
        rows: [
          ["Deze shop is nog niet open", "De shop heeft nog geen thema.", "Installeer er een thema op."],
          ["Deze shop kan nog geen betalingen ontvangen", "Stripe is niet gekoppeld of nog niet klaar.", "Rond Stripe af op de pagina “Portemonnee”."],
          ["De minimale bestelwaarde is ...", "Het totaal na promocodes is lager dan het minimum van Stripe voor de valuta.", "Voeg items toe. Gratis items werken via een code van 100% of een voucher."],
          [
            "Deze bestelling is lager dan de kleinste betaling die deze winkel kan aannemen",
            "Na omrekening naar de valuta van de uitbetalingen is het totaal lager dan het minimum van die valuta.",
            "Voeg items toe of stel de prijzen van de shop in de valuta van de uitbetalingen in.",
          ],
          ["Deze winkel is gesloten", "Een voucher van een shop waarvan de eigenaar zijn account heeft verwijderd of net verwijdert.", "Niets te doen; de shop deelt geen items meer uit."],
          ["Niet meer beschikbaar en uit je winkelwagen gehaald", "Een product is verborgen of verwijderd nadat de pagina was geladen.", "Niets; de rest kan nog steeds worden gekocht."],
          ["Vul je in-game gebruikersnaam in: 3 tot 16 letters, cijfers of underscores", "De naam is geen naam uit Java Edition.", "Gebruik de exacte Minecraft-naam."],
          ["Die code is niet geldig / Die code is opgebruikt", "Een foute code of geen resterende gebruiken.", "Controleer hem op de pagina “Kortingscodes”."],
          ["Je bent al aan het afrekenen met deze code", "Een gebruik wordt vastgehouden voor een onafgeronde betaling.", "Rond die af of wacht ongeveer 30 minuten."],
          ["Die vouchercode is niet geldig / Deze voucher is al ingewisseld", "Een foute code of al eerder gebruikt.", "Controleer hem op de pagina “Tegoedbonnen”."],
          ["Kon het afrekenen niet starten", "Stripe heeft de betaling geweigerd.", "Probeer het opnieuw of controleer je Stripe-account."],
          ["Too many requests (altijd in het Engels)", "Te veel pogingen binnen een minuut.", "Wacht een minuut."],
        ],
      },
      { type: "heading", text: "Meldingen die jij ziet" },
      {
        type: "table",
        columns: ["Melding", "Wat te doen"],
        rows: [
          [
            "“Couldn't connect. Check your shopId and apiKey.” (in het spel)",
            "Kopieer beide opnieuw uit “Instellingen”. Een verwijderde sleutel of een shopsleutel die voor een andere shop wordt gebruikt, werkt ook niet. Zijn beide goed, dan antwoordde quickshop met een fout: probeer het iets later opnieuw.",
          ],
          ["“quickshop is rate limiting this shop right now. Try again in ...” (in het spel)", "Meer dan 20 tests per minuut voor deze shop. Wacht zo lang als staat aangegeven."],
          ["“Er is nog geen plugin verbonden”", "Er heeft nog geen plugin verbinding gemaakt met quickshop voor deze shop. Controleer de configuratie, laad opnieuw en test dan."],
          ["“... includes up to ... stores. ... raises the limit.”", "De shoplimiet van je abonnement. Je shops blijven werken; verwijder een shop die je niet meer nodig hebt of stap via “Account” over op een groter abonnement."],
          ["“De koers van vandaag kon niet worden geladen, dus er is niets gewijzigd”", "Een nieuwe valuta opslaan vereist een koers. Probeer het over een paar minuten opnieuw."],
          ["“... have an open Stripe dispute / are not delivered yet / are still open”", "De shop kan nog niet worden verwijderd. Zie [Shopinstellingen](#shop-settings)."],
          ["“Dit thema hoort bij de plannen Pro en Network”", "Premiumthema's vereisen Pro of Network op het account van de eigenaar van de shop."],
          ["“Alleen de winkeleigenaar kan het thema wijzigen”", "Vraag de eigenaar het te installeren."],
          ["“You can keep at most 10 credentials”", "Verwijder een ongebruikte sleutel op de pagina “Account”."],
        ],
      },
      { type: "p", text: "Laadt er niets? De statuspagina toont of quickshop, zijn API en de eigen domeinen werken: https://status.kotelek.dev" },
      { type: "p", text: "Werkt het nog steeds niet? Vraag het op de Discord van quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
