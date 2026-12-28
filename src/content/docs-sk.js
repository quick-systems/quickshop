// Slovak documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Slovak versions show them.
import { ANALYTICS_DAYS, PLATFORM_FEE_PERCENT } from "@/lib/config";
import { CURRENCIES, formatMoney, minimumOrder } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { MOTD_LIMITS } from "@/lib/motd";
import { COMMAND_PRESETS, COMMAND_VARIABLES } from "@/lib/product-commands";
import { PRODUCT_LIMITS, productPriceLimits } from "@/lib/product-input";
import { MAX_CODE_LENGTH, MAX_USAGE_LIMIT } from "@/lib/promo-code-form";
import { MAX_NETWORK_ADDRESS, MAX_SHOP_NAME } from "@/lib/shop-settings";
import { PLAN_CURRENCIES, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";
import { MAX_PALETTES } from "@/lib/theme-contract";
import { customDomainPlans, customDomainsEnabled, proxyHost } from "@/lib/custom-domain-server";
import { domainConnectConfig } from "@/lib/domain-connect";
import { MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";
import { API_REQUESTS_PER_MINUTE, MAX_API_KEYS } from "@/lib/api-limits";
import { ORDER_PAGE_DEFAULT, ORDER_PAGE_MAX } from "@/lib/order-cursor";

export const CURRENCY_NAMES_SK = Object.freeze({
  PLN: "poľský zlotý",
  EUR: "euro",
  USD: "americký dolár",
  GBP: "britská libra",
  CAD: "kanadský dolár",
  AUD: "austrálsky dolár",
  CHF: "švajčiarsky frank",
  SEK: "švédska koruna",
  NOK: "nórska koruna",
  DKK: "dánska koruna",
  CZK: "česká koruna",
  BRL: "brazílsky real",
  JPY: "japonský jen",
});

export const LANGUAGE_NAMES_SK = Object.freeze({
  en: "angličtina",
  pl: "poľština",
  de: "nemčina",
  fr: "francúzština",
  es: "španielčina",
  it: "taliančina",
  pt: "portugalčina (Brazília)",
  nl: "holandčina",
  sv: "švédčina",
  nb: "nórčina",
  da: "dánčina",
  fi: "fínčina",
  cs: "čeština",
  sk: "slovenčina",
  hu: "maďarčina",
  ro: "rumunčina",
  tr: "turečtina",
  uk: "ukrajinčina",
  ja: "japončina",
});

export const VARIABLE_DESCRIPTIONS_SK = Object.freeze({
  player: "Nick kupujúceho v Minecrafte",
  product: "Názov tohto produktu",
  price: "Cena jedného kusu v tvojom obchode, pred zľavovými kódmi",
  currency: "Kód meny tvojho obchodu",
  shop: "Názov tvojho obchodu",
  order_id: "ID objednávky, užitočné v logoch a pri pomoci kupujúcemu",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Žiadna" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_SK[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_SK[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("sk-SK");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("sk-SK")} do ${max.toLocaleString("sk-SK")}`];
});

const CUSTOM_DOMAIN = {
  section: "Predaj",
  slug: "custom-domain",
  title: "Vlastná doména",
  summary: "Otvor obchod na vlastnej doméne, napríklad shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Tvoj obchod môže bežať na doméne, ktorú vlastníš, napríklad shop.example.com, namiesto odkazu quickshop. Platba, plugin a doručovanie fungujú rovnako, po zaplatení v Stripe sa kupujúci vrátia na tvoju doménu a odkaz quickshop funguje ďalej.",
    },
    { type: "heading", text: "Nastavenie" },
    {
      type: "steps",
      items: [
        "Otvor „Nastavenia“ obchodu, nájdi „Vlastná doména“, zadaj doménu a klikni na „Pridať doménu“. Panel ukáže, kde spravuješ DNS tejto domény, napríklad v Cloudflare.",
        DOMAIN_CONNECT
          ? "Ak panel ponúka „Pripojiť cez Cloudflare“, klikni naň, prípadne sa prihlás do Cloudflare a schváľ zmenu. Cloudflare pridá oba záznamy s nastavením „DNS only“ a pošle ťa späť do „Nastavenia“, kde sa DNS overí samo. Inak, alebo ak chceš, klikni na „Pridať záznamy ručne“."
          : "Prihlás sa tam, kde spravuješ DNS tejto domény (u registrátora, v Cloudflare, OVH a podobne).",
        `${DOMAIN_CONNECT ? "Ak chceš pridať záznamy ručne, vytvor" : "Vytvor"} každý z nich presne tak, ako v tabuľke v paneli: typ, názov, hodnota a v Cloudflare „Proxy status“ nastavený na „DNS only“.`,
        "Počkaj niekoľko minút a klikni na „Skontrolovať DNS“. Keď oba testy prejdú, doména má stav „Live“.",
        "Otvor doménu. Prvá návšteva môže trvať niekoľko sekúnd, pretože vtedy sa vystavuje certifikát HTTPS.",
      ],
    },
    { type: "heading", text: "Záznamy" },
    {
      type: "table",
      columns: ["Tvoja doména", "Záznam", "Hodnota", "Proxy"],
      rows: [
        ["Subdoména, napr. shop.example.com", "CNAME s názvom shop", PROXY_HOST, "DNS only"],
        ["Hlavná doména, napr. example.com", "Záznam A s názvom @", "IP adresa zobrazená v paneli", "DNS only"],
        ["Každá", "TXT s názvom _quickshop.shop (alebo _quickshop pre hlavnú doménu)", "quickshop-verify= a kód zobrazený v paneli", "Bez proxy"],
      ],
    },
    {
      type: "p",
      text: "Záznam TXT potvrdzuje, že doména patrí tebe, a viaže ju na tento obchod, takže ju nikto iný nemôže pripojiť. Neodstraňuj ho. Názvy zadávaš vzhľadom na svoju doménu, tak ako to chce väčšina poskytovateľov DNS: shop, @ alebo _quickshop.shop. Ak tvoj poskytovateľ vyžaduje celý názov, napríklad _quickshop.shop.example.com, použi sivý názov zobrazený v paneli pod každým záznamom.",
    },
    {
      type: "note",
      text: "V Cloudflare musí mať záznam CNAME alebo A „DNS only“ (sivý obláčik), nikdy „Proxied“ (oranžový obláčik). Oranžový obláčik skrýva adresu quickshop, takže „Skontrolovať DNS“ neprejde a doména nedostane certifikát HTTPS. Panel píše „DNS only“ pri každom zázname, ktorý má prepínač proxy.",
    },
    {
      type: "note",
      text: `Subdoména je najjednoduchšia. U väčšiny poskytovateľov hlavná doména nemôže mať záznam CNAME, preto používa záznam A. ALIAS, ANAME alebo splošťovanie CNAME (CNAME flattening) na hlavnej doméne, smerujúce na ${PROXY_HOST}, tiež fungujú. Obchod môže bežať na vašej doméne (example.com) alebo na jednej jej subdoméne (shop.example.com), nie hlbšej, ako a.shop.example.com.`,
    },
    { type: "heading", text: "Ako dlho to trvá" },
    {
      type: "p",
      text: "Väčšina poskytovateľov zverejní nové záznamy za pár minút, niektorí za pár hodín a vo výnimočných prípadoch to trvá až 48 hodín. „Skontrolovať DNS“ kontroluje záznamy vždy odznova, takže ak test ešte neprechádza, klikni naň neskôr. Zmenený záznam môže zostať vo vyrovnávacej pamäti tak dlho, ako trvalo jeho staré TTL, preto na čas nastavovania pomáha TTL 300 sekúnd.",
    },
    { type: "heading", text: "Plány a tím" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Vlastná doména funguje v každom pláne."
        : "Vlastná doména je v plánoch Pro a Network. Ak majiteľ obchodu prejde späť na Free, doména prestane otvárať obchod, ale zostane uložená a znova funguje, hneď ako majiteľ má Pro alebo Network.",
    },
    { type: "p", text: "Iba majiteľ obchodu môže doménu pridať, pripojiť, skontrolovať alebo odstrániť. Prihlásenie, panel a právne dokumenty sa vždy otvárajú na samotnom quickshop." },
    { type: "heading", text: "Odstránenie domény" },
    { type: "p", text: "Klikni na „Odstrániť“ v „Nastavenia“. Obchod okamžite prestane fungovať na tejto doméne; potom odstráň záznamy u svojho poskytovateľa DNS." },
    { type: "heading", text: "Riešenie problémov" },
    {
      type: "table",
      columns: ["Čo vidíš", "Riešenie"],
      rows: [
        ["„Not pointing to quickshop yet: No CNAME record / No A record“", "Záznam chýba alebo ešte nie je zverejnený. Skontroluj jeho názov a počkaj niekoľko minút."],
        ["„Cez proxy Cloudflare“", "Záznam má „Proxied“ (oranžový obláčik). V Cloudflare ho uprav a nastav „Proxy status“ na „DNS only“ (sivý obláčik)."],
        ["„Smeruje inam“", "Záznam CNAME alebo A má inú hodnotu. Zmeň ju na hodnotu z panela."],
        ["„V ceste stojí iný záznam“", "Ďalší záznam A alebo záznam AAAA (IPv6) smeruje inam, takže časť návštevníkov sa do obchodu nedostane. Odstráň záznam uvedený v hlásení."],
        ["„TXT vlastníctva sa zatiaľ nenašiel“", "Vytvor záznam TXT s názvom a hodnotou z panela, potom počkaj niekoľko minút."],
        ["„TXT vlastníctva má inú hodnotu“", "Skopíruj hodnotu z panela ešte raz, bez úvodzoviek a medzier."],
        [
          "„Táto doména je pripojená k inému obchodu quickshop“",
          "Niekto ju pridal skôr. Ak je doména tvoja, pridaj zobrazený záznam TXT, vymaž všetky ostatné záznamy TXT quickshop-verify= s rovnakým názvom, počkaj niekoľko minút a pridaj doménu znova: prejde na tvoj obchod.",
        ],
        ["„Hlavné domény zatiaľ nie sú dostupné“", "Použi subdoménu, napríklad shop.example.com."],
        [
          "Upozornenie na certifikát alebo súkromie v prehliadači",
          "Počkaj minútu a obnov stránku; certifikát sa vystavuje pri prvej návšteve. Ak upozornenie zostáva, klikni na „Skontrolovať DNS“: doména musí mať stav „Live“.",
        ],
        ["Obyčajná stránka „Nenájdené“ na doméne", "Doména nemá stav „Live“: ešte nie je overená, obchod ešte nie je otvorený alebo majiteľ nemá Pro ani Network."],
      ],
    },
  ],
};

export const DOCS_SK = [
  {
    section: "Prvé kroky",
    slug: "introduction",
    title: "Úvod",
    summary: "Čo je quickshop a ako funguje predaj.",
    blocks: [
      {
        type: "p",
        text: "quickshop ti umožňuje predávať veci na tvojom hernom serveri - ranky, kľúče, kity a čokoľvek iné - a vydáva ich automaticky v momente, keď hráč zaplatí. Dnes sú podporované servery Minecraft Java Edition na Spigot a Paper od 1.8.8, Folia od 1.20.1 a siete BungeeCord, Waterfall a Velocity. Ďalšie hry pribudnú neskôr. Podrobnosti v článku [Podporované platformy](#platforms).",
      },
      {
        type: "p",
        text: "Celok má tri časti. V paneli zakladáš obchody, produkty a platby. Na stránke obchodu nakupujú hráči. Plugin quickshop na tvojom serveri preberá zaplatené objednávky a vykonáva ich príkazy v konzole.",
      },
      {
        type: "p",
        text: "Peniaze zostávajú u teba. Platby vznikajú na tvojom vlastnom účte Stripe, quickshop nikdy nedrží tvoj zostatok a Stripe vyplatí prostriedky na tvoj bankový účet podľa svojho bežného harmonogramu. Začni zadarmo a prejdi na Pro alebo Network, keď sa ti zíde nižšia provízia alebo viac obchodov.",
      },
      {
        type: "note",
        text: "Potrebuješ účet Discord na prihlásenie, účet Stripe, ktorý môže prijímať platby v tvojej krajine, a server Minecraft, na ktorý môžeš inštalovať pluginy. Panel je aj v slovenčine; názvy tlačidiel tu uvádzame v úvodzovkách.",
      },
      {
        type: "p",
        text: "Práve začínaš? Prečítaj si po poradí [Založ obchod](#create-a-shop), [Pripoj Stripe](#connect-stripe) a [Zoznam pred štartom](#go-live). [Riešenie problémov](#troubleshooting) zhromažďuje najčastejšie hlásenia a radí, čo s nimi robiť.",
      },
    ],
  },
  {
    section: "Prvé kroky",
    slug: "create-a-shop",
    title: "Založ obchod",
    summary: "Prvý obchod otvoríš za minútu.",
    blocks: [
      { type: "p", text: "Prihlás sa cez Discord, otvor panel a klikni na „Nový obchod“. Sprievodca sa opýta na päť vecí a vedľa ukáže živý náhľad obchodu:" },
      {
        type: "table",
        columns: ["Krok", "Čo vybrať"],
        rows: [
          ["„Name“", `Názov viditeľný v hlavičke obchodu, do ${MAX_SHOP_NAME} znakov.`],
          ["„Hra“", "Minecraft. Ďalšie hry pribudnú neskôr."],
          ["„Mena“", "Mena, v ktorej platia hráči. V nej určuješ ceny produktov a v nej účtuje Stripe. Pozri [Meny a jazyky](#currencies-languages)."],
          [
            "„Jazyk“",
            "Jazyk obchodu, košíka, hlásení a platby Stripe. Na začiatku je to jazyk tvojho prehliadača a výber meny ako PLN alebo JPY navrhne vhodný jazyk, kým si ho nevyberieš sám.",
          ],
          ["„Súhrn“", "Skontroluj všetko a klikni na „Vytvoriť obchod“. „Upraviť“ vráti na ktorýkoľvek krok."],
        ],
      },
      { type: "p", text: "Názov, menu a jazyk neskôr zmeníš v „Nastavenia“ obchodu." },
      { type: "heading", text: "Po založení" },
      {
        type: "p",
        text: "Dostaneš sa na stránku obchodu. Vidno na nej celkový zárobok, graf predaja, tržby za posledných 24 hodín, 7 a 30 dní a mriežku „Spravovať“: „Produkty“, „Režimy servera“, „Zľavové kódy“, „Poukazy“, „Objednávky“, „Tím“, „MOTD“ a „Nastavenia“. „Upraviť“ otvorí nastavenia a „Zobraziť“ otvorí stránku obchodu v novej karte.",
      },
      {
        type: "note",
        text: "Nový obchod ešte nie je otvorený. Jeho stránka odpovedá „not found“ a platba sa odmieta, kým nenainštaluješ tému. Vedie k tomu banner „Vyber tému“. Pozri [Zoznam pred štartom](#go-live).",
      },
      { type: "heading", text: "Koľko obchodov" },
      {
        type: "p",
        text: `Free zahŕňa ${SHOP_LIMIT} tvoj obchod, Pro až ${PRO_LIMITS.shops} a Network nemá limit plánu, v rámci férového používania. Obchody, ktoré ti sprístupnili iní, sa nepočítajú. Zvyčajne sa zakladá jeden obchod na server alebo sieť. Obchody, ktoré už máš, fungujú aj po prechode na menší plán; len nezaložíš ďalší.`,
      },
      {
        type: "p",
        text: "Ak ťa quickshop požiada o prijatie aktuálnych dokumentov, prečítaj si uvedené dokumenty, zaškrtni políčko a pokračuj. Prezeranie, export dát a zmazanie účtu to nikdy nevyžadujú.",
      },
    ],
  },
  {
    section: "Prvé kroky",
    slug: "connect-stripe",
    title: "Pripoj Stripe",
    summary: "Nastav platby, kým začneš predávať.",
    blocks: [
      {
        type: "p",
        text: "Otvor „Peňaženka“ v menu panela a klikni na „Pripojiť Stripe“. Stripe na svojich stránkach požiada o údaje firmy a bankového účtu a potom ťa pošle späť. Bez toho nič nepredáš, pretože platby idú priamo na tvoj účet.",
      },
      {
        type: "table",
        columns: ["Stav", "Čo znamená"],
        rows: [
          ["„Nepripojené“", "Ešte nemáš účet Stripe. Klikni na „Pripojiť Stripe“."],
          ["„Nastavenie nedokončené“", "Stripe ešte potrebuje údaje. Klikni na „Dokončiť nastavenie Stripe“; stránka ukáže, koľko položiek Stripe čaká."],
          [
            "„V kontrole“",
            "Údaje sú odoslané a Stripe ich kontroluje. Zvyčajne to trvá do jedného dňa a nemusíš nič robiť. Účet v testovacom režime tu môže zostať, kým ho neprepneš na ostrý režim.",
          ],
          ["„Pripojené“", "Môžeš predávať. Stránka ukazuje tvoju krajinu a menu výplat."],
        ],
      },
      {
        type: "p",
        text: "Zoznam pod stavom sleduje „Údaje o firme odoslané“, „Platby kartou zapnuté“ a „Výplaty na tvoj bankový účet zapnuté“. „Panel Stripe“ otvorí tvoj účet Stripe, kde vidíš platby, vrátenia, spory a výplaty. Po pripojení prepínač „FAKTÚRY PRE KUPUJÚCICH“ nižšie zapne faktúry Stripe pre tvoj predaj (pozri [Faktúry a potvrdenia](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop nikdy nevidí údaje kariet ani kľúče API Stripe. Jeden účet Stripe obsluhuje všetky tvoje obchody. Obchody, ktoré len pomáhaš viesť ako člen tímu, prijímajú platby na účet Stripe ich majiteľa, nie na tvoj.",
      },
    ],
  },
  {
    section: "Prvé kroky",
    slug: "go-live",
    title: "Zoznam pred štartom",
    summary: "Všetko, čo obchod potrebuje, kým hráči začnú nakupovať.",
    blocks: [
      {
        type: "steps",
        items: [
          "Stránka „Peňaženka“ ukazuje Stripe ako „Pripojené“.",
          "Obchod má tému. Otvor „Témy“, vyber tému a nainštaluj ju na obchod - práve to obchod otvára.",
          "Je aspoň jeden produkt s príkazmi a zapnutým „Zobraziť v obchode“.",
          "Plugin je nainštalovaný, ID obchodu a kľúč API sú v jeho konfigurácii a /quickshop test odpovedá „Connected to the API successfully.“",
          "„Nastavenia“ obchodu ukazujú „Plugin pripojený“ v sekcii „PRIPÁJANIE TVOJHO SERVERA“.",
          "Urob skúšobné doručenie: vygeneruj jeden poukaz, uplatni ho na stránke obchodu so svojím nickom a sleduj, ako sa vykonajú príkazy. Nič to nestojí a v „Objednávky“ sa objaví ako bezplatná objednávka.",
        ],
      },
      {
        type: "p",
        text: "Potom zdieľaj odkaz z tlačidla „Zobraziť“ na stránke obchodu: https://quickshop.kotelek.dev/shop/<ID tvojho obchodu>. Náhľady odkazov na Discorde a inde ukazujú tvoje logo a názov obchodu.",
      },
    ],
  },

  {
    section: "Tvoj obchod",
    slug: "shop-settings",
    title: "Nastavenia obchodu",
    summary: "Každá možnosť na stránke „Nastavenia“.",
    blocks: [
      {
        type: "p",
        text: "Otvor obchod a klikni na „Nastavenia“ (alebo „Upraviť“). Zmeny sa zbierajú na lište v dolnej časti obrazovky: „Uložiť zmeny“ (alebo Ctrl+S / Cmd+S) ich uloží, „Zahodiť“ ich zahodí a pri odchode zo stránky s neuloženými zmenami sa zobrazí otázka.",
      },
      {
        type: "table",
        columns: ["Možnosť", "Čo robí", "Limity"],
        rows: [
          ["„Názov obchodu“", "Viditeľný v hlavičke obchodu a v náhľadoch odkazov.", `Do ${MAX_SHOP_NAME} znakov.`],
          ["„Logo“", "Viditeľné v hlavičke obchodu a v náhľadoch odkazov.", "PNG, JPG, WEBP alebo GIF, do 2 MB."],
          ["„Mena“", "Mena, v ktorej platia hráči. Uloženie novej prepočíta ceny všetkých produktov, podrobnosti nižšie.", `Jedna z ${CURRENCIES.length} podporovaných mien.`],
          [
            "„Jazyk obchodu“",
            "V tomto jazyku hráči vidia obchod, košík a platbu Stripe. Názvy a popisy produktov zostávajú také, ako ich napíšeš.",
            `Jeden z ${LOCALES.length} podporovaných jazykov.`,
          ],
          [
            "„Adresa siete“",
            "Verejná adresa, na ktorú hráči vstupujú, napríklad play.example.net. Obchod potom ukazuje počet hráčov naživo a tlačidlo „Kopírovať IP“. Nechaj prázdne, aby si skryl jedno aj druhé.",
            `Do ${MAX_NETWORK_ADDRESS} znakov.`,
          ],
        ],
      },
      { type: "heading", text: "Zmena meny" },
      {
        type: "p",
        text: "Uloženie novej meny vyžaduje potvrdenie a potom prepočíta ceny všetkých produktov aj pôvodné (preškrtnuté) ceny podľa dnešného kurzu, so zaokrúhlením na centy (na celé jeny pri JPY). Hráči hneď vidia nové ceny. Staré objednávky si ponechajú svoju menu. Percentuálne zľavové kódy nepotrebujú zmenu. Prepočítajú sa aj ceny možností, pevné akciové ceny, kódy s pevnou sumou, minimálne hodnoty košíka a mesačný cieľ.",
      },
      {
        type: "note",
        text: "Ak sa dnešný kurz nedá načítať, nič sa neuloží a panel ukáže „Today's exchange rate could not be loaded, so nothing was changed.“ Skús to znova o niekoľko minút.",
      },
      { type: "heading", text: "Téma" },
      {
        type: "p",
        text: "Panel „TÉMA“ ukazuje nainštalovanú tému. Ak má téma viac ako jednu farebnú paletu, majiteľ tu môže prepínať palety a obchod hneď používa nové farby. „Zmeniť tému“ otvorí obchod s témami a „Upraviť vzhľad“ otvorí stránku Look obchodu. Pozri [Témy](#themes) a [Look](#look).",
      },
      { type: "heading", text: "Pripojenie servera" },
      {
        type: "p",
        text: "Táto sekcia vedie konfiguráciou pluginu: „Vytvoriť kľúč pre tento obchod“, „Kopírovať ID“, vloženie oboch hodnôt do konfigurácie pluginu a príkaz /quickshop test. Stav pod tým sa zmení, keď sa plugin pripojí k quickshop. Pozri [Inštalácia pluginu](#install-plugin).",
      },
      { type: "heading", text: "Zmazanie obchodu" },
      {
        type: "p",
        text: "Iba majiteľ vidí „NEBEZPEČNÁ ZÓNA“. „Odstrániť obchod“ natrvalo zmaže obchod spolu s produktmi, režimami servera, zľavovými kódmi, poukazmi, objednávkami a nahratými obrázkami. Ak chceš zachovať históriu objednávok, najprv použi „Vyžiadať svoje údaje“ na stránke „Účet“. Zmazanie sa odmietne, keď:",
      },
      {
        type: "list",
        items: [
          "objednávka má otvorený spor v Stripe - počkaj, kým ho Stripe uzavrie;",
          "objednávka za posledných 120 dní, platená alebo bezplatná, nie je ani doručená, ani vrátená - najprv ju doruč, označ ako doručenú alebo vráť peniaze;",
          "platba Stripe v tomto obchode je ešte otvorená alebo čaká na oneskorenú platbu, napríklad bankový prevod - počkaj, kým sa zaplatí alebo vyprší (platby vypršia po približne 30 minútach).",
        ],
      },
    ],
  },
  {
    section: "Tvoj obchod",
    slug: "currencies-languages",
    title: "Meny a jazyky",
    summary: "V čom platia hráči a v akom jazyku čítajú.",
    blocks: [
      { type: "heading", text: "Meny" },
      {
        type: "p",
        text: `Obchod má jednu menu: ${CURRENCY_LIST}. Hráči v nej platia vždy - v obchode nie je prepínač mien. Ak sa líši od meny tvojich výplat, Stripe ju prevedie.`,
      },
      {
        type: "p",
        text: "Každá platená objednávka po zľavových kódoch musí dosiahnuť aspoň minimum Stripe pre danú menu. Košík ukazuje minimum, kým je suma nižšia, a platba odpovedá „Minimálna hodnota objednávky je ...“ so sumou. Bezplatná objednávka (kód 100 % alebo poukaz) minimum nemá. Cena jedného produktu sa vojde do rozsahov z tabuľky.",
      },
      {
        type: "table",
        columns: ["Mena", "Najmenšia platená objednávka", "Cena jedného produktu"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY nemá desatinné časti: ceny sú v celých jenoch.",
          "Ak výplaty Stripe dostávaš v inej mene, Stripe prepočíta sumu a musí spĺňať aj minimum tej meny (napríklad 2.00 PLN alebo 15.00 CZK). Príliš malá suma dostane hlásenie „Táto objednávka je nižšia ako najmenšia platba, ktorú tento obchod môže prijať. Pridaj ďalšie položky.“ Ceny v mene výplat sa tomu dajú vyhnúť.",
        ],
      },
      { type: "heading", text: "Jazyky" },
      { type: "p", text: `Obchod hovorí jazykom nastaveným v „Nastavenia“: ${LANGUAGE_LIST}. Hráči ho nemôžu zmeniť.` },
      {
        type: "p",
        text: "Prekladajú sa: tlačidlá, košík, hlásenia a chyby a platobná stránka Stripe (pri ukrajinčine si jazyk volí Stripe sám). Neprekladajú sa: všetko, čo píšeš sám (názov obchodu, produkty, režimy servera, MOTD), e-maily s potvrdením a náhľady odkazov. Právne dokumenty existujú po anglicky a po poľsky; ostatné jazyky odkazujú na anglickú verziu.",
      },
    ],
  },
  {
    section: "Tvoj obchod",
    slug: "team",
    title: "Pozvi ľudí do obchodu",
    summary: "Nechaj tím spravovať obchod bez zdieľania prihlásenia.",
    blocks: [
      {
        type: "p",
        text: `Otvor obchod a klikni na „Tím“ (v menu obchodu alebo v mriežke „Spravovať“), aby si niekoho pozval na pomoc. Pozývaš e-mailovou adresou alebo používateľským menom Discord - tým s @, ktorým sa prihlasuje, nie zobrazovaným menom. Miesta v tíme sa riadia plánom vlastníka obchodu: vo Free žiadne, v Pro až ${PRO_LIMITS.teamMembers} na obchod a v Network ${NETWORK_LIMITS.teamMembers}, vrátane čakajúcich pozvánok. Ľudia, ktorí už v tíme sú, v ňom zostanú aj po prechode na menší plán.`,
      },
      {
        type: "steps",
        items: [
          "Otvor obchod, potom „Tím“.",
          "Zadaj e-mailovú adresu alebo používateľské meno Discord a klikni na „Pozvať“.",
          "Pozvaná osoba dostane e-mail s odkazom. Ak nemá adresu, na ktorú sa dá poslať e-mail, odkaz sa skopíruje do tvojej schránky a pošleš ho sám. „Čakajúce pozvánky“ ukazuje každý odkaz s tlačidlom kopírovania.",
          "Osoba sa prihlási cez Discord a prijme pozvánku. Obchod sa jej potom objaví v paneli s označením „Zdieľaný s tebou“.",
        ],
      },
      {
        type: "p",
        text: "Pozvánka funguje iba pre osobu, ktorú uvádza: e-mailová pozvánka pre účet Discord s touto e-mailovou adresou, pozvánka podľa mena pre účet s týmto používateľským menom Discord. Platí 7 dní, do použitia alebo do odvolania. Môžeš poslať do 20 pozvánok za hodinu.",
      },
      {
        type: "p",
        text: "V Pro spravuje každý v tíme celý obchod: produkty, režimy servera, zľavové kódy, poukazy, MOTD, objednávky a vrátenia. V Network dáš každému rolu, ktorá určuje, čo smie robiť, napríklad podporu, ktorá vybavuje objednávky a doručenia, ale nie produkty. Kľúč API vytvorený členom tímu funguje aj pre tento obchod, takže môže spustiť plugin na vlastnom serveri.",
      },
      {
        type: "note",
        text: "Iba ty, majiteľ, môžeš zmazať obchod, zmeniť jeho tému, paletu alebo Look, ručne označovať objednávky ako doručené a pozývať a odstraňovať ľudí - tvoj plán, tvoje ostatné obchody a tvoje výplaty Stripe zostávajú tvoje. Keď niekoho odstrániš na stránke „Tím“, jeho prístup, vrátane jeho kľúčov API k tomuto obchodu, sa okamžite končí. Člen tímu môže obchod aj sám opustiť.",
      },
      { type: "heading", text: "Keď sa pozvánka odmietne" },
      {
        type: "table",
        columns: ["Hlásenie", "Čo urobiť"],
        rows: [
          ["„This invitation was sent to ...“", "Osoba je prihlásená na inom účte Discord. Nech sa prihlási na pozvaný."],
          ["„Sign out and sign in with Discord again ...“", "quickshop nevedel prečítať jej aktuálne používateľské meno Discord. Opätovné prihlásenie ho obnoví."],
          ["„Tomuto používateľskému menu na Discorde zodpovedá viac ako jeden účet“", "Pozvi túto osobu e-mailovou adresou."],
          ["„Táto pozvánka už nie je platná“", "Pozvánka vypršala, bola použitá alebo odvolaná. Pošli novú."],
        ],
      },
    ],
  },
  {
    section: "Tvoj obchod",
    slug: "motd",
    title: "Správa dňa (MOTD)",
    summary: "Novinky a odkazy na vrchu obchodu.",
    blocks: [
      {
        type: "p",
        text: "Otvor obchod a klikni na „MOTD“. Zapni „Zobraziť v mojom obchode“, vyplň potrebné polia a ulož (Ctrl+S / Cmd+S). Náhľad ukazuje správu na počítači a telefóne. Nič sa nezobrazí, keď je prepínač vypnutý alebo sú všetky polia prázdne.",
      },
      {
        type: "table",
        columns: ["Pole", "Čo to je", "Limit"],
        rows: [
          ["„Zvýraznenie“", "Krátky riadok na banneri s tónom: „Info“, „Úspech“, „Upozornenie“ alebo „Nebezpečenstvo“.", `${MOTD_LIMITS.highlight} znakov`],
          ["„Titulok“", "Nadpis v jednom riadku.", `${MOTD_LIMITS.title} znakov`],
          [
            "„SPRÁVA“",
            "Hlavný text. Podporuje **tučné písmo**, *kurzívu*, [štítok](https://example.com) a zalomenia riadkov; všetko ostatné sa zobrazí ako obyčajný text.",
            `${MOTD_LIMITS.body} znakov`,
          ],
          ["„OZNAM“", "Menšia poznámka, napríklad hodiny technickej prestávky. Podporuje tučné písmo, kurzívu a odkazy.", `${MOTD_LIMITS.notice} znakov`],
          ["„Odkazy“", "Tlačidlá, napríklad Discord alebo Podmienky.", `Do ${MOTD_LIMITS.links}, štítky do ${MOTD_LIMITS.linkLabel} znakov`],
        ],
      },
      { type: "note", text: "Akceptujú sa iba odkazy https://, bez používateľského mena a hesla v adrese. To, kde sa MOTD na stránke zobrazí, závisí od témy." },
    ],
  },

  {
    section: "Predaj",
    slug: "add-products",
    title: "Pridaj produkty",
    summary: "Vytvor veci, ktoré môžu hráči kúpiť.",
    blocks: [
      { type: "p", text: `V obchode otvor „Produkty“ a klikni na „Pridať produkt“. Produkt potrebuje názov, cenu a zvyčajne príkazy, ktoré ho vydávajú. Free ukazuje v obchode až ${FREE_LIMITS.activeProductsPerShop} produktov a Pro až ${PRO_LIMITS.activeProductsPerShop}; Network nemá limit plánu. Skryté produkty sa nepočítajú.` },
      {
        type: "table",
        columns: ["Pole", "Čo robí", "Limity"],
        rows: [
          ["„Name“", "To vidí hráč, napr. „Rank VIP“.", `Povinné, do ${PRODUCT_LIMITS.name} znakov.`],
          ["„Popis“", "Viditeľný pod názvom v obchode. Zalomenia riadkov zostávajú.", `Nepovinný, do ${PRODUCT_LIMITS.description} znakov.`],
          ["„Obrázok produktu“", "Viditeľný vedľa produktu na stránke obchodu.", "Nepovinný. PNG, JPG, WEBP alebo GIF, do 2 MB."],
          [
            "„Režim servera“",
            "Zobrazí sa, keď obchod má režimy servera. Objednávky idú na server tohto režimu. Predvolene „Bez konkrétneho režimu, zobrazí sa vo Všetkých“.",
            "Pozri [Režimy servera a siete](#server-modes).",
          ],
          ["„Príkazy“", "Príkazy konzoly, ktoré vydávajú nákup. Pozri [Príkazy a premenné](#commands).", `Do ${PRODUCT_LIMITS.commands} príkazov, spolu ${PRODUCT_LIMITS.action} znakov.`],
          [
            "„Cena“",
            "Cena jedného kusu v mene obchodu. Centy oddeľuj bodkou, napr. 9.99; JPY prijíma celé jeny. Formulár upozorní, keď jeden kus stojí menej ako najmenšia platená objednávka.",
            "Od najmenšej jednotky po približne 100 000 amerických dolárov v tvojej mene, pozri [Meny a jazyky](#currencies-languages).",
          ],
          ["„Pôvodná cena“", "Viditeľná vedľa ceny ako preškrtnutá, pri zľave.", "Nepovinná, musí byť vyššia ako cena."],
          [
            "„Limit na objednávku“",
            "Najviac kusov tohto produktu v jednej objednávke. Zadaj 1 pre ranky, ktoré hráč potrebuje iba raz.",
            `Nepovinný, od 1 do ${PRODUCT_LIMITS.maxPerOrder}. Prázdne pole umožňuje 64.`,
          ],
          ["„Zobraziť v obchode“", "Vypnuté skryje produkt: hráči ho nemôžu vidieť ani kúpiť, ale jeho poukazy stále fungujú.", "Predvolene zapnuté."],
        ],
      },
      { type: "p", text: "Produkt bez príkazov sa dá predať, ale jeho doručenie na serveri nič neurobí - používaj to iba pre veci, ktoré vydávaš sám." },
      { type: "heading", text: "Správa produktov" },
      {
        type: "list",
        items: [
          "Stránka „Produkty“ ukazuje každý produkt s cenou, zľavnenou cenou, prvým príkazom a označeniami „Skrytý“ a „Max“ (limit na objednávku). Vyhľadávanie nájde produkty podľa názvu alebo príkazu.",
          "„Upraviť“ otvorí formulár. „Duplikovať“ na vrchu formulára otvorí kópiu s vyplnenými poľami a dodatkom „ (kópia)“ v názve; kópia vznikne až po uložení.",
          "Zmena ceny sa hneď prejaví v obchode. Hráč, ktorý už má položku v košíku, zaplatí novú cenu na stránke Stripe.",
          "Skrytie alebo zmazanie produktu ho okamžite stiahne z predaja. Hráč, ktorý ho má v košíku, uvidí „Už nie je k dispozícii, odstránené z košíka“ a môže zaplatiť zvyšok.",
          "Zmazanie produktu zmaže aj jeho poukazy. Podané objednávky zostávajú a nedoručené sa stále doručia s príkazmi, s ktorými sa kúpili.",
        ],
      },
    ],
  },
  {
    section: "Predaj",
    slug: "import",
    title: "Import z Tebex alebo CraftingStore",
    summary: "Prenes kategórie a balíky za pár minút.",
    blocks: [
      {
        type: "p",
        text: "Prechádzaš z Tebex alebo CraftingStore? Otvor „Produkty“ v obchode a klikni na „Importovať“. quickshop prečíta tvoj katalóg pomocou tvojho kľúča, ukáže, čo našiel, a skopíruje vybrané balíky do obchodu ako skryté produkty.",
      },
      {
        type: "steps",
        items: [
          "Vyber Tebex alebo CraftingStore a vlož kľúč. V Tebex je to „Public token“ v paneli tvorcu, v „Developers“, „API keys“. V CraftingStore je to token jedného z tvojich serverov, v „Servers“ v jeho paneli.",
          "Klikni na „Načítať balíky“. Zoznam ukazuje názov, cenu, popis a obrázok každého balíka, zoskupené podľa kategórií, spolu s tým, čo quickshop nemôže skopírovať.",
          "Zaškrtni balíky, ktoré chceš, a klikni na „Importovať“. Balíky s rovnakým názvom ako produkt, ktorý už v obchode je, sú na začiatku odškrtnuté.",
          "Ďalšia stránka ukazuje, čo každý produkt ešte potrebuje. Otvor každý z nich, pridaj príkazy, skontroluj cenu a zapni „Zobraziť v obchode“.",
        ],
      },
      { type: "heading", text: "Čo sa kopíruje" },
      {
        type: "table",
        columns: ["V starom obchode", "V quickshop"],
        rows: [
          ["Názov balíka", `Názov produktu, do ${PRODUCT_LIMITS.name} znakov.`],
          ["Cena", "Rovnaké číslo. Neprepočítava sa, keď starý obchod používal inú menu, preto ju skontroluj."],
          ["Popis", `Obyčajný text bez formátovania (zalomenia riadkov a odrážky zostávajú), do ${PRODUCT_LIMITS.description} znakov.`],
          ["Obrázok", "Kopíruje sa do quickshop, keď ho Tebex alebo CraftingStore hostujú u seba a je to PNG, JPG, WEBP alebo GIF do 2 MB."],
          [
            "Kategória",
            "Režim servera s rovnakým názvom (do 40 znakov) a bez internej adresy, takže ho môže doručiť ktorýkoľvek server. Podkategória sa stane režimom „Kategória / Podkategória“ a existujúci režim s rovnakým názvom sa použije znova. Obchod môže mať do 30 režimov; produkty nad tento limit idú bez režimu. Vypni túto možnosť, aby si importoval bez režimov.",
          ],
          ["Vypnuté množstvo (Tebex)", "Limit na objednávku rovný 1."],
        ],
      },
      { type: "heading", text: "Čo dopĺňaš ručne" },
      {
        type: "list",
        items: [
          "Príkazy. Ani Tebex, ani CraftingStore neposkytujú príkazy balíkov iným aplikáciám, takže každý produkt príde bez nich. Pozri [Príkazy a premenné](#commands); nick kupujúceho je {player}.",
          "Predplatné. quickshop predáva jednorazové nákupy, takže balíky Tebex dostupné iba ako predplatné sa neimportujú; balíky predávané oboma spôsobmi prídu ako jednorazové nákupy.",
          "Bezplatné balíky, balíky bez ceny a ceny mimo rozsahu tvojho obchodu sa neimportujú. Bezplatné položky rozdávaj poukazom alebo zľavovým kódom 100 %.",
          "Možnosti, premenné, limity na hráča, akcie a zľavy sa nekopírujú.",
          "Obrázky hostované inde sa nekopírujú. Nahraj ich vo formulári produktu.",
          "Balíky z dynamických kategórií Tebex, ktoré Tebex iným aplikáciám neukazuje.",
        ],
      },
      {
        type: "note",
        text: `Kľúč slúži iba na tento import. quickshop ho neukladá ani neloguje a nič nemení v tvojom starom obchode. Importované produkty sú skryté, kým nezapneš „Zobraziť v obchode“, takže hráči nikdy neuvidia produkt bez príkazov. Do ${MAX_IMPORT_PACKAGES} balíkov na jeden import.`,
      },
    ],
  },
  {
    section: "Predaj",
    slug: "commands",
    title: "Príkazy a premenné",
    summary: "Čo sa vykoná na serveri, keď sa objednávka doručuje.",
    blocks: [
      {
        type: "p",
        text: `Produkt má do ${PRODUCT_LIMITS.commands} príkazov konzoly. Vykonávajú sa zhora nadol v konzole servera, raz na každý kúpený kus: košík s 3 kľúčmi od truhlíc vykoná príkaz kľúča 3-krát. Vynechaj lomku na začiatku - editor ju označí a navrhne odstránenie.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Premenné" },
      { type: "p", text: "Napíš { v príkaze alebo otvor „Premenné“, aby si vložil premennú. Pod každým príkazom editor ukáže, ako sa vykoná s ukážkovými hodnotami." },
      {
        type: "table",
        columns: ["Premenná", "Nahrádza sa", "Príklad"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_SK[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} dopĺňa plugin na tvojom serveri; fungujú aj {{player}} a %player%. Ostatné dopĺňa quickshop pri podaní objednávky, takže fungujú s každou verziou pluginu. {price} má dve desatinné miesta (pri JPY žiadne). Všetko ostatné v zložených zátvorkách sa odošle presne tak, ako to napíšeš, a editor na to upozorňuje.",
      },
      { type: "heading", text: "Šablóny" },
      {
        type: "p",
        text: "Šablóny („Predvoľby“) vložia hotový príkaz s označenou časťou, ktorú zvyčajne meníš, takže stačí začať písať. Vyžadujú plugin uvedený vedľa nich na tvojom serveri. Názvy sú rovnaké ako v paneli.",
      },
      {
        type: "table",
        columns: ["Šablóna", "Plugin", "Príkaz"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Skratky v editore" },
      {
        type: "list",
        items: [
          "Enter pridá nový príkaz nižšie a rozdelí riadok v mieste kurzora. Backspace v prázdnom príkaze ho odstráni.",
          "Alt+šípka hore a Alt+šípka dole posúvajú príkaz; tlačidlá so šípkami robia to isté.",
          "Vloženie viacerých riadkov vytvorí jeden príkaz na riadok.",
          "Ctrl+Enter alebo Cmd+Enter uloží produkt.",
          "Tabulátory a iné riadiace znaky sa odmietajú.",
        ],
      },
      { type: "note", text: "Príkazy sa kopírujú do každej objednávky v momente jej podania. Neskoršia úprava produktu nemení objednávky, ktoré už čakajú na doručenie." },
    ],
  },
  {
    section: "Predaj",
    slug: "promo-codes",
    title: "Zľavové kódy",
    summary: "Dávaj zľavy pomocou kódov.",
    blocks: [
      { type: "p", text: "Otvor „Zľavové kódy“ v obchode. Vyplň „Kód“, „Zľava %“ a, ak chceš, „Max. použití“, a potom vytvor kód. Hneď funguje v obchode." },
      {
        type: "table",
        columns: ["Pole", "Pravidlá"],
        rows: [
          ["„Kód“", `Do ${MAX_CODE_LENGTH} znakov, bez medzier, jedinečný v obchode. Ukladá sa veľkými písmenami; hráči ho môžu zadať ľubovoľnou veľkosťou písmen.`],
          ["„Zľava %“", "Celé číslo od 1 do 100."],
          ["„Max. použití“", `Prázdne znamená bez limitu, inak od 1 do ${MAX_USES}. Použitie sa počíta, keď sa spustí platba s kódom, a vráti sa, ak táto platba vyprší nezaplatená.`],
        ],
      },
      {
        type: "p",
        text: "Každý kód má stav „Aktívny“ alebo „Vyčerpaný“ a ukazovateľ využitia. „Upraviť“ mení zľavu a limit použití; zmazanie kód okamžite vypne. Kód môže mať dátum konca; ak ho nemá, zmaž ho, keď akcia skončí.",
      },
      { type: "heading", text: "Pri platbe" },
      {
        type: "list",
        items: [
          "Hráči zadávajú kód do poľa „Promo kód (nepovinné)“ v košíku. Zľava sa zobrazí na platobnej stránke Stripe.",
          "Percento sa odpočíta z každého produktu v košíku, zaokrúhlené na kus. V Pro a Network môže kód odpočítať aj pevnú sumu alebo platiť len pre niektoré produkty či kategórie.",
          "Kód 100 % robí objednávku bezplatnou: obíde Stripe, nemá minimum a hneď ide na doručenie.",
          "V ostatných prípadoch suma po zľave stále musí dosiahnuť najmenšiu platenú objednávku pre tvoju menu.",
        ],
      },
      { type: "heading", text: "Kódy s limitom použití" },
      {
        type: "p",
        text: "Keď hráč začne platbu s kódom, jedno použitie sa pre neho drží približne 30 minút, takže kód sa nikdy nepoužije častejšie, než dovoľuje limit. Opustená platba vráti použitie, keď ju Stripe necháte vypršať. Pri kóde s limitom môže jeden kupujúci, rozpoznaný podľa sieťovej adresy, začať jednu platbu s týmto kódom za pol hodiny (dve pri kódoch s aspoň 20 použitiami), zaplatenú alebo nie; ďalší pokus uvidí „S týmto kódom už máš otvorenú platbu. Dokonči ju alebo to skús neskôr.“ Platby s kódom s limitom ponúkajú iba spôsoby potvrdzované hneď, bez prevodov či poukážok, ktoré sa vyrovnávajú niekoľko dní.",
      },
      { type: "note", text: "Preto kód na 1 použitie môže najviac pol hodiny vyzerať ako využitý, keď niekto sedí na stránke Stripe a neplatí." },
    ],
  },
  {
    section: "Predaj",
    slug: "vouchers",
    title: "Poukazy",
    summary: "Jednorazové kódy, ktoré dávajú produkt zadarmo.",
    blocks: [
      { type: "p", text: "Poukaz je jednorazový kód, ktorý dáva jeden kus produktu zadarmo. Hodí sa v súťažiach, na eventoch a pri pomoci hráčom." },
      {
        type: "steps",
        items: [
          "Otvor „Poukazy“ v obchode. Obchod musí mať aspoň jeden produkt.",
          "Vyber „Produkt“ a „Koľko“, do 50 naraz, a klikni na „Generovať“.",
          "Skopíruj kód alebo všetky nové kódy naraz a rozdaj ich. Kódy vyzerajú takto: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Hráči ich uplatnia na stránke tvojho obchodu: „Uplatniť poukaz“, potom kód a nick z hry. Platba nie je potrebná. quickshop zapíše bezplatnú objednávku a plugin ju doručí ako každú inú, pričom príkazy produktu vykoná raz.",
      },
      {
        type: "list",
        items: [
          "Každý kód funguje raz. Zoznam ukazuje „Pripravený“ alebo „Uplatnený“ a kým; filtruj podľa „Všetky“, „Neuplatnený“ alebo „Uplatnený“.",
          "Poukazy fungujú aj pre skryté produkty, takže odmeny môžu zostať mimo obchodu.",
          "Zmazanie poukazu ho okamžite vypne. Zmazanie produktu zmaže jeho poukazy.",
          "Obchod musí byť otvorený (potrebuje tému), aby sa poukazy dali uplatniť.",
        ],
      },
    ],
  },
  {
    section: "Predaj",
    slug: "storefront",
    title: "Stránka tvojho obchodu",
    summary: "Čo hráči v obchode vidia a robia.",
    blocks: [
      {
        type: "p",
        text: `Tvoj obchod funguje na adrese /shop/<ID tvojho obchodu>${DOMAINS ? " a môže fungovať aj na tvojej vlastnej doméne (pozri [Vlastná doména](#custom-domain))" : ""}. Rozloženie závisí od témy. Sekcie sú heslo, adresa servera s počtom hráčov, MOTD, produkty (s navigáciou podľa režimov servera, ak ich používaš) a top kupujúci.`,
      },
      { type: "heading", text: "Nakupovanie" },
      {
        type: "steps",
        items: [
          "Hráč pridá produkty do košíka. Tlačidlo + sa zastaví na limite na objednávku daného produktu.",
          "V košíku zadá nick z hry a, ak ho má, zľavový kód, a potom klikne na „K pokladni“.",
          "Zaplatí na platobnej stránke Stripe, v jazyku a mene tvojho obchodu, [spôsobmi platby](#payment-methods), ktoré mu Stripe ponúkne.",
          "Po návrate do obchodu uvidí „Platba prebehla. Položky ti doručíme do hry hneď, ako sa platba potvrdí.“ Objednávka sa zapíše, keď Stripe potvrdí platbu, aj keď hráč zavrie kartu, a quickshop pošle kupujúcemu e-mail s potvrdením a odkazom na potvrdenie Stripe (a na faktúru, keď je zapnuté „FAKTÚRY PRE KUPUJÚCICH“).",
          "Plugin doručí nákup na tvojom serveri, zvyčajne za pár sekúnd. Pozri [Ako funguje doručovanie](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Nick musí mať od 3 do 16 písmen, číslic alebo podčiarkovníkov - tak ako mená Java Edition. Obchod to kontroluje pred platbou alebo uplatnením poukazu, v jazyku obchodu; mená Bedrock s medzerami alebo bodkou na začiatku sa odmietajú.",
          "Kým je suma košíka nižšia ako najmenšia platená objednávka pre tvoju menu, okno platby o tom informuje.",
          "Jedna objednávka môže obsahovať do 20 rôznych produktov a do 64 kusov každého.",
          "Košík sa ukladá v prehliadači hráča, takže po obnovení stránky zostane.",
          "Keď používaš režimy servera, jeden košík môže obsahovať produkty z režimov s rôznymi adresami serverov. Objednávka sa potom rozdelí na časti, jednu pre každý server, a plugin každého servera doručí len svoju časť, preto nastav serverInternalIp na každom backende.",
          "Platby, ktoré sa potvrdzujú niekoľko dní, napríklad inkasá, sa doručia, keď ich Stripe potvrdí.",
        ],
      },
      { type: "heading", text: "Top kupujúci" },
      {
        type: "p",
        text: "Sekcia „Top kupujúci“ ukazuje piatich hráčov, ktorí v obchode minuli najviac, s ich skinmi a sumami v mene obchodu. Vrátené objednávky a objednávky zaplatené v mene, ktorú obchod už nepoužíva, sa nepočítajú. To, či je sekcia viditeľná, závisí od témy.",
      },
      { type: "heading", text: "Drobné písmo" },
      {
        type: "p",
        text: "Pätička každého obchodu obsahuje vetu „quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.“ (po anglicky, v znení vyžadovanom Mojangom) a odkazy na podmienky, zásady ochrany osobných údajov a zásady cookies. Vedľa tlačidla platby sa hráč dozvie, že nakupuje od teba, majiteľa obchodu, a quickshop obsluhuje platbu.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Predaj",
    slug: "themes",
    title: "Témy",
    summary: "Zmeň vzhľad svojho obchodu.",
    blocks: [
      {
        type: "p",
        text: "Otvor „Témy“ v menu panela, aby si prezeral obchod s témami. Hľadaj podľa názvu, autora, popisu alebo tagu, filtruj podľa „Všetky“, „Zadarmo“, „Premium“, „Používané“ alebo tagu a triedi podľa „Odporúčané“, „Názov A až Z“ alebo „Najnovšia verzia“.",
      },
      {
        type: "p",
        text: "Otvor tému, aby si videl snímky obrazovky, živý náhľad a porovnanie vedľa seba („Porovnať vedľa seba“). V „NAINŠTALOVAŤ DO OBCHODU“ vyber obchod a, ak ju téma má, farebnú paletu, a potom potvrď. Obchod sa zmení hneď; produkty, objednávky a nastavenia zostávajú bez zmeny.",
      },
      {
        type: "list",
        items: [
          "Inštalácia prvej témy otvorí nový obchod pre hráčov.",
          "Iba majiteľ obchodu môže nainštalovať tému alebo zmeniť paletu. Členovia tímu môžu pozerať náhľad, ale nie inštalovať.",
          `Paleta je iná sada farieb pre rovnaké rozloženie. Téma má predvolenú paletu a do ${MAX_PALETTES} ďalších. Palety prepínaš kedykoľvek v „Nastavenia“ obchodu.`,
          "Téma označená „Vyradená“ ďalej funguje tam, kde je nainštalovaná, ale po prechode na inú sa k nej nedá vrátiť.",
        ],
      },
      { type: "heading", text: "Prémiové témy" },
      {
        type: "p",
        text: "Témy označené v obchode s témami ako „Premium“, dnes Forge, Nebula, Obsidian, Prism a Realm, sú v plánoch Pro a Network na účte majiteľa obchodu, zaplatených alebo pridelených.",
      },
      {
        type: "list",
        items: [
          "Účty Free ich môžu otvoriť, pozrieť živý náhľad a porovnať, ale nemôžu ich nainštalovať.",
          "Žiadny plán neumožňuje použiť prémiovú tému ako východiskový bod v „Navrhni si vlastnú“ a návrh začatý od takej témy sa nedá odoslať.",
          "Look funguje na prémiových témach rovnako ako na každej inej.",
          "Keď platený plán majiteľa skončí, jeho obchody si prémiovú tému zachovajú, ale ukazujú predvolený vzhľad, kým majiteľ znova nemá Pro alebo Network.",
          "To isté platí, keď sa skončí pridelený Pro alebo Network.",
        ],
      },
      { type: "note", text: "Obchod, ktorého tému autor odstránil, tiež funguje ďalej s predvoleným vzhľadom. Inú tému nainštaluješ kedykoľvek." },
    ],
  },
  {
    section: "Predaj",
    slug: "look",
    title: "Vzhľad (Look)",
    summary: "Prispôsob obchod sebe na ktorejkoľvek téme.",
    blocks: [
      {
        type: "p",
        text: "Otvor „Vzhľad“ v menu obchodu alebo „Upraviť vzhľad“ v „Nastavenia“ obchodu. Look mení tento jeden obchod nad témou, bez budovania vlastnej témy, a funguje s každou témou, aj prémiovou, v každom pláne. Meniť ho môže iba majiteľ obchodu; členovia tímu ho vidia iba na čítanie.",
      },
      {
        type: "list",
        items: [
          "„Farby“: palety témy a tvoje vlastné farby akcentu a zvýraznenia. Pri akcente je vidieť, aký je čitateľný na pozadí stránky.",
          "„Typografia“: písma textu a nadpisov.",
          "„Hlavička“: štýl hlavičky, prilepená hlavička a štýl uvítacej sekcie.",
          "„Produkty“: rozloženie, počet stĺpcov, štýl kariet, karta produktu a štítok s cenou.",
          "„Navigácia a tlačidlá“: navigácia podľa kategórií, štýl a tvar tlačidiel.",
          "„Sekcie“: poradie sekcií obchodu.",
          "„Pätička a animácie“: štýl pätičky a animácie vstupu.",
        ],
      },
      {
        type: "p",
        text: "Náhľad vedľa nastavení je tvoj skutočný obchod s tvojimi produktmi, na počítači alebo telefóne. Zmeny tam vidno hneď a hráči ich uvidia až po kliknutí na „Uložiť“ (Ctrl+S). „Predvolené témy“ pri nastavení vráti hodnotu z témy; „Obnoviť všetko“ vymaže všetky zmeny. Pri odchode s neuloženými zmenami sa zobrazí otázka.",
      },
      { type: "note", text: "Tvoj Look zostáva po zmene palety a po aktualizácii témy. Týka sa témy, ktorú obchod práve používa, takže po zmene témy sa na Look pozri ešte raz." },
    ],
  },
  {
    section: "Predaj",
    slug: "theme-editor",
    title: "Navrhni vlastnú tému",
    summary: "Postav tému a odošli ju do obchodu s témami.",
    blocks: [
      {
        type: "p",
        text: "Klikni na „Navrhni si vlastnú“ v obchode s témami. Návrhy vidíš iba ty a nikdy nemenia bežiaci obchod; môžeš ich mať do 20. Začni od „Prázdna“ alebo od bezplatnej témy. Prémiové témy nemôžu byť východiskovým bodom v žiadnom pláne a návrh začatý od takej témy sa nedá odoslať.",
      },
      {
        type: "p",
        text: "Editor zoskupuje všetky možnosti: „Podrobnosti“ (názov, slug, popis, verzia, tagy), „Farby“, „Palety“, „Typografia“, „Rozloženie“ (hlavička, uvítacia sekcia, rozloženie a stĺpce produktov, poradie sekcií), „Komponenty“ (tlačidlá, polia, karty, zaoblenia, pohyb), „Responzívnosť“ a „Vlastné CSS“. Náhľad vedľa používa ukážkové produkty v šírkach počítača, tabletu a telefónu. Zmeny sa ukladajú samy, Ctrl+S / Cmd+S uloží hneď a „Obnoviť základ“ vráti na tému, od ktorej návrh začal.",
      },
      { type: "heading", text: "Pravidlá vlastného CSS" },
      {
        type: "list",
        items: [
          "Každý selektor začína .qs-store a používa triedy samotného obchodu. Bez id, bez * a bez !important.",
          "Zakázané: url(), @import, @font-face, position fixed alebo sticky, content v úvodzovkách a všetko ostatné, čo načítava súbory.",
          "@media je jediné pravidlo @, s najviac 4 dotazmi v jednom pravidle. Pravidlá @ sa nedajú vnárať.",
          "Do 64 KB CSS. Chyby sú vypísané pod editorom spolu s tým, čo opraviť.",
        ],
      },
      { type: "heading", text: "Ako sa dostať do obchodu s témami" },
      {
        type: "p",
        text: "Návrh sa nedá nainštalovať priamo na obchod. Pripoj GitHub („Pripojiť GitHub“), potom „Odoslať na kontrolu“: quickshop otvorí pull request do verejného repozitára quickshop-themes pod tvojím menom na GitHube. Téma prejde cez „Odoslaný“, „V kontrole“, „Schválený“ a „Zverejnený“; zamietnutie príde s poznámkou a odomkne návrh na zmeny. Po zverejnení je to bezplatná téma v obchode, ktorú môže nainštalovať ktokoľvek, aj ty. „Obnoviť stav“ v „Moje odoslania“ skontroluje pull request; jeho zatvorenie na GitHube stiahne odoslanie.",
      },
      {
        type: "p",
        text: "Ak chceš tému stiahnuť, zmaž ju z návrhov alebo použi „Požiadať o odstránenie“ v „Moje odoslania“. Zverejnená téma okamžite zmizne z obchodu s témami a po potvrdení administrátorom sa zmaže; obchody, ktoré ju používajú, prejdú na predvolený vzhľad.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Podporované platformy",
    summary: "Na akých serveroch, proxy a verziách plugin funguje.",
    blocks: [
      {
        type: "p",
        text: "Jeden súbor JAR pluginu podporuje všetky podporované platformy. Je zostavený pre Javu 8, takže sa načíta na starých aj nových serveroch; iba časť pre Velocity vyžaduje Javu 17. Podporovaný je výlučne Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Platforma", "Verzie", "Kde ho nainštalovať"],
        rows: [
          ["Spigot a Paper a ich forky", "Minecraft 1.8.8 a novší", "Na každom serveri, ktorý doručuje objednávky."],
          ["Folia", "1.20.1 a novšia", "Na každom serveri, ktorý doručuje objednávky. Plugin Foliu sám rozpozná a používa jej schedulery."],
          ["Velocity", "Zostavený pre API Velocity 3.4, Java 17", "Voliteľne, na proxy, pre produkty, ktorých príkazy sú príkazmi proxy. Backendové servery stále potrebujú plugin."],
          ["BungeeCord a Waterfall", "Žiadny plugin na proxy", "Nie na proxy. Nainštaluj ho na každý backendový server."],
        ],
      },
      {
        type: "p",
        text: "Obchod prijíma výlučne nicky z Java Edition: od 3 do 16 písmen, číslic alebo podčiarkovníkov. Mená s medzerami alebo s bodkou na začiatku, aké často majú hráči Bedrock, sa odmietajú.",
      },
      { type: "heading", text: "Siete BungeeCord a Waterfall" },
      {
        type: "steps",
        items: [
          "Proxy nechaj bez zmeny. Neexistuje verzia pluginu pre BungeeCord ani Waterfall.",
          "Vlož ten istý súbor JAR do priečinka plugins každého backendového servera, ktorý má doručovať objednávky, s rovnakým shopId a kľúčom API na každom z nich.",
          "V obchode pridaj režim servera pre každý backend s jeho internou adresou a na každom backende nastav serverInternalIp na túto adresu.",
          "Priraď každému produktu režim, aby sa každá objednávka vykonala na svojom backende. Pozri [Režimy servera a siete](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Príkazy sa vždy vykonávajú v konzole backendového servera. Odmena na všetkých serveroch siete vyžaduje príkaz, ktorý funguje z backendu, napríklad príkaz LuckPerms, keď LuckPerms zdieľa dáta medzi tvojimi backendmi.",
      },
      { type: "heading", text: "Siete Velocity" },
      {
        type: "p",
        text: "Nainštaluj plugin na každý backend, ako vyššie. Ten istý súbor JAR môžeš vložiť aj na proxy Velocity pre produkty, ktorých príkazy sú príkazmi proxy, a dať proxy vlastný režim. Pozri [Inštalácia pluginu](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Inštalácia pluginu",
    summary: "Pripoj server k quickshop.",
    blocks: [
      {
        type: "p",
        text: "Plugin beží na tvojom serveri, pravidelne sa pýta quickshop na zaplatené objednávky a vykonáva ich príkazy. Jeden súbor JAR funguje na Spigot, Paper a ich forkoch od Minecraft 1.8.8, na Folii od 1.20.1 a na proxy Velocity (zostavený pre API Velocity 3.4, Java 17). Pri BungeeCord a Waterfall ho inštaluj na backendové servery, nie na proxy (pozri [Podporované platformy](#platforms)). Stiahneš ho tlačidlom „Stiahnuť“ na stránke obchodu alebo z vydaní pluginu na GitHube.",
      },
      {
        type: "steps",
        items: [
          "Vlož súbor JAR do priečinka plugins servera a spusti server raz, aby vytvoril plugins/quickshop/config.yml.",
          "Vytvor kľúč API: „Vytvoriť kľúč pre tento obchod“ na stránke „Nastavenia“ obchodu (funguje iba pre tento obchod) alebo „Nový kľúč“ na stránke „Účet“ (funguje pre každý obchod, ktorý máš alebo pomáhaš viesť). Skopíruj ho hneď - zobrazuje sa iba raz.",
          "Skopíruj ID obchodu tlačidlom „Kopírovať ID“ na tej istej stránke „Nastavenia“.",
          "Vlož oboje do config.yml ako shopId a apiKey.",
          "Napíš /quickshop reload alebo reštartuj server.",
          "Napíš /quickshop test. Odpoveď „Connected to the API successfully.“ znamená, že je hotovo.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<skopírovaný kľúč>'" },
      {
        type: "p",
        text: "/quickshop test vyžaduje oprávnenie quickshop.test, ktoré operátori majú predvolene, a funguje aj z konzoly. „Couldn't connect. Check your shopId and apiKey.“ znamená, že quickshop túto dvojicu odmietol: kľúč je chybný alebo zmazaný, ID obchodu má preklep alebo kľúč patrí inému obchodu. To isté hlásenie sa objaví, keď quickshop odpovie chybou, takže ak sú oba správne, skús to znova o chvíľu. Viac ako 20 testov za minútu pre jeden obchod dá „quickshop is rate limiting this shop right now.“ s informáciou, ako dlho počkať.",
      },
      {
        type: "p",
        text: "„Nastavenia“ a stránka „Účet“ ukazujú, kedy sa plugin naposledy pripojil k quickshop: „Plugin connected, last seen ...“, „Last contact ...“ (pred viac ako dňom, takže server je asi vypnutý) alebo „Zatiaľ sa nepripojil žiadny plugin“. Kľúč s nápisom „Nikdy nepoužitý“ sa k quickshop nikdy nedostal.",
      },
      {
        type: "note",
        text: "Drž kľúč API v tajnosti. quickshop uchováva iba jeho odtlačok, preto celý kľúč vidno iba raz. Ak ho stratíš, zmaž ho na stránke „Účet“ a vytvor nový.",
      },
      { type: "heading", text: "Na proxy Velocity" },
      {
        type: "p",
        text: "Ten istý súbor JAR funguje aj na proxy, pre produkty, ktorých príkazy sú príkazmi proxy, napríklad lpv user {player} parent add vip pre LuckPerms na Velocity. Backendové servery stále doručujú svoje objednávky so súborom JAR vo vlastnom priečinku plugins.",
      },
      {
        type: "steps",
        items: [
          "Vlož súbor JAR do priečinka plugins proxy a spusti proxy raz, aby vytvorilo plugins/quickshop/config.yml.",
          "Doplň shopId a apiKey rovnako. Proxy môže používať ten istý kľúč ako backendy.",
          "Napíš /quickshopv reload, potom /quickshopv test.",
        ],
      },
      { type: "p", text: "Proxy vykonáva každý príkaz vo vlastnej konzole. Keď objednávky doručujú aj backendy, daj proxy vlastný režim servera, pozri [Režimy servera a siete](#server-modes)." },
      {
        type: "note",
        text: "Na Folii netreba nič dodatočne nastavovať: plugin Foliu sám rozpozná a používa jej schedulery regiónov. Folia vykonáva každý príkaz konzoly v globálnom regióne, takže príkaz produktu, ktorý niečo mení u hráča, musí Foliu podporovať sám.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Konfigurácia pluginu",
    summary: "Každá možnosť config.yml a každý príkaz.",
    blocks: [
      {
        type: "p",
        text: "Konfigurácia je v plugins/quickshop/config.yml. Chýbajúce alebo nesprávne zadané kľúče sa pri štarte a po /quickshop reload vrátia na predvolené hodnoty, čo hneď použije aj nový odstup kontroly. Na Velocity plugin config.yml nikdy neprepisuje, takže tvoje komentáre zostávajú: chýbajúci alebo chybný kľúč sa zapíše do logu pri štarte a po /quickshopv reload a plugin použije predvolenú hodnotu.",
      },
      {
        type: "table",
        columns: ["Kľúč", "Čo robí", "Predvolene"],
        rows: [
          ["shopId", "Obchod, pre ktorý tento server doručuje objednávky. Skopíruj ho zo „Nastavenia“ obchodu.", "prázdne"],
          ["apiKey", "Kľúč API tohto obchodu. Kým je niektoré z nich prázdne, plugin sa na nič nepýta.", "prázdne"],
          [
            "serverInternalIp",
            "Iba v sieťach: interná adresa režimu tohto servera, presne taká ako v režime, napr. 10.0.0.5:25565, alebo proxy na proxy Velocity, ktoré doručuje objednávky. Na jednom serveri nechaj prázdne.",
            "prázdne",
          ],
          ["checkIntervalSeconds", "Ako často sa pýtať na nové objednávky, v sekundách.", "5, minimum 3"],
          [
            "deliverToOfflinePlayers",
            "true doručuje aj vtedy, keď je kupujúci offline; false drží objednávku, kým kupujúci nebude online: na Spigot, Paper a Folii na tomto serveri, na Velocity na ktoromkoľvek serveri siete. Pozri [Ako funguje doručovanie](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true oznámi nákup všetkým, na Velocity každému hráčovi v sieti; false informuje iba kupujúceho a keď je offline, nikoho.", "true"],
          ["boughtMessage", "Riadky odosielané pri nákupe. %player% je kupujúci a %item% je produkt. Prázdny zoznam nič neodošle.", "správa v 4 riadkoch"],
          ["debug", "Viac podrobností v logu servera.", "false"],
          ["update-check.enabled", "Hľadá novšie vydanie pluginu na GitHube. Výsledky idú iba do konzoly.", "true"],
          ["update-check.interval-hours", "Hodiny medzi kontrolami; 0 kontroluje iba pri štarte.", "24, v rozsahu od 1 do 720"],
          ["update-check.download", "Dodatočne stiahne a skontroluje novší súbor JAR do plugins/quickshop/updates/. Vymieňaš ho ručne.", "false"],
        ],
      },
      { type: "heading", text: "Príkazy" },
      {
        type: "table",
        columns: ["Príkaz", "Čo robí", "Oprávnenie"],
        rows: [
          ["/quickshop help", "Vypíše príkazy. /qs je kratší alias /quickshop.", "žiadne"],
          ["/quickshop test", "Skontroluje, či shopId a apiKey tvoria správnu dvojicu.", "quickshop.test (operátori)"],
          ["/quickshop reload", "Znova načíta config.yml.", "quickshop.reload (operátori)"],
          ["/quickshopv help, test, reload", "Tie isté príkazy na proxy Velocity, aby nikdy nezakrývali /quickshop na backendoch. /qsv je kratší alias.", "tie isté oprávnenia"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin dáva obe oprávnenia. Velocity nemá operátorov, preto ich tam udeľ pluginom na oprávnenia, napríklad LuckPerms; konzola proxy môže tieto príkazy vždy vykonať. Plugin sa vždy pripája na https://quickshop.kotelek.dev; nie je tam adresa na nastavenie. Starý kľúč apiBaseUrl sa ignoruje a Spigot, Paper a Folia ho navyše odstránia z konfigurácie.",
      },
      { type: "heading", text: "Aktualizácie" },
      {
        type: "p",
        text: "Keď je update-check.enabled zapnuté, plugin sa pýta GitHubu na najnovšie vydanie pluginu quickshop, bez testovacích vydaní, a iba napíše do konzoly, keď je novšie. Nič sa samo nemení.",
      },
      {
        type: "p",
        text: "S update-check.download: true plugin dodatočne stiahne nový súbor JAR do plugins/quickshop/updates/ a skontroluje ho: SHA-256 s kontrolným súčtom, ktorý GitHub zverejňuje pre vydanie (preskočí sa, keď ho vydanie nemá), veľkosť a to, či je to skutočný súbor pluginu. Nikdy nenahradí bežiaci súbor JAR. Ak chceš aktualizovať, zastav server, vymeň súbor JAR v priečinku plugins a spusti server znova.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Ako funguje doručovanie",
    summary: "Čo sa deje po nákupe.",
    blocks: [
      {
        type: "p",
        text: "Keď Stripe potvrdí platbu, quickshop zapíše objednávku spolu s jej príkazmi. Každých pár sekúnd (checkIntervalSeconds) sa plugin pýta na nedoručené objednávky, prevezme každú z nich (quickshop ju okamžite označí ako doručenú, takže ju žiadny iný server nevezme) a potom vykoná jej príkazy v konzole. Zaplatená objednávka sa zvyčajne dostane do hry za pár sekúnd.",
      },
      {
        type: "list",
        items: [
          "Server vypnutý v momente nákupu: objednávka čaká v quickshop a doručí sa, keď sa plugin nabudúce opýta.",
          "Kupujúci offline: predvolene sa objednávka aj tak doručí. Pozri nižšie „Keď je kupujúci offline“.",
          "Každý príkaz každého produktu sa vykoná raz na kúpený kus, postupne, najviac 50 príkazov na tick servera. Príkaz, ktorý zlyhá, ide do logu a zvyšok sa aj tak vykoná.",
          "Po nákupe plugin pošle boughtMessage všetkým alebo iba kupujúcemu.",
          "Na proxy Velocity sa objednávky vykonávajú jedna po druhej v konzole proxy a príkaz, ktorý trvá dlhšie ako 30 sekúnd, sa zapíše do logu skôr, než sa spustí ďalší.",
          "Objednávka, ktorej nick nie je platným menom Minecraft, sa nikdy nevykoná a zostane nedoručená; do logu sa zapíše raz.",
          "Vrátené objednávky sa nikdy nedoručujú. Objednávka s otvoreným sporom je pozastavená, kým Stripe spor neuzavrie.",
        ],
      },
      { type: "heading", text: "Keď je kupujúci offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, predvolené nastavenie, vykonáva príkazy aj vtedy, keď kupujúci nie je online. Príkaz, ktorý vyžaduje hráča v hre, napríklad give, nezafunguje, keď je offline, preto používaj príkazy fungujúce pre hráčov offline, napríklad príkazy LuckPerms.",
          "Pri false plugin to skontroluje pred prevzatím: objednávka kupujúceho offline zostane v quickshop ako „Čaká“, kontroluje sa pri ďalších dotazoch a doručí sa, keď na ňu plugin narazí, kým je kupujúci online.",
          "Na Spigot, Paper a Folii online znamená na tomto serveri, takže v sieti musí byť kupujúci na backende, ktorý objednávku doručuje. Na proxy Velocity to znamená na ktoromkoľvek serveri siete.",
          "Toto nastavenie je osobitné pre každý server, v jeho config.yml, a týka sa každej objednávky, ktorú tento server doručuje. Nedá sa nastaviť pre jednotlivý produkt.",
          "Ak kupujúci odíde medzi prevzatím a vykonaním príkazov, objednávka čaká v denníku doručení pluginu, hoci panel už ukazuje „Doručená“, a vykoná sa, keď sa vráti. Keď 256 takýchto objednávok zaplní denník, najstaršie sa aj tak doručia, s upozornením v konzole.",
        ],
      },
      { type: "heading", text: "Preberá sa raz" },
      {
        type: "p",
        text: "Každé prevzatie má token, ktorý plugin zapíše do plugins/quickshop/delivery-journal.json skôr, než sa opýta. Ak sa odpoveď na prevzatie cestou stratí, plugin objednávku prevezme znova s tým istým tokenom. Ak server padne uprostred objednávky, plugin pokračuje od posledného zapísaného príkazu, a príkaz vykonávaný v momente pádu už znova nespustí: nájdeš ho v logu servera, takže ho môžeš overiť a spustiť ručne. Objednávka, ktorej denník po prevzatí zmizne, sa označí ako doručená, ale nevykoná sa, preto drž plugins/quickshop na disku, ktorý prežije reštart. Iný server alebo prevzatie bez tokenu dostane odpoveď, že objednávka už bola doručená. Neupravuj denník, kým server beží.",
      },
      {
        type: "note",
        text: "Plugin číta objednávky po stránkach s najviac 50 kusmi a najviac 512 KiB. Objednávka príliš veľká na jednu stránku sa vypíše bez príkazov a nikdy sa neprevezme: vykonaj jej príkazy sám a potom použi „Označiť ako doručenú“ v objednávke. Objednávky za ňou sa doručujú normálne.",
      },
      { type: "p", text: "Stránka objednávky v paneli ukazuje „Doručená“ s časom alebo „Nedoručená“, server, na ktorý je objednávka smerovaná, a presné príkazy, ktoré obsahuje." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Režimy servera a siete",
    summary: "Smerovanie objednávok v sieti BungeeCord, Waterfall alebo Velocity.",
    blocks: [
      {
        type: "p",
        text: "Máš sieť s niekoľkými backendovými servermi - SkyBlock, BedWars a podobne - za BungeeCord, Waterfall alebo Velocity? Otvor „Režimy servera“ v obchode a pridaj režim pre každý z nich: logo, „Názov režimu“ a „Interná adresa“ tohto backendového servera.",
      },
      {
        type: "steps",
        items: [
          "Pridaj jeden režim na backendový server, každý s jeho internou adresou, napríklad 10.0.0.5:25565.",
          "Nainštaluj plugin na každý backendový server, s rovnakým shopId.",
          "V konfigurácii každého servera nastav serverInternalIp na adresu tohto servera. Musí presne zodpovedať režimu - ten istý text, rovnaká veľkosť písmen, ten istý port.",
          "Priraď každému produktu „Režim servera“.",
        ],
      },
      {
        type: "p",
        text: "Každá objednávka je smerovaná na adresu režimu jej produktov a backend vykonáva iba objednávky smerované na neho. V obchode hráči vyberú režim a vidia jeho produkty; režimy bez produktov sa nezobrazujú. Jeden košík môže obsahovať produkty z viacerých režimov; objednávka sa potom rozdelí na časti, jednu pre každý server.",
      },
      {
        type: "p",
        text: "Ak sa režim zmení počas platby, zaplatená objednávka môže obsahovať produkty pre niekoľko serverov. quickshop ju potom rozdelí: každý server dostane iba príkazy svojich produktov, ako osobitné doručenie, a objednávka má stav „Doručená“, keď sa doručila každá časť. Stránka objednávky vypíše časti v „DORUČENIA“. Funguje to s každou verziou pluginu.",
      },
      { type: "heading", text: "Doručovanie na proxy Velocity" },
      {
        type: "p",
        text: "Na Velocity môže plugin bežať aj na samotnom proxy, pre produkty, ktorých príkazy sú príkazmi proxy, napríklad lpv user {player} parent add vip. Pridaj režim pre proxy s internou adresou, napríklad proxy, nastav serverInternalIp: 'proxy' v config.yml proxy a priraď režim každému produktu. Bez toho môže proxy prevziať objednávku určenú pre backend a príkaz ako give v konzole proxy nie je.",
      },
      {
        type: "p",
        text: "Proxy vykonáva iba objednávky svojho režimu a objednávky bez režimu a kupujúceho považuje za online, keď je na ktoromkoľvek serveri siete. Backendy si ponechávajú svoje režimy ako vyššie.",
      },
      { type: "heading", text: "Pravidlá, ktoré stoja za to poznať" },
      {
        type: "list",
        items: [
          "Produkt bez režimu („Bez konkrétneho režimu, zobrazí sa vo Všetkých“) nemá adresu. Jeho objednávky idú na backend, ktorý ich prevezme ako prvý. V sieti priraď režim každému produktu, ak ho nemôže doručiť ktorýkoľvek server.",
          "Backend s prázdnym serverInternalIp vykoná každú objednávku, aj tie smerované na iné servery. V sieti ho nastav na každom backende.",
          "Režim bez internej adresy funguje ako žiadny režim: jeho objednávky doručuje ktorýkoľvek server. Použi to, aby si zoskupil produkty v obchode bez smerovania objednávok.",
          "Zmena adresy režimu presunie jeho čakajúce objednávky na novú adresu a panel uvedie, koľko ich bolo. Objednávky, ktoré plugin už prevzal, zostávajú tam, kde sa vykonali. Nastav aj serverInternalIp na serveri na novú adresu. Ak iný režim stále používa starú adresu, presunú sa iba objednávky zložené výlučne z produktov tohto režimu.",
          "Zmazanie režimu presunie jeho produkty do „Všetky“, bez režimu.",
          "Do 30 režimov na obchod, názvy do 40 znakov, adresy do 100.",
        ],
      },
      { type: "note", text: "Jeden server nič z toho nepotrebuje - nechaj „Režimy servera“ prázdne a serverInternalIp prázdne a každá objednávka sa doručí na tomto jednom serveri." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Počítadlo hráčov naživo",
    summary: "Ukáž, koľko hráčov je online.",
    blocks: [
      {
        type: "p",
        text: "V „Nastavenia“ obchodu nastav „Adresa siete“ - verejnú adresu, na ktorú hráči vstupujú (v sieti tvoje proxy, napríklad play.tvojserver.sk). Stránka obchodu potom ukáže, koľko hráčov je online, a tlačidlo „Kopírovať IP“. Nechaj prázdne, aby si skryl jedno aj druhé.",
      },
      {
        type: "p",
        text: "Číslo pochádza z verejnej služby stavu serverov Minecraft, zapamätá sa približne na minútu a obnovuje sa samo, keď je stránka otvorená. Keď je server nedostupný, číslo sa skryje a vidno iba adresu.",
      },
      { type: "note", text: "Je to verejná adresa, nie interná adresa režimu servera." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Kľúče API",
    summary: "Čo môže kľúč a aké API stojí za pluginom.",
    blocks: [
      {
        type: "table",
        columns: ["Kľúč", "Kde", "Funguje pre"],
        rows: [
          ["Kľúč obchodu", "„Nastavenia“ obchodu, „Vytvoriť kľúč pre tento obchod“", "Iba tento obchod."],
          ["Kľúč účtu", "„Účet“, „Kľúče API“, „Nový kľúč“", "Každý obchod, ktorý máš alebo pomáhaš viesť, teraz aj v budúcnosti."],
        ],
      },
      {
        type: "list",
        items: [
          "Môžeš mať do 10 kľúčov a vytvárať do 10 za hodinu. Kľúč má 64 znakov; quickshop uchováva iba jeho odtlačok a prvých 8 znakov, preto ho celý vidno iba raz.",
          "Stránka „Účet“ vypisuje každý kľúč s rozsahom („Všetky tvoje obchody“ alebo „Iba“ a názov obchodu) a dátumom posledného použitia. Kľúč zmazaný tam okamžite prestane fungovať.",
          "Kľúč môže iba vypisovať nedoručené objednávky, preberať ich, hlásiť neúspešný príkaz a testovať pripojenie. Nezmení produkty, neurobí vrátenie a neuvidí výplaty.",
          "Prístup sa kontroluje pri každom dotaze: kľúč prestane fungovať pre obchod, ktorý opustíš. Kľúče sa zmažú spolu s účtom a kľúče obchodu spolu s obchodom.",
        ],
      },
      { type: "heading", text: "Pre vlastné nástroje" },
      { type: "p", text: "Plugin používa štyri endpointy a môžeš ich volať aj ty. Posielaj kľúč v hlavičke x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Čo robí"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Skontroluje kľúč a ID obchodu. Odpovie názvom obchodu."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Nedoručené, nevrátené objednávky bez sporu, od najstarších: id, product, nickname, server a actions (príkazy). Voliteľne limit (od 1 do 50), ip (iba objednávky pre túto adresu alebo bez adresy a časť tohto servera v objednávkach na viac serverov) a cursor (next_cursor z predošlej stránky).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Prevezme objednávku: JSON { shop_id, order_id, claim_token }. Odpovie claimed: true, 409 already_delivered, refunded, disputed alebo oversized, 404 Order not found alebo 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Objednávka, ktorej produkty idú na viac serverov, sa vypíše ako jeden záznam na server, s ID <order id>~<part>; každý preberáš ako obyčajnú objednávku. Prevzatie samotného ID objednávky sa odmietne kódom 409.",
      },
      {
        type: "p",
        text: "Chyby: 400 pre chýbajúce alebo chybné shop_id, order_id alebo claim_token, 401 Missing API key alebo Invalid API key, 404 No shop with that id for this key a 429 s hlavičkou Retry-After (v sekundách), keď sa obchod pýta príliš často: 20 testov, 180 zoznamov objednávok a 300 prevzatí za minútu, spoločne pre všetky servery obchodu. Posledné použitie a posledný kontakt sa menia iba pri dotazoch, ktoré prejdú kontrolou kľúča a limitu.",
      },
      { type: "heading", text: "Hlásenia novších pluginov" },
      { type: "p", text: "Novšie verzie pluginu môžu quickshopu povedať o niečo viac. Všetko je to voliteľné: verzie pluginu staršie ako 1.10.0 nič z toho neposielajú a fungujú bez zmeny. Dotaz na objednávky môže pridať tieto parametre, ktoré quickshop ukladá najviac raz za minútu pre každý server a ukazuje na stránke „Servery“ obchodu. Hodnota, ktorú nedokáže prečítať, sa zahodí a dotaz odpovie ako zvyčajne." },
      {
        type: "table",
        columns: ["Parameter", "Hodnota"],
        rows: [
          ["players", "Hráči online, celé číslo do 100 000."],
          ["max_players", "Počet slotov pre hráčov, celé číslo do 100 000. Keď je players vyššie, players sa zahodí."],
          ["platform", "Serverový softvér, napríklad Paper 1.21.4: do 40 písmen, číslic, medzier a znakov . _ ( ) + / -"],
          ["version", "Verzia pluginu: do 32 písmen, číslic a znakov . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail hlási, že vykonanie objednávky zlyhalo: JSON { shop_id, order_id, claim_token, error }, kde order_id môže byť záznam <order id>~<part>. S tokenom prevzatia objednávky alebo jej časti sa objednávka vráti medzi nedoručené aj s chybou a znova sa nespustí, kým predajca doručenie nezopakuje alebo objednávku neoznačí ako doručenú. Bez tokenu zostane neprevzatá objednávka čakať, takže ju plugin skúsi znova pri niektorom ďalšom dotaze. Predajca vidí chybu na stránke objednávky ako „POSLEDNÁ CHYBA“ a v jej histórii. Rovnaká chyba nahlásená znova sa zaznamená iba raz. Odpovie recorded: true alebo false, 409 already_delivered, refunded alebo disputed, alebo 404 Order not found, a povolí 120 hlásení za minútu na obchod." },
    ],
  },

  {
    section: "Objednávky a peniaze",
    slug: "orders",
    title: "Objednávky",
    summary: "Sleduj každý predaj od platby po doručenie.",
    blocks: [
      {
        type: "p",
        text: "Otvor „Objednávky“ v obchode, aby si videl jeho objednávky od najnovších, alebo „Posledné objednávky“ na hlavnej stránke panela pre všetky tvoje obchody. Načíta sa 100 naraz; „Načítať staršie objednávky“ na konci zoznamu stiahne ďalších 100. Hľadaj podľa produktu, hráča alebo ID objednávky a filtruj podľa stavu, v rámci načítaných objednávok. Dlaždice počítajú objednávky zo zoznamu a „Zachované tržby v tomto zozname“ sčíta tie nevrátené, osobitne pre každú menu.",
      },
      {
        type: "table",
        columns: ["Stav", "Význam"],
        rows: [
          ["„Čaká“", "Zaplatené, čaká na doručenie pluginom."],
          ["„Doručená“", "Plugin objednávku prevzal a vykonáva jej príkazy v hre."],
          ["„Zlyhala“", "Príkaz na serveri zlyhal. Odstráň príčinu a potom použi „Zopakovať doručenie“ alebo objednávku označ ako doručenú."],
          ["„Pozastavená“", "Pozastavené, pretože platba je v spore. Plugin ju nedoručí, kým Stripe spor neuzavrie."],
          ["„Refundovaná“", "Peniaze sa vrátili kupujúcemu. Nezapočítava sa do súm a nikdy sa nedoručí."],
        ],
      },
      {
        type: "p",
        text: "Stránka objednávky ukazuje nick z hry, e-mail kupujúceho zo Stripe, sumu, čas objednávky a doručenia, server, na ktorý je objednávka smerovaná, ID objednávky a príkazy doručenia. Bezplatné objednávky z kódu 100 % alebo poukazu majú sumu 0 a nemajú e-mail.",
      },
      { type: "heading", text: "Označ ako doručené" },
      {
        type: "p",
        text: "Majiteľ obchodu môže ručne vybaviť čakajúcu objednávku: keď položky vydal sám alebo ich plugin nemôže doručiť (príliš veľká pre plugin alebo objednávka na viac serverov spred delenia objednávok). „Označiť ako doručenú“ si vypýta potvrdenie a potom zapíše objednávku ako „Doručená ručne“, s dátumom a osobou. Plugin ju potom nikdy nevykoná, ani keď ju už mal vo fronte, a objednávka prestane blokovať zmazanie obchodu. Nedá sa to vrátiť späť a vrátené objednávky a objednávky s otvoreným sporom sa takto označiť nedajú.",
      },
      { type: "note", text: "Objednávke, ktorá uviazla ako „Čaká“, je venovaná sekcia v [Riešenie problémov](#troubleshooting)." },
    ],
  },
  {
    section: "Objednávky a peniaze",
    slug: "refunds-disputes",
    title: "Vrátenia a spory",
    summary: "Vracaj peniaze a vybavuj spätné zúčtovania.",
    blocks: [
      {
        type: "p",
        text: "Na stránke objednávky „Refundovať objednávku“ vráti kupujúcemu celú sumu z tvojho účtu Stripe a quickshop ti vráti svoju províziu z tejto sumy. Nedá sa to vrátiť späť. Nedoručená objednávka sa už nikdy nedoručí; položky vydané v hre sa automaticky neodoberajú, takže ich v prípade potreby odstráň sám.",
      },
      {
        type: "list",
        items: [
          "Úplné vrátenie urobené v paneli Stripe tiež označí tu objednávku ako vrátenú, ale nevráti províziu platformy; vráť peniaze z quickshop, aby si províziu získal späť. Čiastočné vrátenie urobené v Stripe nechá objednávku bez zmeny.",
          "Po úplnom vrátení kupujúci dostane e-mail, že sa mu peniaze vracajú. Keď má platba faktúru, každé vrátenie dostane opravnú faktúru, aj čiastočné a urobené v paneli Stripe, a e-mail na ňu odkazuje.",
          "Bezplatné objednávky nemajú platbu, takže nie je čo vracať.",
          "Ak Stripe odmietne, nič sa nevráti a hlásenie uvedie dôvod, napríklad spor o platbu alebo príliš nízky zostatok Stripe.",
          "Členovia tímu môžu vracať objednávky obchodov, ktoré pomáhajú viesť.",
        ],
      },
      { type: "heading", text: "Spory" },
      {
        type: "p",
        text: "Keď kupujúci spochybní platbu vo svojej banke, objednávka má stav „V spore“ a, ak ešte nebola doručená, je pozastavená, aby sa nič nevydalo, kým sú peniaze v spore. Odpovedz v paneli Stripe pred termínom Stripe. Výhra alebo uzavretie ako dotaz uvoľní pozastavenú objednávku a doručí ju; prehra spôsobí, že sa objednávka počíta ako vrátená. Doručená objednávka v oboch prípadoch zostane doručená.",
      },
      { type: "note", text: "Ty si predajcom všetkého, čo tvoj obchod predáva, takže vrátenia a spätné zúčtovania vybavuješ sám, na vlastnom účte Stripe." },
    ],
  },
  {
    section: "Objednávky a peniaze",
    slug: "fees-and-payouts",
    title: "Provízie a výplaty",
    summary: "Koľko platíš a ako dostávaš peniaze.",
    blocks: [
      {
        type: "p",
        text: `Otvorenie obchodu je zadarmo. quickshop si od každého predaja účtuje províziu platformy závislú od plánu majiteľa obchodu: ${FEE} vo Free, ${PRO_FEE} v Pro a ${PLANS.NETWORK.feePercent === 0 ? "žiadnu" : NETWORK_FEE} v Network. Stripe pripočíta svoj poplatok za spracovanie, strhávaný z tvojho zostatku Stripe. Stránka „Peňaženka“ ukazuje províziu, ktorá sa na teba vzťahuje, aj individuálnu sadzbu, ak bola s tebou dohodnutá.`,
      },
      {
        type: "p",
        text: "Stripe strháva províziu platformy v momente predaja, takže neskôr nie je čo platiť. Vrátenie objednávky z quickshop ti províziu vráti. Bezplatné objednávky nemajú poplatky. Každý mesiac dostaneš jeden dokument s províziami zaplatenými v predošlom mesiaci; pozri [Faktúry a potvrdenia](#invoices).",
      },
      {
        type: "p",
        text: "Stripe automaticky vypláca zostatok na tvoj bankový účet podľa svojho bežného harmonogramu. Nie sú žiadne žiadosti o výplatu ani čakanie na quickshop. „Peňaženka“ ukazuje tvoj zárobok v každej mene po vráteniach a tvojich posledných 30 dní.",
      },
      { type: "note", text: "Ty si predajcom všetkého, čo tvoj obchod predáva, takže dane, vrátenia a spätné zúčtovania vybavuješ na svojej strane a vo svojom paneli Stripe." },
    ],
  },
  {
    section: "Objednávky a peniaze",
    slug: "invoices",
    title: "Faktúry a potvrdenia",
    summary: "Aké dokumenty dostávaš ty a tvoji kupujúci.",
    blocks: [
      {
        type: "p",
        text: "Dokumenty dostávajú tri druhy platieb: to, čo hráči platia tvojim obchodom, kde predajcom si ty, a to, čo platíš za plán a provízie strhávané z tvojho predaja, kde predajcom je quickshop.",
      },
      { type: "heading", text: "Potvrdenia pre kupujúcich" },
      {
        type: "list",
        items: [
          "Každá zaplatená objednávka dostane od quickshop e-mail s potvrdením na adresu, ktorú kupujúci uviedol v Stripe: položky, suma, ID objednávky a odkaz na potvrdenie Stripe, ktoré ukazuje názov tvojej firmy a verejné údaje z tvojho účtu Stripe.",
          "Stripe môže posielať aj vlastné potvrdenie. V paneli Stripe zapni „Successful payments“ a „Refunds“ v „Settings“, „Customer emails“ a nastav branding a verejné údaje firmy; to práve kupujúci vidia.",
          "Bezplatné objednávky nemajú platbu, takže nemajú potvrdenie.",
        ],
      },
      { type: "heading", text: "Faktúry pre kupujúcich" },
      { type: "p", text: "Predvolene vypnuté. Zapni „FAKTÚRY PRE KUPUJÚCICH“ na stránke „Peňaženka“ a Stripe vystaví z tvojho účtu Stripe zaplatenú faktúru ku každej platbe." },
      {
        type: "list",
        items: [
          "Platba si potom vypýta fakturačnú adresu a umožní nakúpiť ako firma, s názvom firmy a číslom DPH, ktoré skončia na faktúre.",
          "Faktúra využíva tvoje nastavenia faktúr v Stripe: číslovanie a prefix, pätičku, branding a tvoje daňové číslo. Nastav ich v paneli Stripe v „Settings“, „Billing“, „Invoices“, skôr než to zapneš.",
          "E-mail s potvrdením odkazuje na PDF faktúry. Stripe posiela faktúru aj sám, keď je zapnuté „Successful payments“.",
          "Stripe si účtuje poplatok za každú takto vystavenú faktúru, z tvojho zostatku Stripe.",
          "Toto nastavenie patrí tvojmu účtu Stripe, takže sa týka aj predaja v quickpay, a funguje pre platby začaté minútu po zmene.",
          "Keď je vypnuté, kupujúci, ktorý potrebuje faktúru, požiada o ňu teba a ty ju vystavíš vo svojom účtovnom programe alebo v paneli Stripe. Objednávka ukazuje jeho e-mail.",
        ],
      },
      { type: "heading", text: "Vrátenia a opravné faktúry" },
      {
        type: "p",
        text: "Úplné vrátenie pošle kupujúcemu e-mail, že sa mu peniaze vracajú, s potvrdením Stripe. Keď má platba faktúru, quickshop vystaví na tvojom účte Stripe opravnú faktúru ku každému vráteniu, aj vráteniam urobeným v paneli Stripe, a e-mail o vrátení na ňu odkazuje. Čiastočné vrátenia dostanú opravnú faktúru na vrátenú sumu, bez e-mailu. Opravná faktúra, ktorú sa nepodarilo vystaviť, ide do logu a dá sa vystaviť z faktúry v paneli Stripe.",
      },
      { type: "heading", text: "Faktúry za tvoj plán" },
      {
        type: "list",
        items: [
          "Každá platba za Pro alebo Network dostane faktúru v mene zvolenej pri platbe: PLN, EUR alebo USD. „Účet“, „Faktúry“ ich vypisuje s PDF a odkazom na stránku faktúry Stripe a k tomu opravnú faktúru pre každú vrátenú sumu, aj čiastočnú.",
          "Prechod medzi Pro a Network Stripe vyúčtuje pomerne a faktúra to ukazuje.",
          "Platba si vypýta meno a priezvisko a fakturačnú adresu. Názov firmy a daňové číslo sú nepovinné: ako súkromná osoba ich nechaš prázdne a dokumenty ukazujú iba tvoje meno, priezvisko a adresu. „Fakturačné údaje“ otvorí stránku fakturácie Stripe, kde ich zmeníš pre ďalšie dokumenty.",
        ],
      },
      { type: "heading", text: "Dokumenty s províziami platformy" },
      {
        type: "list",
        items: [
          "Druhého dňa každého mesiaca každý predajca, ktorý v predošlom mesiaci zaplatil provízie, dostane dokument, ktorý ich vypisuje osobitne pre každú aplikáciu, quickshop a quickpay, a každú menu.",
          "Provízie už boli strhnuté z každého predaja, takže dokument sa vystavuje ako zaplatený. Nie je čo platiť.",
          "Dokument Stripe zahŕňa jednu menu, takže pri predaji vo viacerých menách dostaneš jeden dokument na každú.",
          "Vidno ich v „Faktúry“ na stránke „Účet“, pod faktúrami za plán, s PDF.",
        ],
      },
      {
        type: "p",
        text: "Faktúry za plán, dokumenty s províziami a opravné faktúry k nim obsahujú názov a adresu vystaviteľa a informáciu, že vystaviteľ je oslobodený od DPH na základe čl. 113 ods. 1 poľského zákona o DPH, takže DPH neuvádzajú a neúčtuje sa.",
      },
      {
        type: "note",
        text: "Ty si predajcom vo svojich obchodoch, takže DPH a iné dane z tvojho predaja sú na tvojej strane a quickshop k tvojim platbám daň nepripočítava. Provízia platformy je viditeľná pri každej platbe v paneli Stripe ako poplatok aplikácie (application fee).",
      },
    ],
  },
  {
    section: "Objednávky a peniaze",
    slug: "analytics",
    title: "Predaj a štatistiky",
    summary: "Ako čítať grafy predaja.",
    blocks: [
      {
        type: "p",
        text: "Stránka obchodu ukazuje graf predaja za posledných 7, 30, 90 alebo 365 dní, s tržbami, počtom objednávok (vrátane bezplatných) a zmenou oboch v porovnaní s rovnakým počtom dní predtým. Vrátené objednávky sa všade vynechávajú.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Grafy predaja", `${ANALYTICS_DAYS.BASIC} dní`, `${ANALYTICS_DAYS.PRO} dní`, `${ANALYTICS_DAYS.NETWORK} dní`],
          ["Rozsahy", "7d a 30d", "7d, 30d a 90d", "7d, 30d, 90d a 365d"],
          ["Porovnanie s predošlým obdobím", "7d", "7d a 30d", "7d, 30d a 90d"],
        ],
      },
      {
        type: "p",
        text: "Dlaždice pod grafom - posledných 24 hodín, 7 dní, 30 dní a celkový zárobok - nezávisia od plánu. Hlavná stránka panela sčíta obchody, ktorých si majiteľom, bez tých, ktoré ti boli sprístupnené: počet obchodov, predané produkty (objednávky, ktoré neboli vrátené), zárobok a tvojich posledných 30 dní. História obmedzuje iba grafy; žiadny plán nemaže objednávky.",
      },
    ],
  },
  {
    section: "Objednávky a peniaze",
    slug: "payment-methods",
    title: "Spôsoby platby",
    summary: "Aké spôsoby platby vidia kupujúci a ako pridať ďalšie.",
    blocks: [
      {
        type: "p",
        text: "Platba beží na tvojom vlastnom účte Stripe a Stripe vyberá spôsoby, ktoré ukáže každému kupujúcemu: tie zapnuté na tvojom účte, ktoré sedia ku krajine kupujúceho, mene obchodu a sume. Karty, Apple Pay a Google Pay fungujú takmer všade. Miestne spôsoby, ako BLIK, Przelewy24, iDEAL, Bancontact a EPS, sa objavia tam, kde sedia.",
      },
      {
        type: "p",
        text: "Stránka „Peňaženka“ vypisuje spôsoby aktívne na tvojom účte a tie zapnuté, ale stále čakajúce na Stripe. „Zapnúť ďalšie v Stripe“ otvorí panel Stripe v „Settings“, „Payment methods“. Niektoré spôsoby vyžadujú od teba dodatočné údaje, kým ich Stripe aktivuje.",
      },
      {
        type: "table",
        columns: ["Spôsob", "Mena obchodu", "Dobré vedieť"],
        rows: [
          ["Karty, Apple Pay, Google Pay, Link", "Ľubovoľná", "Apple Pay a Google Pay sa objavia na zariadeniach a v prehliadačoch, v ktorých ich kupujúci nastavil."],
          ["BLIK", "PLN", "Kupujúci v Poľsku potvrdzujú platbu kódom z bankovej aplikácie."],
          ["Przelewy24", "PLN alebo EUR", "Rýchle online prevody v Poľsku."],
          ["iDEAL", "EUR", "Online bankové platby v Holandsku."],
          ["Bancontact", "EUR", "Platby kartou a v aplikácii v Belgicku."],
          ["EPS", "EUR", "Online bankové platby v Rakúsku."],
          [
            "Inkaso SEPA a iné inkasá",
            "Závisí od spôsobu",
            "Platba sa vyrovnáva niekoľko dní. Objednávka sa zapíše a doručí až vtedy. Platba tieto spôsoby skryje, keď sa použil zľavový kód s limitom použití.",
          ],
        ],
      },
      { type: "heading", text: "Nedostupné" },
      {
        type: "list",
        items: [
          "PayPal. Cez Stripe je PayPal dostupný iba pre marketplace, ktoré samy prijímajú platby. Stripe ho neponúka platformám ako quickshop, kde každý predajca prijíma platby priamo na vlastný účet.",
          "paysafecard. Stripe paysafecard nepodporuje. Vyžadovalo by to osobitnú zmluvu s paysafecard a platobnú cestu mimo Stripe, ktorú quickshop nemá.",
        ],
      },
      { type: "heading", text: "Vrátenia" },
      {
        type: "p",
        text: "Vrátenie ide späť na spôsob, ktorým kupujúci zaplatil. Pri spôsoboch inak ako karty Stripe potrebuje dostatočný dostupný zostatok na tvojom účte, inak sa vrátenie nepodarí, namiesto toho aby čakalo. BLIK, Przelewy24, iDEAL, Bancontact a EPS potvrdzujú platbu hneď, takže doručenie je rovnako rýchle ako pri karte.",
      },
    ],
  },
  {
    section: "Príručka predajcu",
    slug: "healthy-stripe-account",
    title: "Postaraj sa o účet Stripe",
    summary: "Drobné nastavenia, vďaka ktorým výplaty plynú a sporov je málo.",
    blocks: [
      {
        type: "p",
        text: "Stripe pozorne sleduje účty, ktoré predávajú digitálne veci. Väčšina problémov začína kupujúcim, ktorý nespozná platbu alebo sa s tebou nemôže skontaktovať. Tieto nastavenia zaberú pár minút v paneli Stripe a väčšine z nich zabránia.",
      },
      {
        type: "list",
        items: [
          "Popis na výpise. V „Settings“, „Business details“ nastav názov, ktorý poznajú tvoji hráči, napríklad názov servera. Kupujúci ho vidia na bankovom výpise a názov, ktorý nikto nepozná, je častý dôvod sporov.",
          "Kontaktný e-mail a stránka. Pridaj do verejných údajov kontaktný e-mail, telefónne číslo, ak ho máš, a odkaz na obchod. Stripe ich ukazuje na potvrdeniach. Pravidlá Mojang vyžadujú aj to, aby sa s tebou kupujúci mohli skontaktovať inak ako cez chat alebo odkaz na fórum.",
          "Jasné produkty. Napíš presne, čo balík dáva, na ktorom serveri a na ako dlho. „VIP na 30 dní na Survivale: /hat a zlatý nick“ je lepšie ako „VIP“.",
          "Pravidlá vrátenia. Umiestni ich v obchode a v pravidlách servera a drž sa ich. Pozri [Neplnoletí a vrátenia](#minors-and-refunds).",
          "Záznam doručení. Každá objednávka uchováva nick hráča, e-mail kupujúceho, čas doručenia a vykonané príkazy. Uchovávaj aj logy servera. To sú tvoje dôkazy, keď platba pôjde do sporu.",
          "Odpovedaj Stripe. Keď Stripe žiada o dokumenty alebo údaje, odpovedaj rýchlo. Stránka „Peňaženka“ ukazuje, kedy Stripe na niečo čaká.",
          "Nech sú spory zriedkavé. Kartové organizácie zahŕňajú firmy s veľkým počtom sporov do monitorovacích programov. Vráť peniaze za úprimný omyl skôr, než kupujúci pôjde do banky.",
        ],
      },
      { type: "note", text: "Účet Stripe je tvoj a priamo sa naň vzťahujú podmienky Stripe. quickshop nemôže zrušiť obmedzenie, ktoré naň Stripe uvalí." },
    ],
  },
  {
    section: "Príručka predajcu",
    slug: "disputes",
    title: "Spory a spätné zúčtovania",
    summary: "Čo sa deje, keď kupujúci ide do banky, a ako odpovedať.",
    blocks: [
      {
        type: "p",
        text: "Spor, teda spätné zúčtovanie (chargeback), začína, keď kupujúci požiada banku o zrušenie platby kartou. Stripe hneď strhne z tvojho zostatku sumu sporu a prípadný poplatok za spor a potom ťa o tom informuje. Vtedy spor prijmeš alebo pošleš dôkazy pred termínom, zvyčajne od 7 do 21 dní podľa kartovej organizácie. Rozhoduje banka kupujúceho.",
      },
      {
        type: "p",
        text: "Kupujúci môžu spor zvyčajne podať do približne 120 dní po zaplatení. quickshop označí objednávku ako „V spore“ a, ak ešte nebola doručená, pozastaví ju, kým Stripe spor neuzavrie.",
      },
      { type: "heading", text: "Ako odpovedať na spor" },
      {
        type: "steps",
        items: [
          "Otvor spor v paneli Stripe a poznač si jeho dôvod a termín.",
          "Otvor objednávku v quickshop. Poznač si nick hráča, e-mail kupujúceho, čas objednávky a doručenia a vykonané príkazy.",
          "Pridaj dôkazy, že hráč nákup dostal: logy servera s príkazmi, vstup hráča na server po nákupe a používanie toho, čo kúpil.",
          "Pridaj svoje pravidlá vrátenia a správy vymenené s kupujúcim.",
          "Napíš krátke, vecné zhrnutie a odošli. Stripe prijíma iba jednu odpoveď, takže prilož všetko naraz.",
        ],
      },
      {
        type: "table",
        columns: ["Dôvod", "Čo pomáha"],
        rows: [
          [
            "Podvod (Fraudulent)",
            "Dôkaz, že nakúpil hráč majiteľa karty: ten istý hráč vstupoval na server pred nákupom aj po ňom, používal položky alebo nakupoval už predtým bez problémov. Ak sa platba potvrdila cez 3D Secure, Stripe to pripojí za teba.",
          ],
          ["Produkt nedorazil (Product not received)", "Čas doručenia a príkazy zo stránky objednávky a logy servera, na ktorých je vidieť, že položky dorazili."],
          ["Neprijateľný produkt (Product unacceptable)", "Popis produktu z momentu nákupu a to, čo hráč dostal."],
          ["Nerozpoznaná platba (Unrecognized)", "Tvoj popis na výpise, e-mail s potvrdením a údaje objednávky. Často kupujúci jednoducho nespoznal názov."],
          ["Duplikát (Duplicate)", "Dôkaz, že každá platba bola osobitná objednávka, alebo vrátenie duplikátu."],
          ["Nespracované vrátenie (Credit not processed)", "Tvoje pravidlá vrátenia a dôvod, prečo sa táto objednávka nekvalifikovala, alebo dôkaz vrátenia."],
        ],
      },
      { type: "heading", text: "Dotazy" },
      {
        type: "p",
        text: "Niektoré spory začínajú dotazom, teda žiadosťou o informácie pred spätným zúčtovaním. Vždy na ne odpovedaj. Ignorovaný dotaz sa zvyčajne zmení na spätné zúčtovanie, ktoré sa nedá vyhrať.",
      },
      { type: "heading", text: "Kedy prijať" },
      {
        type: "p",
        text: "Ak má kupujúci pravdu alebo suma nestojí za tvoj čas, spor prijmi. Prehraný spor sa tu počíta ako vrátenie a pozastavená objednávka sa vtedy nikdy nedoručí. Vrátenie urobené skôr, než kupujúci podá spor, umožňuje poplatku za spor sa celkom vyhnúť.",
      },
    ],
  },
  {
    section: "Príručka predajcu",
    slug: "minors-and-refunds",
    title: "Neplnoletí a vrátenia",
    summary: "Veľa hráčov má menej ako 18 rokov. Priprav sa na to.",
    blocks: [
      {
        type: "p",
        text: "Veľa hráčov Minecraftu sú deti alebo tínedžeri a niektorí platia kartou rodiča bez opýtania. Keď rodič uvidí stiahnutie, často volá do banky a ty dostaneš spor o podvod, ktorý sa ťažko vyhráva. Jasné pravidlá a rýchle vrátenie stoja menej ako prehraný spor.",
      },
      {
        type: "list",
        items: [
          "Spíš pravidlá vrátenia a ukáž ich v obchode a v pravidlách servera. Napíš, kedy vraciaš peniaze, napríklad za platbu bez súhlasu majiteľa karty, za objednávku, ktorá nikdy nedorazila, alebo za duplikát.",
          "Napíš, že hráči mladší ako 18 rokov potrebujú pred nákupom súhlas rodiča alebo opatrovníka.",
          "Keď ti rodič povie o nákupe, s ktorým nesúhlasil, vráť peniaze za objednávku a potom odstráň položky v hre. Rýchle vrátenie zvyčajne zastaví spor.",
          "Na žiadosti o vrátenie odpovedaj rýchlo, e-mailom. Pravidlá Mojang vyžadujú aj to, aby mali kupujúci prístup k histórii svojich platieb a nákupov; stránka „Objednávky“ nájde každú objednávku hráča podľa nicku.",
          "V niektorých krajinách majú spotrebitelia právo odstúpiť od online nákupu, s osobitnými pravidlami pre digitálny obsah doručený hneď. Čo platí, závisí od toho, kde si ty a tvoji kupujúci, preto skontroluj miestne spotrebiteľské predpisy.",
        ],
      },
      {
        type: "note",
        text: "„Refundovať objednávku“ na stránke objednávky vráti kupujúcemu celú sumu a quickshop ti vráti svoju províziu. Nedá sa to vrátiť späť a položky už doručené zostanú v hre, kým ich neodstrániš.",
      },
    ],
  },
  {
    section: "Príručka predajcu",
    slug: "fraud",
    title: "Podvody, Radar a 3D Secure",
    summary: "Drž ukradnuté karty ďaleko od obchodu.",
    blocks: [
      {
        type: "p",
        text: "Digitálne veci doručované za pár sekúnd lákajú ukradnuté karty. Spor o podvod ťa stojí platbu, položky a poplatok, preto sa oplatí podvod zastaviť včas.",
      },
      { type: "heading", text: "Čo robí Stripe" },
      {
        type: "list",
        items: [
          "Radar, systém Stripe na odhaľovanie podvodov, kontroluje platby kartou a blokuje tie najrizikovejšie. Platby v quickshop prebiehajú priamo na tvojom účte, takže platia tvoje vlastné nastavenia a pravidlá Radar.",
          "3D Secure požiada kupujúceho o potvrdenie platby v banke, zvyčajne v bankovej aplikácii. Platba ho používa, keď to vyžaduje banka alebo predpisy, ako európska silná autentifikácia zákazníka (SCA), a keď o to žiada Radar.",
          "Keď platba potvrdená cez 3D Secure neskôr ide do sporu ako podvod, strata zvyčajne prechádza na banku karty. Stripe to nezaručuje pre žiadnu jednotlivú platbu.",
          "S Radar for Fraud Teams, plateným doplnkom Stripe, môžeš písať vlastné pravidlá, napríklad vyžadovať 3D Secure nad určitou sumou alebo blokovať krajiny, do ktorých nikdy nepredávaš.",
        ],
      },
      { type: "heading", text: "Znaky ukradnutej karty" },
      {
        type: "list",
        items: [
          "Niekoľko objednávok za sebou pre jedného hráča, každá s inou kartou alebo iným e-mailom.",
          "Úplne nový hráč, ktorý hneď kupuje najdrahšie balíky.",
          "Veľa drobných platieb, čo môže znamenať, že niekto testuje karty.",
          "E-mail, ktorý nemá nič spoločné s hráčom, alebo jednorazová adresa.",
        ],
      },
      { type: "heading", text: "Čo robiť" },
      {
        type: "list",
        items: [
          "Vráť peniaze za platbu, ktorú považuješ za podvod, skôr než pôjde do sporu, a odstráň položky. Vrátenie stojí menej ako spor.",
          "Prezeraj platby označené Radarom v paneli Stripe.",
          "Banuj hráčov, ktorí to skúšajú ďalej. Objednávka v spore, ktorá ešte nebola doručená, zostane pozastavená, kým Stripe spor neuzavrie.",
        ],
      },
    ],
  },
  {
    section: "Príručka predajcu",
    slug: "minecraft-rules",
    title: "Čo môžu predávať servery Minecraft",
    summary: "Pravidlá Mojang jednoduchými slovami.",
    blocks: [
      {
        type: "p",
        text: "Ak na serveri Minecraft predávaš čokoľvek, vzťahujú sa na teba Minecraft Usage Guidelines firmy Mojang a o tom, či je daný spôsob zárobku s nimi v súlade, rozhoduje Mojang. Toto je krátke zhrnutie. Prečítaj si úplné pravidlá na minecraft.net/usage-guidelines, pretože sa čas od času menia.",
      },
      { type: "heading", text: "Môžeš predávať" },
      {
        type: "list",
        items: [
          "Prístup na server, za rovnakú cenu pre všetkých a s rovnakým prístupom pre každého, kto zaplatí.",
          "Kozmetiku, ako sú čiapky, maznáčikovia, častice, farby chatu alebo odznaky s nickom. Nie plášte ani nič, čo vyzerá ako plášť z Minecraftu.",
          "Doplnky, ktoré ovplyvňujú hranie, pokiaľ nekazia hru ostatným hráčom a nedávajú výhodu v súťažení.",
          "Menu v hre, ak sa nedá vybrať, preniesť na iné servery ani zameniť za skutočné peniaze a nevyzerá ako Minecoins.",
          "Dary, pokiaľ darca nedostane nič, čo môže používať iba on. Odmeny pre celý server po dosiahnutí cieľa zbierky sú v poriadku.",
        ],
      },
      { type: "heading", text: "Nesmieš" },
      {
        type: "list",
        items: [
          "Predávať výhody nad ostatnými hráčmi, teda takzvané pay-to-win: napríklad silnejšie zbrane, brnenie alebo sady na PvP, alebo postup, ktorý ostatní bez platenia nedosiahnu.",
          "Predávať plášte ani nič, čo ich má pripomínať.",
          "Predávať nič nevhodné pre všetky vekové skupiny. Pravidlá uvádzajú hazard ako nevhodný, preto si dobre rozmysli, než začneš predávať platené náhodné odmeny, ako sú kľúče od truhlíc.",
          "Podmieňovať prístup na server vlastnením iného produktu alebo služby.",
          "Robiť, aby obchod vyzeral oficiálne alebo prepojený s Mojang či Microsoft.",
        ],
      },
      { type: "heading", text: "Čo musíš ukázať" },
      {
        type: "list",
        items: [
          "Informáciu v štýle „NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT“ v obchode, na stránke a v oznámeniach. Obchod quickshop ju ukazuje v pätičke; pridaj ju aj na svoje stránky.",
          "Kto prevádzkuje server a predáva položky a ako sa s tebou skontaktovať v súvislosti s nákupmi. Odkaz na chat alebo fórum nestačí, preto uveď e-mail.",
          "Všetok obsah a ceny, skôr než hráč vstúpi na server alebo sa zaregistruje.",
          "Históriu platieb a nákupov pre každého, kto ti zaplatil. Zabezpečujú to e-maily s potvrdením a tvoja stránka „Objednávky“.",
          "Že zodpovedáš za údaje a súkromie svojich hráčov.",
        ],
      },
    ],
  },
  {
    section: "Príručka predajcu",
    slug: "taxes",
    title: "Dane a rola predajcu",
    summary: "Predajcom si ty. Čo to znamená, vo všeobecnosti.",
    blocks: [
      {
        type: "p",
        text: "quickshop ti dáva obchod, platbu a doručovanie, ale predajcom si ty. Platby prebiehajú na tvojom vlastnom účte Stripe, kupujúci nakupujú od teba a dane z tvojho predaja sú na tvojej strane. quickshop k tvojim platbám daň nepripočítava a nič za teba nehlási ani nevyúčtováva.",
      },
      { type: "heading", text: "Predaj ako súkromná osoba" },
      {
        type: "p",
        text: "Mnoho majiteľov serverov začína bez firmy a Stripe umožňuje zaregistrovať sa ako súkromná osoba. V mnohých krajinách je však pravidelný predaj za účelom zárobku podnikaním, aj keď je malý. Môže to znamenať registráciu, vedenie evidencie, platenie dane z príjmu zo zárobkov alebo účtovanie DPH či dane z predaja. V niektorých krajinách sú sumy, pod ktorými časť týchto povinností neplatí, a pri digitálnych veciach môžu pravidlá závisieť od toho, kde kupujúci býva.",
      },
      {
        type: "list",
        items: [
          "Či ťa pravidelný predaj robí podnikateľom tam, kde bývaš, a či sa musíš zaregistrovať.",
          "Ako sa zdaňujú tvoje zárobky a akú evidenciu musíš viesť. Pomáhajú v tom reporty Stripe a tvoja stránka „Objednávky“.",
          "Či musíš účtovať DPH, GST alebo daň z predaja, od akej sumy a pre ktorých kupujúcich.",
          "Či musia kupujúci dostať faktúru alebo bloček v určitej forme. „FAKTÚRY PRE KUPUJÚCICH“ na stránke „Peňaženka“ spôsobí, že faktúry vystavuje za teba Stripe.",
          "Ak máš menej ako 18 rokov, najprv sa porozprávaj s rodičom alebo opatrovníkom. To, či môžeš mať účet Stripe alebo podnikať, závisí od podmienok Stripe a miestneho práva.",
        ],
      },
      {
        type: "note",
        text: "Toto sú všeobecné informácie, nie právne ani daňové poradenstvo, a predpisy sa líšia podľa krajiny. Skôr než začneš predávať, opýtaj sa na miestnom daňovom úrade alebo u účtovníka a ich odpoveď si uchovaj písomne.",
      },
    ],
  },

  {
    section: "Účet",
    slug: "plans",
    title: "Plány: Free, Pro a Network",
    summary: "Začni zadarmo a prejdi vyššie, keď vyrastieš.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Cena mesačne", "Zadarmo, navždy", planPrices("PRO"), planPrices("NETWORK")],
          ["Provízia platformy z predaja", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Poplatky Stripe za spracovanie", "Platíš Stripe", "Platíš Stripe", "Platíš Stripe"],
          ["Tvoje obchody", ...planCount("shops", "Bez limitu")],
          ["Servery na obchod", ...planCount("serversPerShop", "Bez limitu")],
          ["Viditeľné produkty na obchod", ...planCount("activeProductsPerShop", "Bez limitu")],
          ["Členovia tímu na obchod", ...planSeats("Len vlastník", "{n}, s rolami")],
          ["Grafy predaja", `${ANALYTICS_DAYS.BASIC} dní`, `${ANALYTICS_DAYS.PRO} dní`, `${ANALYTICS_DAYS.NETWORK} dní`],
          ["Produkty, platba, doručenie pluginom, poukazy a zľavové kódy", "Áno", "Áno", "Áno"],
          ["Varianty, balíčky a sklad", ...planHas("advancedProducts", "Áno", "Nie")],
          ["Plánované akcie a zverejnenie", ...planHas("scheduledPromotions", "Áno", "Nie")],
          ["Pokročilé zľavové kódy", ...planHas("advancedCoupons", "Áno", "Nie")],
          ["Prémiové témy", ...planHas("premiumThemes", "Áno", "Nie")],
          ...(DOMAINS ? [["Vlastná doména", DOMAINS_ON_BASIC ? "Áno" : "Nie", "Áno", "Áno"]] : []),
          ["Widgety obchodu a pokročilý vzhľad", ...planHas("advancedAppearance", "Áno", "Nie")],
          ["Skrytie „Powered by quickshop“", ...planHas("branding", "Áno", "Nie")],
          ["Pokročilé reporty, exporty CSV a záloha obchodu", ...planHas("exports", "Áno", "Nie")],
          ["Vlastné CSS", ...planHas("customCss", "Áno", "Nie")],
          ["Roly v tíme", ...planHas("advancedRoles", "Áno", "Nie")],
          ["REST API len na čítanie", ...planHas("apiAccess", "Áno", "Nie")],
          ["Prehľad všetkých obchodov a serverov", ...planHas("networkManagement", "Áno", "Nie")],
          ["Prioritná podpora", ...planHas("prioritySupport", "Áno", "Nie")],
        ],
      },
      {
        type: "p",
        text: "Bez limitu znamená bez limitu plánu, v rámci férového používania. Viditeľné produkty sú tie, ktoré nie sú skryté, server je jedna interná adresa v režimoch servera a do členov tímu sa rátajú aj čakajúce pozvánky. Poplatky Stripe za spracovanie nie sú súčasťou žiadneho plánu: Stripe si ich strháva z tvojho vlastného zostatku Stripe.",
      },
      { type: "heading", text: "Čo obsahuje ktorý plán" },
      {
        type: "p",
        text: `Free otvorí ${FREE_LIMITS.shops} obchod s ${FREE_LIMITS.serversPerShop} serverom a až ${FREE_LIMITS.activeProductsPerShop} viditeľnými produktmi. Predávaš hodnosti, kity a kľúče, ktoré doručí plugin, dávaš zľavové kódy s percentuálnou zľavou, limitom použití a dátumom konca, používaš štandardné témy, oznamovaciu lištu a komunitný widget a vidíš grafy predaja za ${ANALYTICS_DAYS.BASIC} dní. Každý plán má stránku „Servery“ a pri každej objednávke časovú os doručenia, od platby po server, ktorý ju vykonal. Obchod spravuješ len ty.`,
      },
      {
        type: "p",
        text: `Pro je pre rastúce servery: až ${PRO_LIMITS.shops} obchodov, ${PRO_LIMITS.serversPerShop} serverov a ${PRO_LIMITS.activeProductsPerShop} viditeľných produktov na obchod, ${PRO_LIMITS.teamMembers} členovia tímu na obchod, grafy predaja za ${ANALYTICS_DAYS.PRO} dní a provízia platformy ${PRO_FEE}. Pridáva:`,
      },
      {
        type: "list",
        items: [
          "Varianty a balíčky: VIP na 30, 90 a 365 dní ako možnosti jedného produktu, produkty spojené do balíčkov a predaj, ktorý skončí pri skladovej zásobe, ktorú nastavíš.",
          "Plánované akcie a zverejnenie: akcia alebo nový produkt sa začne a skončí v čase, ktorý zvolíš.",
          "Pokročilé zľavové kódy: zľava o pevnú sumu, dátum začiatku, minimálny košík, kódy len na niektoré produkty alebo kategórie a limit na hráča.",
          DOMAINS
            ? "Prémiové témy, vlastnú doménu, widgety obchodu s cieľom predaja a poslednými nákupmi a pokročilé nastavenia vzhľadu."
            : "Prémiové témy, widgety obchodu s cieľom predaja a poslednými nákupmi a pokročilé nastavenia vzhľadu.",
          "Pokročilé reporty, exporty objednávok a predaja do CSV a zálohu celého obchodu.",
          "Nastavenia značky, napríklad skrytie „Powered by quickshop“ v obchode.",
        ],
      },
      {
        type: "p",
        text: `Network je pre siete s mnohými servermi a tímom: bez provízie platformy (${NETWORK_FEE}), bez limitu plánu na obchody, servery a produkty, ${NETWORK_LIMITS.teamMembers} členov tímu na obchod a grafy predaja za ${ANALYTICS_DAYS.NETWORK} dní. Obsahuje všetko z Pro a pridáva:`,
      },
      {
        type: "list",
        items: [
          "Roly v tíme, takže podpora vybavuje objednávky a doručenia bez prístupu k produktom a výplatám.",
          "REST API len na čítanie pre tvoje vlastné nástroje a prehľady.",
          "Vlastné CSS nad ľubovoľnou témou.",
          "Jeden prehľad všetkých tvojich obchodov a serverov.",
          "Prioritnú podporu.",
        ],
      },
      {
        type: "p",
        text: "Administrátor môže účtu pridať aj Pro alebo Network, s dátumom konca alebo bez. Stránka „Účet“ potom ukazuje plán ako pridelený a dokedy; dostaneš vyšší z plánu, ktorý platíš, a pridelenéhо, a keď pridelenie skončí, znova platí plán, ktorý platíš.",
      },
      {
        type: "p",
        text: "Za platený plán platíš v PLN, EUR alebo USD. Platba navrhne menu podľa jazyka prehliadača a ty ju môžeš zmeniť; predplatné a jeho faktúry zostávajú v tejto mene. Poplatky Stripe za spracovanie platia v každom pláne a individuálna provízia dohodnutá s tebou nahrádza sadzbu plánu.",
      },
      {
        type: "p",
        text: "Platba, výplaty, plugin, režimy servera, poukazy, MOTD a stránka Look fungujú v každom pláne rovnako. Žiadny plán nemaže objednávky; história grafov obmedzuje len to, čo grafy ukazujú.",
      },
      { type: "heading", text: "Zmena plánu" },
      {
        type: "p",
        text: "Otvor „Účet“, potom „Zobraziť plány“ alebo „Spravovať plán“. Z Free výber Pro alebo Network otvorí platbu Stripe, ktorá si vypýta fakturačnú adresu; názov firmy a daňové číslo sú nepovinné. Plán sa zmení po potvrdení platby a obnovuje sa každý mesiac, kým ho nezrušíš.",
      },
      {
        type: "p",
        text: "Na platenom pláne „Prepnúť na Pro“ alebo „Prepnúť na Network“ otvorí stránku Stripe, ktorá pred potvrdením ukáže sumu úmernú zvyšku fakturačného obdobia. Predplatné si zachováva svoju menu; ak chceš platiť v inej, zruš plán a začni nový, keď sa starý skončí.",
      },
      { type: "p", text: "„Prejsť na Free“ otvorí stránku fakturácie Stripe, kde plán zrušíš. Plán funguje do konca zaplateného obdobia a stránka „Účet“ ukazuje, dokedy." },
      { type: "p", text: "Každá platba dostane faktúru, viditeľnú v „Faktúry“ na stránke „Účet“ s PDF. Pozri [Faktúry a potvrdenia](#invoices)." },
      {
        type: "p",
        text: `Prechod na menší plán nič nemaže. Obchody, servery, produkty a členovia tímu nad novými limitmi ďalej fungujú; len nepridáš ďalšie, kým si nad limitom. Po návrate na Free má nový predaj províziu ${FEE}, dlhšie grafy predaja sa zablokujú${DOMAINS && !DOMAINS_ON_BASIC ? ", vlastné domény prestanú otvárať obchod, ale zostanú uložené" : ""}, obchody s prémiovou témou prejdú na predvolený vzhľad a vlastné CSS sa prestane uplatňovať. Akcie, ktoré už máš naplánované, prebehnú normálne.`,
      },
      { type: "note", text: "quickshop a quickpay majú spoločný účet, takže jeden plán zahŕňa oba." },
    ],
  },
  {
    section: "Účet",
    slug: "api",
    title: "REST API",
    summary: "Čítaj objednávky, produkty a predaje zo svojich vlastných nástrojov.",
    blocks: [
      { type: "p", text: "Plán Network obsahuje REST API iba na čítanie pre obchody, ktoré vlastníš. Použi ho pre Discord bota, tabuľku alebo vlastný prehľad. Nikdy v tvojich obchodoch nič nezmení." },
      { type: "heading", text: "Kľúče API" },
      { type: "p", text: `V paneli otvor „Účet“ a nájdi „API Network“. Vyber „Všetky tvoje obchody“ alebo jeden obchod a klikni na „Nový kľúč API“. Kľúč začína qsa_ a celý sa ukáže iba raz, tak si ho hneď skopíruj. Môžeš mať do ${MAX_API_KEYS} kľúčov API, vidieť, kedy bol každý naposledy použitý, a ktorýkoľvek z nich zrušiť.` },
      { type: "note", text: "Kľúče API a kľúče pluginu sú oddelené. Kľúč pluginu nikdy nefunguje v REST API a kľúč API nikdy nefunguje v plugine. Zaobchádzaj s kľúčmi API ako s heslami." },
      { type: "p", text: "Kľúč pre obchod môže vytvoriť iba jeho vlastník. Obchody, ktoré iba pomáhaš viesť ako člen tímu, do API nepatria. Kľúč pri každom dotaze kontroluje tvoj plán: ak tvoj plán už nezahŕňa prístup k API, dotazy sa odmietnu s 403 a kódom plan_feature, kým nebudeš znova na Network. Zrušiť kľúč sa dá v akomkoľvek pláne." },
      { type: "heading", text: "Posielanie dotazov" },
      { type: "p", text: "Kľúč posielaj v hlavičke Authorization ako Bearer token. Každá odpoveď je JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Čo vracia"],
        rows: [
          ["GET /api/v1/shops", "Obchody, ktoré kľúč môže čítať, od najstarších: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Objednávky, od najnovších. limit (od 1 do ${ORDER_PAGE_MAX}, predvolene ${ORDER_PAGE_DEFAULT}), cursor (next_cursor z predošlej stránky) a since (dátum ISO 8601 alebo unixové sekundy; objednávky vytvorené v tom okamihu alebo neskôr).`],
          ["GET /api/v1/shops/{id}/products", `Všetky produkty vrátane skrytých, v stálom poradí. limit (od 1 do ${ORDER_PAGE_MAX}, predvolene ${ORDER_PAGE_DEFAULT}) a cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Tržby a počet objednávok po dňoch UTC za posledných days dní vrátane dneška, bez vrátených objednávok. days od 1 do ${PLANS.NETWORK.analyticsDays}, predvolene 30.`],
        ],
      },
      { type: "p", text: "Objednávky a produkty chodia po stránkach ako { \"data\": [...], \"next_cursor\": \"...\" }. Pre ďalšiu stránku pošli next_cursor späť ako cursor; keď je null, ďalšie stránky nie sú. Obchody chodia ako { \"data\": [...] } a predaje ako jeden objekt { \"data\": {...} }. Časy sú unixové sekundy, dni predajov sú dátumy YYYY-MM-DD a sumy sú obyčajné čísla." },
      {
        type: "list",
        items: [
          "Objednávka má id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed a created_at. E-mailové adresy kupujúcich nikdy nie sú súčasťou API.",
          "Produkt má id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at a updated_at.",
          "Predaje majú currency, days, revenue, orders a series, s jednou položkou { day, revenue, orders } za každý deň.",
        ],
      },
      { type: "heading", text: "Chyby a limity" },
      { type: "p", text: "Chyba je JSON s error: true a message a väčšina chýb nesie aj code." },
      {
        type: "table",
        columns: ["Stav", "Význam"],
        rows: [
          ["400", "Parameter nie je platný (code bad_request), napríklad hodnota cursor, since alebo days. Správa povie ktorý."],
          ["401", "Kľúč chýba, je nesprávny, zrušený alebo to nie je kľúč API (code unauthorized)."],
          ["403", "Tvoj plán nezahŕňa prístup k API (code plan_feature)."],
          ["404", "Pre tento kľúč neexistuje obchod s týmto id (code not_found): nie je tvoj, alebo je kľúč pre iný obchod."],
          ["429", `Príliš veľa dotazov. Každý kľúč smie poslať ${API_REQUESTS_PER_MINUTE} dotazov za minútu; počkaj toľko sekúnd, koľko uvádza Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Účet",
    slug: "account",
    title: "Tvoj účet",
    summary: "Prihlásenie, kľúče, export dát a zmazanie účtu.",
    blocks: [
      {
        type: "p",
        text: "Prihlasuješ sa cez Discord; heslo nie je. Stránka „Účet“ obsahuje tvoj plán, faktúry za plán, dokumenty s províziami a opravné faktúry v „Faktúry“, kľúče API v „Kľúče API“, „Vyžiadať svoje údaje“ a „Odstrániť účet“.",
      },
      { type: "heading", text: "Faktúry" },
      {
        type: "p",
        text: "„Faktúry“ vypisuje tvoje najnovšie dokumenty, do 24 faktúr a 24 opravných faktúr: faktúry za plán s číslom, dátumom, sumou a stavom („Zaplatená“, „Splatná“, „Neplatná“ alebo „Nezaplatená“), mesačné dokumenty v „POPLATKY PLATFORMY“ a pod nimi opravné faktúry, každý s PDF. „Fakturačné údaje“ otvorí stránku fakturácie Stripe, kde zmeníš meno a priezvisko alebo názov, adresu, daňové číslo alebo e-mail na ďalších dokumentoch; názov firmy a daňové číslo sú nepovinné. Tlačidlo sa objaví, keď už máš fakturačný profil, teda po prvej platbe za plán alebo prvom dokumente s províziami.",
      },
      { type: "heading", text: "Stiahni si svoje dáta" },
      {
        type: "p",
        text: "„Pošli mi moje údaje“ pošle na tvoj e-mail z Discordu súbor so všetkým, čo je o tvojom účte uložené v quickshop a quickpay - obchody, produkty, objednávky, servery, stránky, predaj a nákupy. Môžeš o to požiadať dvakrát za hodinu.",
      },
      { type: "heading", text: "Zmazanie účtu" },
      {
        type: "p",
        text: "quickshop a quickpay majú spoločný účet, takže zmazanie zatvorí oba a nedá sa vrátiť späť. Ďalšia stránka vypíše všetko, čo treba najprv vyrovnať, a požiada o napísanie frázy na potvrdenie.",
      },
      {
        type: "list",
        items: [
          "Najprv zmaž svoje obchody. Tým sa natrvalo zmažú ich objednávky, preto si predtým stiahni svoje dáta.",
          "Zruš plán Pro alebo Network a počkaj, kým sa predplatné skončí.",
          "Záležitosti quickpay, ako výplaty zo serverov Discord, predplatné stránok, otvorené spory a čakajúce žiadosti o výplatu, vyrovnáš v quickpay.",
        ],
      },
      {
        type: "p",
        text: "Okamžite sa zmažú: prihlásenie cez Discord, všetky relácie, kľúče API pluginu, tvoje členstvá v obchodoch iných osôb, pozvánky poslané tebe a tvoje meno, e-mail, avatar a používateľské meno Discord. Bez tvojho mena a e-mailu zostávajú: záznamy o predaji quickpay, ktoré vyžadujú účtovné predpisy a pravidlá spätných zúčtovaní. Samotný účet Stripe sa nemaže - spravuješ ho v Stripe. Opätovné prihlásenie neskôr vytvorí nový, prázdny účet.",
      },
    ],
  },
  {
    section: "Účet",
    slug: "legal",
    title: "Podmienky, súkromie a cookies",
    summary: "Dokumenty a voľby, ktoré sa týkajú teba a tvojich kupujúcich.",
    blocks: [
      {
        type: "p",
        text: "Podmienky používania, Podmienky pre predajcov, Zmluva o spracúvaní osobných údajov, Zásady ochrany osobných údajov a Zásady cookies sú zverejnené po poľsky a po anglicky. Založenie obchodu, pripojenie Stripe a kúpa plánu žiadajú o prijatie aktuálnych verzií, keď sa zmenili.",
      },
      { type: "p", text: "Predajcom si ty: tvoji kupujúci nakupujú od teba a quickshop obsluhuje platbu na tvojom účte Stripe. Obchod to kupujúcim hovorí vedľa tlačidla platby." },
      {
        type: "p",
        text: "quickshop používa nevyhnutné cookies, aby prihlásenie fungovalo. Počítanie návštev cez Vercel Analytics sa zapne až po kliknutí na „Povoliť analytiku“; „Odmietnuť analytiku“ ho nechá vypnuté. Voľbu zmeníš kedykoľvek tlačidlom „Cookie settings“ na stránke Zásad cookies.",
      },
      {
        type: "note",
        text: "quickshop nie je oficiálny produkt Minecraft a nie je schválený Mojangom ani Microsoftom ani s nimi prepojený. Uisti sa, že to, čo predávaš, je v súlade s EULA Minecraftu a pravidlami Mojang o komerčnom použití.",
      },
    ],
  },

  {
    section: "Pomoc",
    slug: "troubleshooting",
    title: "Riešenie problémov",
    summary: "Časté problémy a čo s nimi robiť.",
    blocks: [
      { type: "heading", text: "Objednávka stojí ako „Čaká“" },
      {
        type: "list",
        items: [
          "Beží server a „Nastavenia“ obchodu ukazujú „Plugin pripojený“? Ak nie, skontroluj shopId a apiKey a napíš /quickshop test, na Velocity /quickshopv test.",
          "Otvor stránku „Servery“ obchodu: vypisuje každý server, ktorého plugin sa dotazuje, kedy sa každý naposledy ozval, a objednávky, ktoré naň čakajú. Vlastná stránka objednávky ukazuje históriu doručenia (odoslané, doručené, zopakované alebo označené ručne), poslednú chybu nahlásenú novším pluginom a, ak sa to dá, „Zopakovať doručenie“.",
          "V sieti: zodpovedá SERVER objednávky presne serverInternalIp niektorého backendu, s rovnakou veľkosťou písmen a portom? Backend dostáva iba objednávky pre svoju adresu, takže nezhoda nechá objednávku ako „Čaká“ bez jediného riadku v logu. Zmena adresy režimu presunie jeho čakajúce objednávky, takže nastav aj serverInternalIp na novú adresu.",
          "Má deliverToOfflinePlayers hodnotu false a kupujúci je offline? Objednávka sa doručí, keď vstúpi na server.",
          "Je objednávka „Pozastavená“? Platba v spore čaká na Stripe.",
          "Pozri do logu servera. Plugin raz zapíše do logu preskočenie objednávky s nesprávnym nickom alebo príliš veľkej pre API (vykonaj jej príkazy sám, potom „Označiť ako doručenú“). Objednávky pozastavené pre kupujúcich offline idú do logu iba s debug: true.",
          "Hovorí stránka objednávky „DORUČIŤ RUČNE“? Objednávka zahŕňa viac serverov a zapísala sa skôr, než sa objednávky začali deliť. Vykonaj jej príkazy na správnych serveroch, potom „Označiť ako doručenú“.",
        ],
      },
      { type: "heading", text: "Hlásenia, ktoré vidia hráči" },
      { type: "p", text: "Hráči vidia hlásenia v jazyku obchodu. Nižšie sú v slovenskej verzii." },
      {
        type: "table",
        columns: ["Hlásenie", "Prečo", "Čo robiť"],
        rows: [
          ["Tento obchod ešte nie je otvorený", "Obchod ešte nemá tému.", "Nainštaluj naň tému."],
          ["Tento obchod zatiaľ nemôže prijímať platby", "Stripe nie je pripojený alebo nie je pripravený.", "Dokonči Stripe na stránke „Peňaženka“."],
          ["Minimálna hodnota objednávky je ...", "Suma po zľavových kódoch je nižšia ako minimum Stripe pre menu.", "Pridaj položky. Bezplatné položky fungujú cez kód 100 % alebo poukaz."],
          [
            "Táto objednávka je nižšia ako najmenšia platba, ktorú tento obchod môže prijať",
            "Po prepočte na menu výplat je suma nižšia ako minimum tejto meny.",
            "Pridaj položky alebo urči ceny obchodu v mene výplat.",
          ],
          ["Tento obchod je zatvorený", "Poukaz obchodu, ktorého majiteľ zmazal účet alebo ho práve maže.", "Nič netreba robiť; obchod už nevydáva položky."],
          ["Už nie je k dispozícii, odstránené z košíka", "Produkt bol skrytý alebo zmazaný po načítaní stránky.", "Nič; zvyšok sa dá stále kúpiť."],
          ["Zadaj svoj nick v hre: 3 až 16 písmen, číslic alebo podčiarkovníkov", "Nick nie je menom z Java Edition.", "Použi presný nick z Minecraftu."],
          ["Tento kód nie je platný / Tento kód je už vyčerpaný", "Chybný kód alebo žiadne zostávajúce použitia.", "Skontroluj ho na stránke „Zľavové kódy“."],
          ["S týmto kódom už máš otvorenú platbu", "Použitie je držané pre nedokončenú platbu.", "Dokonči ju alebo počkaj približne 30 minút."],
          ["Tento kód poukazu nie je platný / Tento poukaz už bol uplatnený", "Chybný kód alebo použitý predtým.", "Skontroluj ho na stránke „Poukazy“."],
          ["Platbu sa nepodarilo spustiť", "Stripe platbu odmietol.", "Skús to znova alebo skontroluj svoj účet Stripe."],
          ["Too many requests (vždy po anglicky)", "Príliš veľa pokusov za minútu.", "Počkaj minútu."],
        ],
      },
      { type: "heading", text: "Hlásenia, ktoré vidíš ty" },
      {
        type: "table",
        columns: ["Hlásenie", "Čo robiť"],
        rows: [
          [
            "„Couldn't connect. Check your shopId and apiKey.“ (v hre)",
            "Skopíruj oboje ešte raz zo „Nastavenia“. Zmazaný kľúč alebo kľúč obchodu použitý pre iný obchod tiež nebude fungovať. Ak sú oba správne, quickshop odpovedal chybou: skús to znova o chvíľu.",
          ],
          ["„quickshop is rate limiting this shop right now. Try again in ...“ (v hre)", "Viac ako 20 testov za minútu pre tento obchod. Počkaj toľko, koľko je uvedené."],
          ["„Zatiaľ sa nepripojil žiadny plugin“", "Žiadny plugin sa ešte nepripojil k quickshop pre tento obchod. Skontroluj konfiguráciu, načítaj znova, potom otestuj."],
          ["„... includes up to ... stores. ... raises the limit.“", "Limit obchodov tvojho plánu. Tvoje obchody ďalej fungujú; zmaž ten, ktorý už nepotrebuješ, alebo prejdi na vyšší plán v „Účet“."],
          ["„Dnešný výmenný kurz sa nepodarilo načítať, preto sa nič nezmenilo“", "Uloženie novej meny vyžaduje kurz. Skús to znova o niekoľko minút."],
          ["„... have an open Stripe dispute / are not delivered yet / are still open“", "Obchod sa zatiaľ nedá zmazať. Pozri [Nastavenia obchodu](#shop-settings)."],
          ["„Táto téma je súčasťou plánov Pro a Network“", "Prémiové témy vyžadujú Pro alebo Network na účte majiteľa obchodu."],
          ["„Tému môže zmeniť iba majiteľ obchodu“", "Požiadaj majiteľa, aby ju nainštaloval."],
          ["„You can keep at most 10 credentials“", "Zmaž nepoužívaný kľúč na stránke „Účet“."],
        ],
      },
      { type: "p", text: "Nič sa nenačítava? Stránka stavu ukazuje, či fungujú quickshop, jeho API a vlastné domény: https://status.kotelek.dev" },
      { type: "p", text: "Stále nefunguje? Opýtaj sa na Discorde quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
