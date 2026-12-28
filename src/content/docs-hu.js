// Hungarian documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Hungarian versions show them.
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

export const CURRENCY_NAMES_HU = Object.freeze({
  PLN: "lengyel zloty",
  EUR: "euró",
  USD: "amerikai dollár",
  GBP: "brit font",
  CAD: "kanadai dollár",
  AUD: "ausztrál dollár",
  CHF: "svájci frank",
  SEK: "svéd korona",
  NOK: "norvég korona",
  DKK: "dán korona",
  CZK: "cseh korona",
  BRL: "brazil real",
  JPY: "japán jen",
});

export const LANGUAGE_NAMES_HU = Object.freeze({
  en: "angol",
  pl: "lengyel",
  de: "német",
  fr: "francia",
  es: "spanyol",
  it: "olasz",
  pt: "portugál (brazil)",
  nl: "holland",
  sv: "svéd",
  nb: "norvég",
  da: "dán",
  fi: "finn",
  cs: "cseh",
  sk: "szlovák",
  hu: "magyar",
  ro: "román",
  tr: "török",
  uk: "ukrán",
  ja: "japán",
});

export const VARIABLE_DESCRIPTIONS_HU = Object.freeze({
  player: "A vásárló Minecraft-neve",
  product: "Ennek a terméknek a neve",
  price: "Egy darab ára a boltodban, promóciós kódok előtt",
  currency: "A boltod pénznemének kódja",
  shop: "A boltod neve",
  order_id: "A rendelés azonosítója, hasznos naplókban és a vásárlók megsegítéséhez",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Nincs" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_HU[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_HU[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("hu-HU");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("hu-HU")} - ${max.toLocaleString("hu-HU")}`];
});

const CUSTOM_DOMAIN = {
  section: "Értékesítés",
  slug: "custom-domain",
  title: "Saját domain",
  summary: "Nyisd meg a boltodat saját domainen, például shop.example.com címen.",
  blocks: [
    {
      type: "p",
      text: "A boltod működhet egy általad birtokolt domainen, például shop.example.com címen, a quickshop-link helyett. A fizetés, a plugin és a kézbesítés ugyanúgy működik, a Stripe-fizetés után a vásárlók a te domainedre érkeznek vissza, a quickshop-link pedig tovább működik.",
    },
    { type: "heading", text: "Beállítás" },
    {
      type: "steps",
      items: [
        "Nyisd meg a bolt „Beállítások” oldalát, keresd meg a „Saját domain” részt, írd be a domaint, és kattints az „Domain hozzáadása” gombra. A felület megmutatja, hol kezelheted a domain DNS-ét, például a Cloudflare-ben.",
        DOMAIN_CONNECT
          ? "Ha a felület felkínálja a „Kapcsolódás: Cloudflare” gombot, kattints rá, szükség esetén jelentkezz be a Cloudflare-be, és hagyd jóvá a módosítást. A Cloudflare mindkét rekordot „DNS only” beállítással adja hozzá, és visszaküld a „Beállítások” oldalra, ahol a DNS magától ellenőrzi magát. Ha ez nem áll rendelkezésre, vagy inkább kézzel csinálnád, kattints az „Rekordok hozzáadása kézzel” gombra."
          : "Jelentkezz be oda, ahol a domain DNS-ét kezeled (a regisztrátornál, a Cloudflare-ben, az OVH-nál és így tovább).",
        `${DOMAIN_CONNECT ? "A rekordok kézi hozzáadásához hozd létre" : "Hozd létre"} mindegyiket pontosan úgy, ahogy a felület táblázata mutatja: típus, név, érték, és a Cloudflare-ben a „Proxy status” állítva „DNS only” értékre.`,
        "Várj néhány percet, és kattints a „DNS ellenőrzése” gombra. Ha mindkét teszt sikeres, a domain állapota „Live”.",
        "Nyisd meg a domaint. Az első látogatás eltarthat néhány másodpercig, mert ilyenkor állítódik ki a HTTPS-tanúsítvány.",
      ],
    },
    { type: "heading", text: "Rekordok" },
    {
      type: "table",
      columns: ["A domainod", "Rekord", "Érték", "Proxy"],
      rows: [
        ["Aldomain, pl. shop.example.com", "CNAME, neve: shop", PROXY_HOST, "DNS only"],
        ["Gyökérdomain, pl. example.com", "A rekord, neve: @", "A felületen látható IP-cím", "DNS only"],
        ["Bármelyik", "TXT, neve: _quickshop.shop (gyökérdomainnél _quickshop)", "quickshop-verify= és a felületen látható kód", "Proxy nélkül"],
      ],
    },
    {
      type: "p",
      text: "A TXT rekord igazolja, hogy a domain a tiéd, és ehhez a bolthoz köti, így senki más nem csatlakoztathatja. Ne töröld. A neveket a saját domainedhez képest add meg, ahogy a legtöbb DNS-szolgáltató várja: shop, @ vagy _quickshop.shop. Ha a szolgáltatód teljes nevet kér, például _quickshop.shop.example.com, használd a felületen minden rekord alatt látható szürke nevet.",
    },
    {
      type: "note",
      text: "A Cloudflare-ben a CNAME vagy A rekordnak „DNS only” (szürke felhő) beállítással kell rendelkeznie, soha nem „Proxied” (narancssárga felhő) beállítással. A narancssárga felhő elrejti a quickshop címét, így a „DNS ellenőrzése” nem megy át, és a domain nem kap HTTPS-tanúsítványt. A felület minden olyan rekordnál kiírja a „DNS only” szöveget, amelyen van proxykapcsoló.",
    },
    {
      type: "note",
      text: `Az aldomain a legegyszerűbb. A legtöbb szolgáltatónál a gyökérdomain nem kaphat CNAME rekordot, ezért A rekordot használ. Az ALIAS, az ANAME vagy a CNAME flattening a gyökérdomainen, ${PROXY_HOST} címre mutatva, szintén működik. A bolt a saját domainedet (example.com) vagy annak egy aldomainjét (shop.example.com) használhatja, mélyebbet nem, például a.shop.example.com.`,
    },
    { type: "heading", text: "Mennyi ideig tart" },
    {
      type: "p",
      text: "A legtöbb szolgáltató néhány perc alatt közzéteszi az új rekordokat, egyesek néhány óra alatt, ritkán akár 48 óráig is eltarthat. A „DNS ellenőrzése” minden alkalommal újra ellenőrzi a rekordokat, így ha egy teszt még nem megy át, kattints rá később. A módosított rekord a régi TTL-je erejéig maradhat a gyorsítótárban, ezért a beállítás idejére a 300 másodperces TTL segít.",
    },
    { type: "heading", text: "Csomagok és csapat" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "A saját domain minden csomagban működik."
        : "A saját domain a Pro és a Network csomagban érhető el. Ha a bolt tulajdonosa visszavált Free csomagra, a domain nem nyitja meg többé a boltot, de elmentve marad, és újra működik, amint a tulajdonosnak Pro vagy Network csomagja van.",
    },
    { type: "p", text: "Csak a bolt tulajdonosa adhat hozzá, csatlakoztathat, ellenőrizhet vagy törölhet domaint. A bejelentkezés, a felület és a jogi dokumentumok mindig magán a quickshopon nyílnak meg." },
    { type: "heading", text: "A domain eltávolítása" },
    { type: "p", text: "Kattints a „Eltávolítás” gombra a „Beállítások” oldalon. A bolt azonnal megszűnik ezen a domainen működni; utána töröld a rekordokat a DNS-szolgáltatódnál." },
    { type: "heading", text: "Hibaelhárítás" },
    {
      type: "table",
      columns: ["Amit látsz", "Megoldás"],
      rows: [
        ["„Not pointing to quickshop yet: No CNAME record / No A record”", "A rekord hiányzik, vagy még nem jelent meg. Ellenőrizd a nevét, és várj néhány percet."],
        ["„Cloudflare proxyn keresztül”", "A rekord „Proxied” (narancssárga felhő) beállítású. A Cloudflare-ben szerkeszd, és állítsd a „Proxy status” értékét „DNS only” (szürke felhő) értékre."],
        ["„Máshová mutat”", "A CNAME vagy A rekord más értékre mutat. Írd át a felületen látható értékre."],
        ["„Egy másik rekord útban van”", "Egy további A vagy AAAA (IPv6) rekord máshová mutat, így a látogatók egy része nem jut el a boltba. Töröld az üzenetben megjelölt rekordot."],
        ["„A tulajdonjogi TXT még nem található”", "Hozd létre a TXT rekordot a felületen látható névvel és értékkel, majd várj néhány percet."],
        ["„A tulajdonjogi TXT másik értéket tartalmaz”", "Másold át újra az értéket a felületről, idézőjelek és szóközök nélkül."],
        [
          "„Ez a domain egy másik quickshop bolthoz van kötve”",
          "Valaki korábban hozzáadta. Ha a domain a tiéd, add hozzá a megjelenített TXT rekordot, törölj minden más, azonos nevű quickshop-verify= TXT-rekordot, várj néhány percet, és add hozzá újra a domaint: átkerül a te boltodhoz.",
        ],
        ["„A gyökérdomainek még nem érhetők el”", "Használj aldomaint, például shop.example.com címet."],
        [
          "Tanúsítvány- vagy adatvédelmi figyelmeztetés a böngészőben",
          "Várj egy percet, és frissítsd az oldalt; a tanúsítvány az első látogatáskor készül el. Ha a figyelmeztetés marad, kattints a „DNS ellenőrzése” gombra: a domain állapotának „Live”-nak kell lennie.",
        ],
        ["Sima „Nem található” oldal a domainen", "A domain állapota nem „Live”: még nincs ellenőrizve, a bolt még nincs megnyitva, vagy a tulajdonosnak nincs Pro vagy Network csomagja."],
      ],
    },
  ],
};

export const DOCS_HU = [
  {
    section: "Első lépések",
    slug: "introduction",
    title: "Bevezetés",
    summary: "Mi a quickshop, és hogyan működik az értékesítés.",
    blocks: [
      {
        type: "p",
        text: "A quickshop segítségével tárgyakat adhatsz el a játékszervereden - rangokat, kulcsokat, kiteket és bármi mást -, és automatikusan kézbesíti őket abban a pillanatban, amikor a játékos fizet. Jelenleg a Minecraft Java Edition szerverek támogatottak: Spigot és Paper 1.8.8-tól, Folia 1.20.1-től, valamint a BungeeCord, Waterfall és Velocity hálózatok. További játékok később jönnek. A részletek a [Támogatott platformok](#platforms) cikkben vannak.",
      },
      {
        type: "p",
        text: "Az egész három részből áll. A felületen boltokat, termékeket és fizetéseket hozol létre. A bolt oldalán a játékosok vásárolnak. A szervereden futó quickshop plugin átveszi a kifizetett rendeléseket, és lefuttatja a hozzájuk tartozó parancsokat a konzolban.",
      },
      {
        type: "p",
        text: "A pénz nálad marad. A fizetések a saját Stripe-fiókodon keresztül jönnek létre, a quickshop soha nem tartja az egyenlegedet, a Stripe pedig a szokásos ütemezése szerint utalja ki az összeget a bankszámládra. Kezdd ingyen, és válts Pro vagy Network csomagra, amikor jól jön az alacsonyabb jutalék vagy a több bolt.",
      },
      {
        type: "note",
        text: "Szükséged lesz egy Discord-fiókra a bejelentkezéshez, egy Stripe-fiókra, amely az országodban fizetést fogadhat, és egy Minecraft-szerverre, amelyre pluginokat telepíthetsz. A felület magyarul is elérhető; a gombok nevét itt idézőjelben adjuk meg.",
      },
      {
        type: "p",
        text: "Most kezdesz? Olvasd el sorban a [Bolt létrehozása](#create-a-shop), a [Stripe csatlakoztatása](#connect-stripe) és az [Indulás előtti ellenőrzőlista](#go-live) cikkeket. A [Hibaelhárítás](#troubleshooting) összegyűjti a leggyakoribb üzeneteket, és megmondja, mit tegyél velük.",
      },
    ],
  },
  {
    section: "Első lépések",
    slug: "create-a-shop",
    title: "Bolt létrehozása",
    summary: "Az első boltodat egy perc alatt megnyithatod.",
    blocks: [
      { type: "p", text: "Jelentkezz be Discorddal, nyisd meg a felületet, és kattints a „Új bolt” gombra. A varázsló öt dolgot kérdez, mellette pedig élő előnézetet mutat a boltról:" },
      {
        type: "table",
        columns: ["Lépés", "Mit válassz"],
        rows: [
          ["„Name”", `A bolt fejlécében látható név, legfeljebb ${MAX_SHOP_NAME} karakter.`],
          ["„Játék”", "Minecraft. További játékok később jönnek."],
          ["„Pénznem”", "A pénznem, amelyben a játékosok fizetnek. Ebben adod meg a termékek árát, és ebben terhel a Stripe. Lásd: [Pénznemek és nyelvek](#currencies-languages)."],
          [
            "„Nyelv”",
            "A bolt, a kosár, az üzenetek és a Stripe-fizetés nyelve. Alapértelmezés szerint a böngésződ nyelve, a PLN vagy JPY típusú pénznem kiválasztása pedig a hozzá illő nyelvet javasolja, amíg te magad nem választasz.",
          ],
          ["„Összegzés”", "Nézd át az egészet, és kattints a „Bolt létrehozása” gombra. Az „Szerkesztés” bármelyik lépéshez visszavisz."],
        ],
      },
      { type: "p", text: "A nevet, a pénznemet és a nyelvet később a bolt „Beállítások” oldalán módosíthatod." },
      { type: "heading", text: "A létrehozás után" },
      {
        type: "p",
        text: "A bolt oldalára kerülsz. Itt látod az összbevételt, az értékesítési grafikont, az elmúlt 24 óra, 7 és 30 nap bevételét, valamint a „Kezelés” rácsot: „Termékek”, „Szerver-üzemmódok”, „Kedvezménykódok”, „Utalványok”, „Rendelések”, „Csapat”, „MOTD” és „Beállítások”. Az „Szerkesztés” megnyitja a beállításokat, a „Megtekintés” pedig új lapon megnyitja a bolt oldalát.",
      },
      {
        type: "note",
        text: "Az új bolt még nincs megnyitva. Az oldala „not found” választ ad, a fizetést pedig elutasítja, amíg nem telepítesz témát. Ide vezet a „Válassz témát” sáv. Lásd: [Indulás előtti ellenőrzőlista](#go-live).",
      },
      { type: "heading", text: "Hány bolt lehet" },
      {
        type: "p",
        text: `A Free csomag ${SHOP_LIMIT} saját boltot tartalmaz, a Pro legfeljebb ${PRO_LIMITS.shops} boltot, a Network csomagnak pedig nincs csomagkorlátja, méltányos használat mellett. A boltok, amelyeket mások osztottak meg veled, nem számítanak bele. Általában egy boltot hoznak létre szerverenként vagy hálózatonként. A meglévő boltjaid kisebb csomagra váltás után is működnek; csak újat nem nyithatsz.`,
      },
      {
        type: "p",
        text: "Ha a quickshop kéri az aktuális dokumentumok elfogadását, olvasd el a felsorolt dokumentumokat, jelöld be a négyzetet, és folytasd. A böngészés, az adatexport és a fiók törlése ezt soha nem igényli.",
      },
    ],
  },
  {
    section: "Első lépések",
    slug: "connect-stripe",
    title: "Stripe csatlakoztatása",
    summary: "Állítsd be a fizetéseket, mielőtt eladni kezdesz.",
    blocks: [
      {
        type: "p",
        text: "Nyisd meg a „Pénztárca” menüpontot a felület menüjében, és kattints a „Stripe összekötése” gombra. A Stripe a saját oldalain elkéri a cég és a bankszámla adatait, majd visszairányít. Enélkül nem tudsz eladni, mert a fizetések közvetlenül a te fiókodba érkeznek.",
      },
      {
        type: "table",
        columns: ["Állapot", "Mit jelent"],
        rows: [
          ["„Nincs összekötve”", "Még nincs Stripe-fiókod. Kattints a „Stripe összekötése” gombra."],
          ["„A beállítás nincs befejezve”", "A Stripe-nak még adatokra van szüksége. Kattints a „Stripe-beállítás befejezése” gombra; az oldal megmutatja, hány tételre vár a Stripe."],
          [
            "„Ellenőrzés alatt”",
            "Az adatok elküldve, a Stripe ellenőrzi őket. Ez általában legfeljebb egy napig tart, és nincs teendőd. A tesztmódú fiók itt maradhat, amíg át nem váltod éles módra.",
          ],
          ["„Összekötve”", "Eladhatsz. Az oldal megmutatja az országodat és a kifizetések pénznemét."],
        ],
      },
      {
        type: "p",
        text: "Az állapot alatti lista követi a „Cégadatok elküldve”, a „Kártyás fizetések bekapcsolva” és a „Kifizetések a bankszámládra bekapcsolva” lépést. A „Stripe vezérlőpult” megnyitja a Stripe-fiókodat, ahol a fizetéseket, visszatérítéseket, vitákat és kifizetéseket látod. A csatlakoztatás után az alatta lévő „SZÁMLÁK A VÁSÁRLÓKNAK” kapcsoló bekapcsolja a Stripe-számlákat az eladásaidhoz (lásd: [Számlák és visszaigazolások](#invoices)).",
      },
      {
        type: "note",
        text: "A quickshop soha nem lát kártyaadatokat és Stripe API-kulcsokat. Egy Stripe-fiók az összes boltodat kiszolgálja. Azok a boltok, amelyeket csak csapattagként segítesz vezetni, a tulajdonosuk Stripe-fiókjára fogadják a fizetéseket, nem a tiédre.",
      },
    ],
  },
  {
    section: "Első lépések",
    slug: "go-live",
    title: "Indulás előtti ellenőrzőlista",
    summary: "Minden, amire a boltnak szüksége van, mielőtt a játékosok vásárolni kezdenek.",
    blocks: [
      {
        type: "steps",
        items: [
          "A „Pénztárca” oldalon a Stripe állapota „Összekötve”.",
          "A boltnak van témája. Nyisd meg a „Témák” oldalt, válassz témát, és telepítsd a boltra - ez nyitja meg a boltot.",
          "Van legalább egy termék parancsokkal és bekapcsolt „Megjelenítés a boltban” beállítással.",
          "A plugin telepítve van, a bolt azonosítója és az API-kulcs a konfigurációjában van, a /quickshop test pedig azt válaszolja: „Connected to the API successfully.”",
          "A bolt „Beállítások” oldala a „A SZERVERED ÖSSZEKÖTÉSE” részben „Plugin csatlakozva” állapotot mutat.",
          "Próbálj ki egy kézbesítést: generálj egy utalványt, váltsd be a bolt oldalán a saját játékosneveddel, és nézd, ahogy lefutnak a parancsok. Semmibe sem kerül, az „Rendelések” között pedig ingyenes rendelésként jelenik meg.",
        ],
      },
      {
        type: "p",
        text: "Utána oszd meg a bolt oldalán a „Megtekintés” gomb linkjét: https://quickshop.kotelek.dev/shop/<a boltod azonosítója>. A linkelőnézetek Discordon és máshol a logódat és a bolt nevét mutatják.",
      },
    ],
  },

  {
    section: "A te boltod",
    slug: "shop-settings",
    title: "Bolt beállításai",
    summary: "A „Beállítások” oldal minden opciója.",
    blocks: [
      {
        type: "p",
        text: "Nyisd meg a boltot, és kattints a „Beállítások” (vagy az „Szerkesztés”) gombra. A módosítások a képernyő alján lévő sávban gyűlnek: a „Módosítások mentése” (vagy Ctrl+S / Cmd+S) elmenti őket, a „Elvetés” elveti őket, ha pedig mentetlen módosításokkal hagyod el az oldalt, rákérdez.",
      },
      {
        type: "table",
        columns: ["Opció", "Mit csinál", "Korlátok"],
        rows: [
          ["„Bolt neve”", "Látható a bolt fejlécében és a linkelőnézetekben.", `Legfeljebb ${MAX_SHOP_NAME} karakter.`],
          ["„Logó”", "Látható a bolt fejlécében és a linkelőnézetekben.", "PNG, JPG, WEBP vagy GIF, legfeljebb 2 MB."],
          ["„Pénznem”", "A pénznem, amelyben a játékosok fizetnek. Az új mentése átszámolja az összes termék árát, a részletek lent.", `A ${CURRENCIES.length} támogatott pénznem egyike.`],
          [
            "„Bolt nyelve”",
            "Ezen a nyelven látja a játékos a boltot, a kosarat és a Stripe-fizetést. A termékek nevei és leírásai úgy maradnak, ahogy megírod őket.",
            `A ${LOCALES.length} támogatott nyelv egyike.`,
          ],
          [
            "„Hálózati cím”",
            "A nyilvános cím, amelyre a játékosok belépnek, például play.example.net. A bolt ekkor mutatja az élő játékosszámot és az „IP másolása” gombot. Hagyd üresen, ha mindkettőt el akarod rejteni.",
            `Legfeljebb ${MAX_NETWORK_ADDRESS} karakter.`,
          ],
        ],
      },
      { type: "heading", text: "Pénznem váltása" },
      {
        type: "p",
        text: "Az új pénznem mentése megerősítést kér, majd a mai árfolyamon átszámolja az összes termék árát és az eredeti (áthúzott) árakat, kerekítve a legkisebb váltópénzre (JPY esetén egész jenre). A játékosok azonnal az új árakat látják. A korábbi rendelések megtartják a saját pénznemüket. A százalékos promóciós kódok nem igényelnek módosítást. Az opciók árai, a fix akciós árak, a fix összegű kódok, a minimális kosárértékek és a havi cél is átszámításra kerülnek.",
      },
      {
        type: "note",
        text: "Ha a mai árfolyamot nem sikerül lekérni, semmi nem kerül mentésre, a felület pedig ezt írja: „Today's exchange rate could not be loaded, so nothing was changed.” Próbáld újra néhány perc múlva.",
      },
      { type: "heading", text: "Téma" },
      {
        type: "p",
        text: "A „TÉMA” panel a telepített témát mutatja. Ha a témának egynél több színpalettája van, a tulajdonos itt válthat köztük, és a bolt azonnal az új színeket használja. A „Téma váltása” megnyitja a témaboltot, a „Megjelenés testreszabása” pedig a bolt Look oldalát. Lásd: [Témák](#themes) és [Look](#look).",
      },
      { type: "heading", text: "A szervered csatlakoztatása" },
      {
        type: "p",
        text: "Ez a rész végigvezet a plugin beállításán: „Kulcs létrehozása ehhez a bolthoz”, „Azonosító másolása”, mindkét érték beillesztése a plugin konfigurációjába, és a /quickshop test parancs. Az alatta lévő állapot megváltozik, amikor a plugin csatlakozik a quickshophoz. Lásd: [A plugin telepítése](#install-plugin).",
      },
      { type: "heading", text: "A bolt törlése" },
      {
        type: "p",
        text: "A „VESZÉLYZÓNA” csak a tulajdonosnak látszik. A „Bolt törlése” véglegesen törli a boltot a termékekkel, szervermódokkal, promóciós kódokkal, utalványokkal, rendelésekkel és feltöltött képekkel együtt. Ha meg akarod tartani a rendelési előzményeket, előbb használd a „Adataid lekérése” gombot az „Fiók” oldalon. A törlést elutasítja a rendszer, ha:",
      },
      {
        type: "list",
        items: [
          "egy rendelésnél nyitott vita van a Stripe-nál - várd meg, amíg a Stripe lezárja;",
          "az elmúlt 120 nap egy rendelése, fizetős vagy ingyenes, sem kézbesítve, sem visszatérítve nincs - előbb kézbesítsd, jelöld kézbesítettnek, vagy térítsd vissza;",
          "egy Stripe-fizetés ebben a boltban még nyitott, vagy halasztott fizetésre vár, például banki átutalásra - várd meg, amíg kifizetik, vagy lejár (a fizetések körülbelül 30 perc után járnak le).",
        ],
      },
    ],
  },
  {
    section: "A te boltod",
    slug: "currencies-languages",
    title: "Pénznemek és nyelvek",
    summary: "Miben fizetnek a játékosok, és milyen nyelven olvasnak.",
    blocks: [
      { type: "heading", text: "Pénznemek" },
      {
        type: "p",
        text: `A boltnak egy pénzneme van: ${CURRENCY_LIST}. A játékosok mindig ebben fizetnek - a boltban nincs pénznemváltó. Ha eltér a kifizetéseid pénznemétől, a Stripe átváltja.`,
      },
      {
        type: "p",
        text: "Minden fizetős rendelésnek a promóciós kódok után legalább el kell érnie a Stripe adott pénznemre vonatkozó minimumát. A kosár mutatja a minimumot, amíg az összeg alatta van, a fizetés pedig „A minimális rendelési érték ...” üzenettel válaszol az összeggel. Az ingyenes rendelésnek (100%-os kód vagy utalvány) nincs minimuma. Egy termék ára a táblázatban szereplő tartományokba esik.",
      },
      {
        type: "table",
        columns: ["Pénznem", "Legkisebb fizetős rendelés", "Egy termék ára"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "A JPY-nek nincsenek törtrészei: az árak egész jenben értendők.",
          "Ha a Stripe-kifizetéseidet más pénznemben kapod, a Stripe átszámolja az összeget, és annak is el kell érnie az adott pénznem minimumát (például 2.00 PLN vagy 15.00 CZK). Túl kicsi összegnél ez az üzenet jelenik meg: „Ez a rendelés kisebb a legkisebb fizetésnél, amelyet ez a bolt elfogadhat. Adj hozzá több terméket.” A kifizetési pénznemben megadott árakkal ez elkerülhető.",
        ],
      },
      { type: "heading", text: "Nyelvek" },
      { type: "p", text: `A bolt a „Beállítások” oldalon beállított nyelven szól: ${LANGUAGE_LIST}. A játékosok nem tudják megváltoztatni.` },
      {
        type: "p",
        text: "Le van fordítva: a gombok, a kosár, az üzenetek és a hibák, valamint a Stripe fizetési oldala (ukránnál a Stripe maga választ nyelvet). Nincs lefordítva: minden, amit te magad írsz be (a bolt neve, a termékek, a szervermódok, a MOTD), a visszaigazoló e-mailek és a linkelőnézetek. A jogi dokumentumok angolul és lengyelül léteznek; a többi nyelv az angol változatra mutat.",
      },
    ],
  },
  {
    section: "A te boltod",
    slug: "team",
    title: "Hívj meg embereket a boltba",
    summary: "Engedd, hogy a csapatod kezelje a boltot, anélkül hogy megosztanád a bejelentkezésedet.",
    blocks: [
      {
        type: "p",
        text: `Nyisd meg a boltot, és kattints a „Csapat” menüpontra (a bolt menüjében vagy a „Kezelés” rácsban), ha valakit meg akarsz hívni segíteni. E-mail-címmel vagy Discord-felhasználónévvel hívhatsz meg - azzal a @-os névvel, amellyel bejelentkezik, nem a megjelenített névvel. A csapathelyek a bolttulajdonos csomagjától függenek: a Free csomagban nincs ilyen, a Pro csomagban boltonként legfeljebb ${PRO_LIMITS.teamMembers} fő, a Network csomagban ${NETWORK_LIMITS.teamMembers}, a függő meghívásokat is beleértve. Akik már a csapatban vannak, kisebb csomagra váltás után is maradnak.`,
      },
      {
        type: "steps",
        items: [
          "Nyisd meg a boltot, majd a „Csapat” oldalt.",
          "Írd be az e-mail-címet vagy a Discord-felhasználónevet, és kattints az „Meghívás” gombra.",
          "A meghívott e-mailben kap egy linket. Ha nincs cím, ahová e-mailt lehetne küldeni, a link a vágólapodra kerül, és te küldöd el. A „Függőben lévő meghívók” minden linket másoló gombbal mutat.",
          "A személy bejelentkezik Discorddal, és elfogadja a meghívást. A bolt ezután megjelenik a felületén „Megosztva veled” jelöléssel.",
        ],
      },
      {
        type: "p",
        text: "A meghívás csak arra a személyre érvényes, akit megjelöl: az e-mailes meghívás az ilyen e-mail-című Discord-fiókra, a név szerinti meghívás az ilyen Discord-felhasználónevű fiókra. 7 napig érvényes, felhasználásig vagy visszavonásig. Óránként legfeljebb 20 meghívást küldhetsz.",
      },
      {
        type: "p",
        text: "A Pro csomagban a csapat minden tagja az egész boltot kezeli: a termékeket, szervermódokat, promóciós kódokat, utalványokat, a MOTD-t, a rendeléseket és a visszatérítéseket. A Network csomagban mindenkinek szerepkört adsz, amely meghatározza, mit tehet, például az ügyfélszolgálatnak, amely a rendeléseket és a kézbesítéseket intézi, de a termékekhez nem nyúl. A csapattag által létrehozott API-kulcs ennél a boltnál is működik, így a saját szerverén is elindíthatja a plugint.",
      },
      {
        type: "note",
        text: "Csak te, a tulajdonos törölheted a boltot, módosíthatod a témáját, palettáját vagy Look beállításait, jelölheted kézzel kézbesítettnek a rendeléseket, valamint hívhatsz meg és távolíthatsz el embereket - a csomagod, a többi boltod és a Stripe-kifizetéseid a tieid maradnak. Ha valakit eltávolítasz a „Csapat” oldalon, a hozzáférése, a bolthoz tartozó API-kulcsaival együtt, azonnal megszűnik. A csapattag maga is elhagyhatja a boltot.",
      },
      { type: "heading", text: "Ha a meghívást elutasítják" },
      {
        type: "table",
        columns: ["Üzenet", "Mit tegyél"],
        rows: [
          ["„This invitation was sent to ...”", "A személy másik Discord-fiókkal van bejelentkezve. Jelentkezzen be a meghívottal."],
          ["„Sign out and sign in with Discord again ...”", "A quickshop nem tudta kiolvasni a jelenlegi Discord-felhasználónevét. Az újbóli bejelentkezés frissíti."],
          ["„Több fiók is egyezik ezzel a Discord-felhasználónévvel”", "Hívd meg a személyt e-mail-címmel."],
          ["„Ez a meghívó már nem érvényes”", "A meghívás lejárt, felhasználták vagy visszavonták. Küldj újat."],
        ],
      },
    ],
  },
  {
    section: "A te boltod",
    slug: "motd",
    title: "A nap üzenete (MOTD)",
    summary: "Hírek és linkek a bolt tetején.",
    blocks: [
      {
        type: "p",
        text: "Nyisd meg a boltot, és kattints a „MOTD” menüpontra. Kapcsold be a „Megjelenítés a boltomban” beállítást, töltsd ki a szükséges mezőket, és mentsd (Ctrl+S / Cmd+S). Az előnézet számítógépen és telefonon is megmutatja az üzenetet. Semmi nem jelenik meg, ha a kapcsoló ki van kapcsolva, vagy az összes mező üres.",
      },
      {
        type: "table",
        columns: ["Mező", "Mi ez", "Korlát"],
        rows: [
          ["„Kiemelés”", "Rövid sor a szalagon, hangnemmel: „Infó”, „Siker”, „Figyelmeztetés” vagy „Veszély”.", `${MOTD_LIMITS.highlight} karakter`],
          ["„Cím”", "Egysoros cím.", `${MOTD_LIMITS.title} karakter`],
          [
            "„ÜZENET”",
            "A fő szöveg. Támogatja a **félkövér**, a *dőlt*, a [felirat](https://example.com) formázást és a sortöréseket; minden más sima szövegként jelenik meg.",
            `${MOTD_LIMITS.body} karakter`,
          ],
          ["„ÉRTESÍTÉS”", "Kisebb megjegyzés, például a karbantartás időpontja. Támogatja a félkövér, a dőlt formázást és a linkeket.", `${MOTD_LIMITS.notice} karakter`],
          ["„Linkek”", "Gombok, például Discord vagy Szabályzat.", `Legfeljebb ${MOTD_LIMITS.links}, a feliratok legfeljebb ${MOTD_LIMITS.linkLabel} karakteresek`],
        ],
      },
      { type: "note", text: "Csak a https:// linkek elfogadottak, a címben felhasználónév és jelszó nélkül. Hogy a MOTD hol jelenik meg az oldalon, a témától függ." },
    ],
  },

  {
    section: "Értékesítés",
    slug: "add-products",
    title: "Termékek hozzáadása",
    summary: "Hozd létre azokat a tárgyakat, amelyeket a játékosok megvehetnek.",
    blocks: [
      { type: "p", text: `A boltban nyisd meg a „Termékek” oldalt, és kattints az „Termék hozzáadása” gombra. Egy termékhez név, ár és általában az őt kézbesítő parancsok kellenek. A Free boltonként legfeljebb ${FREE_LIMITS.activeProductsPerShop} terméket mutat, a Pro legfeljebb ${PRO_LIMITS.activeProductsPerShop} terméket; a Networkben nincs csomagkorlát. A rejtett termékek nem számítanak.` },
      {
        type: "table",
        columns: ["Mező", "Mit csinál", "Korlátok"],
        rows: [
          ["„Name”", "Ezt látja a játékos, pl. „VIP rang”.", `Kötelező, legfeljebb ${PRODUCT_LIMITS.name} karakter.`],
          ["„Leírás”", "A bolt a név alatt jeleníti meg. A sortörések megmaradnak.", `Nem kötelező, legfeljebb ${PRODUCT_LIMITS.description} karakter.`],
          ["„Termékkép”", "A bolt oldalán a termék mellett látható.", "Nem kötelező. PNG, JPG, WEBP vagy GIF, legfeljebb 2 MB."],
          [
            "„Szerver-üzemmód”",
            "Akkor jelenik meg, ha a boltnak vannak szervermódjai. A rendelések az adott mód szerverére kerülnek. Alapértelmezés: „Nincs megadott üzemmód, a Mind alatt látszik”.",
            "Lásd: [Szerver- és hálózatmódok](#server-modes).",
          ],
          ["„Parancsok”", "A konzolparancsok, amelyek kézbesítik a vásárlást. Lásd: [Parancsok és változók](#commands).", `Legfeljebb ${PRODUCT_LIMITS.commands} parancs, összesen ${PRODUCT_LIMITS.action} karakter.`],
          [
            "„Ár”",
            "Egy darab ára a bolt pénznemében. A tizedeseket ponttal válaszd el, pl. 9.99; a JPY egész jent fogad el. Az űrlap figyelmeztet, ha egy darab kevesebbe kerül a legkisebb fizetős rendelésnél.",
            "A legkisebb egységtől nagyjából 100 000 amerikai dollárnak megfelelő összegig a te pénznemedben, lásd: [Pénznemek és nyelvek](#currencies-languages).",
          ],
          ["„Eredeti ár”", "Akció esetén az ár mellett áthúzva jelenik meg.", "Nem kötelező, magasabbnak kell lennie az árnál."],
          [
            "„Rendelésenkénti korlát”",
            "Ebből a termékből legfeljebb ennyi darab lehet egy rendelésben. Írj be 1-et azokhoz a rangokhoz, amelyekből a játékosnak csak egy kell.",
            `Nem kötelező, 1 és ${PRODUCT_LIMITS.maxPerOrder} között. Üresen hagyva 64 engedélyezett.`,
          ],
          ["„Megjelenítés a boltban”", "Kikapcsolva elrejti a terméket: a játékosok nem láthatják és nem vehetik meg, de az utalványai továbbra is működnek.", "Alapértelmezés szerint bekapcsolva."],
        ],
      },
      { type: "p", text: "Parancs nélküli termék is eladható, de a kézbesítése nem csinál semmit a szerveren - ezt csak olyan dolgokhoz használd, amelyeket te magad adsz át." },
      { type: "heading", text: "Termékek kezelése" },
      {
        type: "list",
        items: [
          "A „Termékek” oldal minden terméket mutat az árral, az akciós árral, az első paranccsal, valamint a „Rejtett” és „Max” (rendelésenkénti korlát) jelölésekkel. A keresés név vagy parancs alapján talál terméket.",
          "Az „Szerkesztés” megnyitja az űrlapot. Az űrlap tetején a „Duplikálás” kitöltött mezőkkel megnyit egy másolatot, a névhez hozzáfűzve a „ (másolat)” szöveget; a másolat csak mentés után jön létre.",
          "Az árváltozás azonnal a boltba kerül. Az a játékos, akinek már a kosarában van a tárgy, az új árat fizeti a Stripe oldalán.",
          "A termék elrejtése vagy törlése azonnal levonja az eladásból. Az a játékos, akinek a kosarában volt, ezt látja: „Már nem elérhető, eltávolítottuk a kosaradból”, és a többit kifizetheti.",
          "A termék törlése az utalványait is törli. A leadott rendelések megmaradnak, a nem kézbesítettek pedig továbbra is azokkal a parancsokkal lesznek kézbesítve, amelyekkel megvásárolták őket.",
        ],
      },
    ],
  },
  {
    section: "Értékesítés",
    slug: "import",
    title: "Import Tebexből vagy CraftingStore-ból",
    summary: "Vidd át a kategóriákat és csomagokat néhány perc alatt.",
    blocks: [
      {
        type: "p",
        text: "Tebexből vagy CraftingStore-ból költözöl? Nyisd meg a bolt „Termékek” oldalát, és kattints az „Importálás” gombra. A quickshop a kulcsoddal kiolvassa a katalógusodat, megmutatja, mit talált, és a kiválasztott csomagokat rejtett termékekként átmásolja a boltba.",
      },
      {
        type: "steps",
        items: [
          "Válaszd a Tebexet vagy a CraftingStore-t, és illeszd be a kulcsot. A Tebexben ez a „Public token” a készítői felületen, a „Developers”, „API keys” részben. A CraftingStore-ban az egyik szervered tokenje, a felületén a „Servers” részben.",
          "Kattints a „Csomagok betöltése” gombra. A lista minden csomag nevét, árát, leírását és képét mutatja, kategóriák szerint csoportosítva, azzal együtt, amit a quickshop nem tud átmásolni.",
          "Jelöld ki a kívánt csomagokat, és kattints az „Importálás” gombra. Azok a csomagok, amelyeknek a neve megegyezik egy már a boltban lévő termék nevével, alapból ki vannak jelölés nélkül.",
          "A következő oldal megmutatja, mire van még szüksége az egyes termékeknek. Nyisd meg mindegyiket, add hozzá a parancsokat, ellenőrizd az árat, és kapcsold be a „Megjelenítés a boltban” beállítást.",
        ],
      },
      { type: "heading", text: "Mi másolódik át" },
      {
        type: "table",
        columns: ["A régi boltban", "A quickshopban"],
        rows: [
          ["A csomag neve", `A termék neve, legfeljebb ${PRODUCT_LIMITS.name} karakter.`],
          ["Ár", "Ugyanaz a szám. Nem számolódik át, ha a régi bolt másik pénznemet használt, ezért ellenőrizd."],
          ["Leírás", `Sima szöveg formázás nélkül (a sortörések és a felsorolások megmaradnak), legfeljebb ${PRODUCT_LIMITS.description} karakter.`],
          ["Kép", "A quickshopba másolódik, ha a Tebex vagy a CraftingStore saját magánál tárolja, és PNG, JPG, WEBP vagy GIF, legfeljebb 2 MB."],
          [
            "Kategória",
            "Ugyanolyan nevű szervermód (legfeljebb 40 karakter), belső cím nélkül, így bármelyik szerver kézbesítheti. Az alkategóriából „Kategória / Alkategória” mód lesz, a már létező, azonos nevű módot pedig újra felhasználja. A boltnak legfeljebb 30 módja lehet; az e fölötti termékek mód nélkül kerülnek be. Kapcsold ki ezt az opciót, ha módok nélkül akarsz importálni.",
          ],
          ["Kikapcsolt mennyiség (Tebex)", "A rendelésenkénti korlát 1."],
        ],
      },
      { type: "heading", text: "Amit kézzel pótolsz" },
      {
        type: "list",
        items: [
          "Parancsok. Sem a Tebex, sem a CraftingStore nem adja ki a csomagok parancsait más alkalmazásoknak, így minden termék parancsok nélkül érkezik. Lásd: [Parancsok és változók](#commands); a vásárló játékosneve {player}.",
          "Előfizetések. A quickshop egyszeri vásárlásokat értékesít, ezért a Tebexben csak előfizetéssel elérhető csomagok nem importálódnak; a mindkét módon értékesített csomagok egyszeri vásárlásként érkeznek.",
          "Az ingyenes csomagok, az ár nélküli csomagok és a boltod tartományán kívüli árak nem importálódnak. Az ingyenes tárgyakat utalvánnyal vagy 100%-os promóciós kóddal oszd szét.",
          "A beállítások, változók, játékosonkénti korlátok, akciók és kedvezmények nem másolódnak.",
          "A máshol tárolt képek nem másolódnak. Tölts fel újat a termékűrlapon.",
          "A Tebex dinamikus kategóriáinak csomagjai, amelyeket a Tebex nem mutat más alkalmazásoknak.",
        ],
      },
      {
        type: "note",
        text: `A kulcs csak ehhez az importhoz kell. A quickshop nem menti és nem naplózza, és semmit nem módosít a régi boltodban. Az importált termékek rejtettek, amíg be nem kapcsolod a „Megjelenítés a boltban” beállítást, így a játékosok soha nem látnak parancs nélküli terméket. Importonként legfeljebb ${MAX_IMPORT_PACKAGES} csomag.`,
      },
    ],
  },
  {
    section: "Értékesítés",
    slug: "commands",
    title: "Parancsok és változók",
    summary: "Mi fut le a szerveren, amikor a rendelés kézbesítése megtörténik.",
    blocks: [
      {
        type: "p",
        text: `Egy terméknek legfeljebb ${PRODUCT_LIMITS.commands} konzolparancsa lehet. Fentről lefelé futnak le a szerver konzolján, minden megvásárolt darabra egyszer: egy 3 ládakulcsot tartalmazó kosár a kulcsparancsot 3-szor futtatja le. Hagyd el az elején lévő perjelet - a szerkesztő megjelöli, és felajánlja az eltávolítását.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Változók" },
      { type: "p", text: "Írj be egy { jelet a parancsba, vagy nyisd meg a „Változók” menüt, és szúrj be egy változót. Minden parancs alatt a szerkesztő megmutatja, hogyan fut le példaértékekkel." },
      {
        type: "table",
        columns: ["Változó", "Erre cserélődik", "Példa"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_HU[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "A {player} értékét a szervereden futó plugin tölti ki; a {{player}} és a %player% is működik. A többit a quickshop tölti ki a rendelés leadásakor, így a plugin minden verziójával működnek. A {price} két tizedesjegyes (JPY esetén egy sem). Minden más kapcsos zárójelben pontosan úgy kerül elküldésre, ahogy beírod, és a szerkesztő erre figyelmeztet.",
      },
      { type: "heading", text: "Sablonok" },
      {
        type: "p",
        text: "A sablonok („Előre elkészítettek”) beszúrnak egy kész parancsot, a kijelölt résszel, amelyet általában módosítasz, így elég gépelni kezdened. A mellettük megadott pluginra van szükség a szervereden. A nevek ugyanazok, mint a felületen.",
      },
      {
        type: "table",
        columns: ["Sablon", "Plugin", "Parancs"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Billentyűparancsok a szerkesztőben" },
      {
        type: "list",
        items: [
          "Az Enter új parancsot ad hozzá lent, és a kurzornál kettéosztja a sort. A Backspace üres parancsnál törli azt.",
          "Az Alt+felfelé nyíl és az Alt+lefelé nyíl mozgatja a parancsot; a nyíl gombok ugyanezt teszik.",
          "Több sor beillesztése soronként egy parancsot hoz létre.",
          "A Ctrl+Enter vagy a Cmd+Enter menti a terméket.",
          "A tabulátorokat és más vezérlőkaraktereket elutasítja.",
        ],
      },
      { type: "note", text: "A parancsok a rendelés leadásakor másolódnak minden rendeléshez. A termék későbbi szerkesztése nem módosítja a már kézbesítésre váró rendeléseket." },
    ],
  },
  {
    section: "Értékesítés",
    slug: "promo-codes",
    title: "Promóciós kódok",
    summary: "Adj kedvezményt kódokkal.",
    blocks: [
      { type: "p", text: "A boltban nyisd meg a „Kedvezménykódok” oldalt. Töltsd ki a „Kód”, a „Kedvezmény %” és, ha akarod, a „Max. használat” mezőt, majd hozd létre a kódot. Azonnal működik a boltban." },
      {
        type: "table",
        columns: ["Mező", "Szabályok"],
        rows: [
          ["„Kód”", `Legfeljebb ${MAX_CODE_LENGTH} karakter, szóköz nélkül, a boltban egyedi. Nagybetűkkel mentődik; a játékosok tetszőleges kis- és nagybetűkkel beírhatják.`],
          ["„Kedvezmény %”", "Egész szám 1 és 100 között."],
          ["„Max. használat”", `Üresen korlátlan, különben 1 és ${MAX_USES} között. A felhasználás akkor számít, amikor elindul a kóddal a fizetés, és visszakerül, ha ez a fizetés kifizetetlenül lejár.`],
        ],
      },
      {
        type: "p",
        text: "Minden kódnak „Aktív” vagy „Elfogyott” állapota és kihasználtságjelzője van. Az „Szerkesztés” módosítja a kedvezményt és a felhasználási korlátot; a törlés azonnal kikapcsolja a kódot. Egy kódnak lehet lejárati dátuma; ha nincs, töröld a kódot, amikor az akció véget ér.",
      },
      { type: "heading", text: "Fizetésnél" },
      {
        type: "list",
        items: [
          "A játékosok a kosárban a „Promóciós kód (nem kötelező)” mezőbe írják be a kódot. A kedvezmény a Stripe fizetési oldalán jelenik meg.",
          "A százalék a kosár minden termékéből levonódik, darabonként kerekítve. Pro és Network csomagban egy kód fix összeget is levonhat, vagy vonatkozhat csak bizonyos termékekre vagy kategóriákra.",
          "A 100%-os kód ingyenessé teszi a rendelést: kihagyja a Stripe-ot, nincs minimuma, és azonnal kézbesítésre kerül.",
          "Minden más esetben a kedvezményes összegnek is el kell érnie a pénznemed legkisebb fizetős rendelését.",
        ],
      },
      { type: "heading", text: "Felhasználási korláttal rendelkező kódok" },
      {
        type: "p",
        text: "Amikor egy játékos kóddal indít fizetést, egy felhasználás körülbelül 30 percig félre van téve neki, így a kód soha nem használódik el többször, mint amennyit a korlát enged. Az elhagyott fizetés visszaadja a felhasználást, amikor a Stripe lejáratja. Korlátos kódnál egy vásárló, akit a hálózati címe alapján ismer fel a rendszer, félóránként egy fizetést indíthat ezzel a kóddal (kettőt azoknál a kódoknál, amelyeknek legalább 20 felhasználásuk van), kifizetve vagy sem; a következő próbálkozás ezt látja: „Ezzel a kóddal már van egy nyitott fizetésed. Fejezd be, vagy próbáld újra később.” A korlátos kóddal történő fizetéseknél csak azonnal megerősített módszerek érhetők el, olyan átutalások vagy utalványok nélkül, amelyek elszámolása több napig tart.",
      },
      { type: "note", text: "Ezért egy 1 felhasználású kód legfeljebb fél óráig tűnhet elhasználtnak, ha valaki a Stripe oldalán ül, és nem fizet." },
    ],
  },
  {
    section: "Értékesítés",
    slug: "vouchers",
    title: "Utalványok",
    summary: "Egyszer használatos kódok, amelyek ingyen adnak egy terméket.",
    blocks: [
      { type: "p", text: "Az utalvány egyszer használatos kód, amely ingyen ad egy darabot a termékből. Jól jön nyereményjátékokhoz, eseményekhez és a játékosok megsegítéséhez." },
      {
        type: "steps",
        items: [
          "A boltban nyisd meg a „Utalványok” oldalt. A boltnak legalább egy termékkel kell rendelkeznie.",
          "Válaszd ki a „Termék” és a „Hány darab” értéket, egyszerre legfeljebb 50-et, és kattints a „Generálás” gombra.",
          "Másold ki a kódot vagy az összes új kódot egyszerre, és oszd szét őket. A kódok így néznek ki: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "A játékosok a boltod oldalán váltják be őket: „Utalvány beváltása”, majd a kód és a játékbeli név. Fizetésre nincs szükség. A quickshop rögzít egy ingyenes rendelést, a plugin pedig úgy kézbesíti, mint bármelyik másikat, a termék parancsait egyszer lefuttatva.",
      },
      {
        type: "list",
        items: [
          "Minden kód egyszer működik. A lista „Kész” vagy „Beváltva” állapotot mutat, és hogy ki váltotta be; szűrhetsz „Mind”, „Be nem váltva” vagy „Beváltva” szerint.",
          "Az utalványok a rejtett termékekre is működnek, így a nyeremények a boltból kimaradhatnak.",
          "Az utalvány törlése azonnal kikapcsolja. A termék törlése a termék utalványait is törli.",
          "A boltnak nyitva kell lennie (témára van szüksége), hogy az utalványokat be lehessen váltani.",
        ],
      },
    ],
  },
  {
    section: "Értékesítés",
    slug: "storefront",
    title: "A boltod oldala",
    summary: "Mit lát és tesz a játékos a boltban.",
    blocks: [
      {
        type: "p",
        text: `A boltod a /shop/<a boltod azonosítója> címen működik${DOMAINS ? ", és működhet a saját domaineden is (lásd: [Saját domain](#custom-domain))" : ""}. Az elrendezés a témától függ. A szekciók: a szlogen, a szervercím a játékosok számával, a MOTD, a termékek (szervermódok szerinti navigációval, ha használod őket) és a top vásárlók.`,
      },
      { type: "heading", text: "Vásárlás" },
      {
        type: "steps",
        items: [
          "A játékos termékeket tesz a kosárba. A + gomb megáll az adott termék rendelésenkénti korlátjánál.",
          "A kosárban beírja a játékosnevét és, ha van, a promóciós kódot, majd rákattint a „Fizetés” gombra.",
          "A Stripe fizetési oldalán fizet, a bolt nyelvén és pénznemében, azokkal a [fizetési módokkal](#payment-methods), amelyeket a Stripe felkínál neki.",
          "A boltba visszatérve ezt látja: „A fizetés kész. A tételeidet a fizetés megerősítése után kapod meg a játékban.” A rendelés rögzül, amikor a Stripe megerősíti a fizetést, akkor is, ha a játékos bezárja a lapot, a quickshop pedig visszaigazoló e-mailt küld a vásárlónak a Stripe-visszaigazolás linkjével (és a számlával, ha az „SZÁMLÁK A VÁSÁRLÓKNAK” be van kapcsolva).",
          "A plugin a szervereden kézbesíti a vásárlást, általában néhány másodperc alatt. Lásd: [A kézbesítés működése](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "A játékosnévnek 3-16 betűből, számból vagy aláhúzásjelből kell állnia - mint a Java Edition nevek. A bolt ezt a fizetés vagy az utalvány beváltása előtt ellenőrzi, a bolt nyelvén; a szóközt vagy az elején pontot tartalmazó Bedrock-neveket elutasítja.",
          "Amíg a kosár összege kisebb a pénznemed legkisebb fizetős rendelésénél, a fizetési ablak jelzi ezt.",
          "Egy rendelésben legfeljebb 20 különböző termék és mindegyikből legfeljebb 64 darab lehet.",
          "A kosarat a játékos böngészője tárolja, így az oldal frissítése után is megmarad.",
          "Szervermódok használatakor egy kosárban különböző szervercímű módok termékei is lehetnek. A rendelés ilyenkor szerverenként egy részre oszlik, és minden szerver pluginja csak a saját részét adja ki, ezért minden backenden állítsd be a serverInternalIp értéket.",
          "A több napig megerősítésre váró fizetések, például a csoportos beszedési megbízások, akkor kerülnek kézbesítésre, amikor a Stripe megerősíti őket.",
        ],
      },
      { type: "heading", text: "Top vásárlók" },
      {
        type: "p",
        text: "A „Top vásárlók” szekció az öt játékost mutatja, akik a legtöbbet költötték a boltban, a skinjükkel és a bolt pénznemében számolt összegükkel. A visszatérített rendelések és a bolt által már nem használt pénznemben kifizetett rendelések nem számítanak bele. Hogy a szekció látható-e, a témától függ.",
      },
      { type: "heading", text: "Apró betűs rész" },
      {
        type: "p",
        text: "Minden bolt lábléce tartalmazza a „quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” mondatot (angolul, a Mojang által megkívánt szöveggel), valamint a felhasználási feltételekre, az adatvédelmi tájékoztatóra és a sütikre mutató linkeket. A fizetés gomb mellett a játékos megtudja, hogy tőled, a bolt tulajdonosától vásárol, a fizetést pedig a quickshop bonyolítja.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Értékesítés",
    slug: "themes",
    title: "Témák",
    summary: "Változtasd meg a boltod kinézetét.",
    blocks: [
      {
        type: "p",
        text: "Nyisd meg a „Témák” menüpontot a felület menüjében a témabolt böngészéséhez. Kereshetsz név, szerző, leírás vagy címke alapján, szűrhetsz „Mind”, „Ingyenes”, „Prémium”, „Használatban” vagy címke szerint, és rendezhetsz „Ajánlott”, „Név A-tól Z-ig” vagy „Legújabb verzió” szerint.",
      },
      {
        type: "p",
        text: "Nyiss meg egy témát a képernyőképek, az élő előnézet és az egymás melletti összehasonlítás („Összehasonlítás egymás mellett”) megtekintéséhez. Az „TELEPÍTÉS EGY BOLTRA” részben válaszd ki a boltot és, ha a témának van, a színpalettát, majd erősítsd meg. A bolt azonnal megváltozik; a termékek, rendelések és beállítások változatlanok maradnak.",
      },
      {
        type: "list",
        items: [
          "Az első téma telepítése megnyitja az új boltot a játékosoknak.",
          "Csak a bolt tulajdonosa telepíthet témát vagy válthat palettát. A csapattagok megnézhetik az előnézetet, de telepíteni nem tudnak.",
          `A paletta ugyanazon elrendezés másik színkészlete. A témának van egy alapértelmezett palettája és legfeljebb ${MAX_PALETTES} további. A palettát bármikor átváltod a bolt „Beállítások” oldalán.`,
          "A „Kivonva” jelölésű téma továbbra is működik ott, ahol telepítve van, de ha másikra váltasz, nem lehet visszatérni hozzá.",
        ],
      },
      { type: "heading", text: "Prémium témák" },
      {
        type: "p",
        text: "A témaboltban „Prémium” jelölésű témák, jelenleg a Forge, a Nebula, az Obsidian, a Prism és a Realm, a bolt tulajdonosának fiókján a Pro és a Network csomagban érhetők el, fizetve vagy adományozva.",
      },
      {
        type: "list",
        items: [
          "A Free fiókok megnyithatják őket, megnézhetik az élő előnézetet és összehasonlíthatják őket, de nem telepíthetik.",
          "Egyik csomag sem engedi prémium téma használatát kiindulópontként a „Tervezd meg a sajátodat” részben, és az ilyen témával indított vázlatot nem lehet beküldeni.",
          "A Look a prémium témákon ugyanúgy működik, mint bármelyik másikon.",
          "Amikor a tulajdonos fizetett csomagja lejár, a boltjai megtartják a prémium témát, de az alapértelmezett kinézetet mutatják, amíg a tulajdonosnak újra nincs Pro vagy Network csomagja.",
          "Ugyanez történik, amikor az adományozott Pro vagy Network véget ér.",
        ],
      },
      { type: "note", text: "Az a bolt, amelynek témáját a szerzője törölte, szintén az alapértelmezett kinézettel működik tovább. Másik témát bármikor telepíthetsz." },
    ],
  },
  {
    section: "Értékesítés",
    slug: "look",
    title: "Megjelenés (Look)",
    summary: "Igazítsd a boltot magadhoz bármelyik témán.",
    blocks: [
      {
        type: "p",
        text: "Nyisd meg a „Megjelenés” menüpontot a bolt menüjében, vagy a „Megjelenés testreszabása” gombot a bolt „Beállítások” oldalán. A Look a téma tetején módosítja ezt az egy boltot, saját téma építése nélkül, és minden témával működik, a prémiumokkal is, minden csomagban. Csak a bolt tulajdonosa módosíthatja; a csapattagok csak olvasásra látják.",
      },
      {
        type: "list",
        items: [
          "„Színek”: a téma palettái, valamint a saját kiemelő- és hangsúlyszíneid. A kiemelőszínnél látszik, mennyire olvasható az oldal hátterén.",
          "„Tipográfia”: a szöveg és a címsorok betűtípusa.",
          "„Fejléc”: a fejléc stílusa, a rögzített fejléc és az üdvözlő rész stílusa.",
          "„Termékek”: elrendezés, oszlopok száma, a kártyák stílusa, a termékkártya és az ár jelvénye.",
          "„Navigáció és gombok”: a kategóriák navigációja, a gombok stílusa és alakja.",
          "„Szakaszok”: a bolt szekcióinak sorrendje.",
          "„Lábléc és mozgás”: a lábléc stílusa és a belépő animációk.",
        ],
      },
      {
        type: "p",
        text: "A beállítások melletti előnézet az igazi boltod a te termékeiddel, számítógépen vagy telefonon. A módosítások ott azonnal látszanak, a játékosok viszont csak a „Mentés” (Ctrl+S) gombra kattintás után látják őket. A „A téma alapértelmezése” egy beállításnál visszaállítja a téma értékét; a „Összes visszaállítása” törli az összes módosítást. Mentetlen módosításokkal való kilépéskor rákérdez.",
      },
      { type: "note", text: "A Look megmarad palettaváltás és témafrissítés után. Arra a témára vonatkozik, amelyet a bolt éppen használ, ezért témaváltás után nézd át újra a Lookot." },
    ],
  },
  {
    section: "Értékesítés",
    slug: "theme-editor",
    title: "Tervezd meg a saját témádat",
    summary: "Építs témát, és küldd be a témaboltba.",
    blocks: [
      {
        type: "p",
        text: "Kattints a „Tervezd meg a sajátodat” gombra a témaboltban. A vázlatokat csak te látod, és soha nem módosítják a működő boltot; legfeljebb 20 lehet belőlük. Kezdd a „Üres” opcióval vagy egy ingyenes témával. A prémium témák egyik csomagban sem lehetnek kiindulópontok, és az ilyen témával indított vázlatot nem lehet beküldeni.",
      },
      {
        type: "p",
        text: "A szerkesztő csoportosítja az összes opciót: „Részletek” (név, slug, leírás, verzió, címkék), „Színek”, „Paletták”, „Tipográfia”, „Elrendezés” (fejléc, üdvözlő rész, a termékek elrendezése és oszlopai, a szekciók sorrendje), „Elemek” (gombok, mezők, kártyák, lekerekítések, mozgás), „Reszponzív” és „Egyéni CSS”. A mellette lévő előnézet példatermékeket használ számítógép-, tablet- és telefonszélességben. A módosítások maguktól mentődnek, a Ctrl+S / Cmd+S azonnal ment, a „Visszaállítás az alapra” pedig visszatér ahhoz a témához, amelyből a vázlat indult.",
      },
      { type: "heading", text: "A saját CSS szabályai" },
      {
        type: "list",
        items: [
          "Minden szelektor .qs-store-ral kezdődik, és magának a boltnak az osztályait használja. Nincs id, nincs * és nincs !important.",
          "Nem engedélyezett: url(), @import, @font-face, position fixed vagy sticky, idézőjeles content és minden más, ami fájlokat tölt be.",
          "Az @media az egyetlen @ szabály, szabályonként legfeljebb 4 lekérdezéssel. Az @ szabályok nem ágyazhatók egymásba.",
          "Legfeljebb 64 KB CSS. A hibák a szerkesztő alatt vannak kiírva, azzal együtt, hogy mit javíts.",
        ],
      },
      { type: "heading", text: "Hogyan kerülhet a témaboltba" },
      {
        type: "p",
        text: "A vázlatot nem lehet közvetlenül telepíteni egy boltra. Kapcsold össze a GitHubot („GitHub összekötése”), majd kattints a „Beküldés ellenőrzésre” gombra: a quickshop pull requestet nyit a nyilvános quickshop-themes tárolóhoz a GitHub-neved alatt. A téma végigmegy a „Beküldve”, „Ellenőrzés alatt”, „Jóváhagyva” és „Közzétéve” állapotokon; az elutasítás megjegyzéssel érkezik, és feloldja a vázlatot a módosításhoz. A közzététel után ez egy ingyenes téma a témaboltban, amelyet bárki, te is, telepíthet. A „Beküldéseim” részben a „Állapot frissítése” ellenőrzi a pull requestet; a GitHubon való lezárása visszavonja a beküldést.",
      },
      {
        type: "p",
        text: "A téma levételéhez töröld a vázlatok közül, vagy használd a „Törlés kérése” gombot a „Beküldéseim” részben. A közzétett téma azonnal eltűnik a témaboltból, és az adminisztrátor jóváhagyása után törlődik; az azt használó boltok az alapértelmezett kinézetre váltanak.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Támogatott platformok",
    summary: "Milyen szervereken, proxykon és verziókon működik a plugin.",
    blocks: [
      {
        type: "p",
        text: "Egyetlen plugin-JAR az összes támogatott platformot kiszolgálja. Java 8-ra épül, így régi és új szervereken is betöltődik; csak a Velocityhez tartozó rész igényel Java 17-et. Kizárólag a Minecraft Java Edition támogatott.",
      },
      {
        type: "table",
        columns: ["Platform", "Verziók", "Hová telepítsd"],
        rows: [
          ["Spigot és Paper, valamint a forkjaik", "Minecraft 1.8.8 és újabb", "Minden szerveren, amely rendeléseket kézbesít."],
          ["Folia", "1.20.1 és újabb", "Minden szerveren, amely rendeléseket kézbesít. A plugin maga észleli a Foliát, és használja az ütemezőit."],
          ["Velocity", "Velocity 3.4 API-ra építve, Java 17", "Opcionálisan, a proxyn, olyan termékekhez, amelyek parancsai proxyparancsok. A backend szerverek továbbra is igénylik a plugint."],
          ["BungeeCord és Waterfall", "Nincs plugin a proxyn", "Nem a proxyra. Telepítsd minden backend szerverre."],
        ],
      },
      {
        type: "p",
        text: "A bolt kizárólag Java Edition játékosneveket fogad el: 3-16 betű, szám vagy aláhúzásjel. A szóközt vagy az elején pontot tartalmazó neveket, amilyenek a Bedrock-játékosoknál gyakoriak, elutasítja.",
      },
      { type: "heading", text: "BungeeCord és Waterfall hálózatok" },
      {
        type: "steps",
        items: [
          "A proxyt hagyd változatlanul. A BungeeCordhoz és a Waterfallhoz nincs plugin-verzió.",
          "Másold ugyanazt a JAR-fájlt minden olyan backend szerver plugins mappájába, amelynek rendeléseket kell kézbesítenie, mindegyiken ugyanazzal a shopId-val és API-kulccsal.",
          "A boltban adj hozzá szervermódot minden backendhez a belső címével, és mindegyik backenden állítsd a serverInternalIp értékét erre a címre.",
          "Rendelj minden termékhez módot, hogy minden rendelés a saját backendjén fusson le. Lásd: [Szerver- és hálózatmódok](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "A parancsok mindig a backend szerver konzolján futnak le. A hálózat összes szerverére szóló jutalomhoz olyan parancs kell, amely a backendről működik, például LuckPerms-parancs, ha a LuckPerms megosztja az adatokat a backendjeid között.",
      },
      { type: "heading", text: "Velocity hálózatok" },
      {
        type: "p",
        text: "Telepítsd a plugint minden backendre, ahogy fent. Ugyanazt a JAR-fájlt a Velocity proxyra is felteheted olyan termékekhez, amelyek parancsai proxyparancsok, és adhatsz a proxynak saját módot. Lásd: [A plugin telepítése](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "A plugin telepítése",
    summary: "Kösd össze a szervert a quickshoppal.",
    blocks: [
      {
        type: "p",
        text: "A plugin a szervereden fut, rendszeresen lekérdezi a quickshoptól a kifizetett rendeléseket, és lefuttatja a parancsaikat. Egyetlen JAR-fájl működik Spigoton, Paperen és a forkjaikon Minecraft 1.8.8-tól, Foliával 1.20.1-től, valamint Velocity proxyn (Velocity 3.4 API-ra építve, Java 17). BungeeCordnál és Waterfallnál a backend szerverekre telepítsd, nem a proxyra (lásd: [Támogatott platformok](#platforms)). A bolt oldalán a „Letöltés” gombbal vagy a plugin GitHub-kiadásai közül töltheted le.",
      },
      {
        type: "steps",
        items: [
          "Másold a JAR-fájlt a szerver plugins mappájába, és indítsd el egyszer a szervert, hogy létrehozza a plugins/quickshop/config.yml fájlt.",
          "Hozz létre API-kulcsot: a „Kulcs létrehozása ehhez a bolthoz” a bolt „Beállítások” oldalán (csak ehhez a bolthoz működik), vagy a „Új kulcs” az „Fiók” oldalon (minden olyan boltnál működik, amelyet birtokolsz vagy segítesz vezetni). Azonnal másold ki - csak egyszer jelenik meg.",
          "Másold ki a bolt azonosítóját a „Azonosító másolása” gombbal ugyanazon a „Beállítások” oldalon.",
          "Illeszd be mindkettőt a config.yml fájlba shopId és apiKey néven.",
          "Írd be: /quickshop reload, vagy indítsd újra a szervert.",
          "Írd be: /quickshop test. A „Connected to the API successfully.” válasz azt jelenti, hogy kész.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<a kimásolt kulcs>'" },
      {
        type: "p",
        text: "A /quickshop test a quickshop.test jogosultságot igényli, amelyet az operátorok alapból megkapnak, és a konzolról is működik. A „Couldn't connect. Check your shopId and apiKey.” azt jelenti, hogy a quickshop elutasította ezt a párost: a kulcs hibás vagy törölt, a bolt azonosítójában elírás van, vagy a kulcs másik boltéhoz tartozik. Ugyanez az üzenet jelenik meg, ha a quickshop hibával válaszol, ezért ha mindkettő helyes, próbáld újra kicsit később. Egy boltnál percenként 20-nál több teszt ezt adja: „quickshop is rate limiting this shop right now.”, azzal, hogy mennyit kell várni.",
      },
      {
        type: "p",
        text: "A „Beállítások” és az „Fiók” oldal megmutatja, mikor csatlakozott utoljára a plugin a quickshophoz: „Plugin connected, last seen ...”, „Last contact ...” (több mint egy napja, ezért a szerver valószínűleg le van állítva) vagy „Még egyetlen plugin sem csatlakozott”. A „Még nem használták” feliratú kulcs soha nem ért el a quickshopig.",
      },
      {
        type: "note",
        text: "Tartsd titokban az API-kulcsot. A quickshop csak az ujjlenyomatát tárolja, ezért a teljes kulcs csak egyszer látható. Ha elveszted, töröld az „Fiók” oldalon, és hozz létre újat.",
      },
      { type: "heading", text: "Velocity proxyn" },
      {
        type: "p",
        text: "Ugyanez a JAR-fájl a proxyn is működik, olyan termékekhez, amelyek parancsai proxyparancsok, például lpv user {player} parent add vip a LuckPermshez Velocityn. A backend szerverek továbbra is kézbesítik a saját rendeléseiket a saját plugins mappájukban lévő JAR-fájllal.",
      },
      {
        type: "steps",
        items: [
          "Másold a JAR-fájlt a proxy plugins mappájába, és indítsd el egyszer a proxyt, hogy létrehozza a plugins/quickshop/config.yml fájlt.",
          "Töltsd ki ugyanúgy a shopId-t és az apiKey-t. A proxy használhatja ugyanazt a kulcsot, mint a backendek.",
          "Írd be: /quickshopv reload, majd /quickshopv test.",
        ],
      },
      { type: "p", text: "A proxy minden parancsot a saját konzolján futtat le. Ha a rendeléseket backendek is kézbesítik, adj a proxynak saját szervermódot, lásd: [Szerver- és hálózatmódok](#server-modes)." },
      {
        type: "note",
        text: "Foliánál nincs szükség semmilyen további beállításra: a plugin maga észleli a Foliát, és használja a régióütemezőit. A Folia minden konzolparancsot a globális régióban futtat, ezért az a termékparancs, amely a játékoson változtat valamit, maga kell hogy kezelje a Foliát.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "A plugin konfigurációja",
    summary: "A config.yml minden opciója és minden parancs.",
    blocks: [
      {
        type: "p",
        text: "A konfiguráció a plugins/quickshop/config.yml fájlban van. A hiányzó vagy hibásan megadott kulcsok induláskor és a /quickshop reload után visszaállnak az alapértékre, amely az új lekérdezési időközt is azonnal alkalmazza. Velocityn a plugin soha nem írja felül a config.yml fájlt, így a megjegyzéseid megmaradnak: a hiányzó vagy hibás kulcs induláskor és a /quickshopv reload után bekerül a naplóba, a plugin pedig az alapértéket használja.",
      },
      {
        type: "table",
        columns: ["Kulcs", "Mit csinál", "Alapérték"],
        rows: [
          ["shopId", "A bolt, amelynek rendeléseit ez a szerver kézbesíti. Másold ki a bolt „Beállítások” oldaláról.", "üres"],
          ["apiKey", "Ennek a boltnak az API-kulcsa. Amíg bármelyik üres, a plugin semmit nem kérdez le.", "üres"],
          [
            "serverInternalIp",
            "Csak hálózatokban: ennek a szervernek a módjához tartozó belső cím, pontosan olyan, mint a módban, pl. 10.0.0.5:25565, vagy a proxy a rendeléseket kézbesítő Velocity proxyn. Önálló szerveren hagyd üresen.",
            "üres",
          ],
          ["checkIntervalSeconds", "Milyen gyakran kérdezzen le új rendeléseket, másodpercben.", "5, legalább 3"],
          [
            "deliverToOfflinePlayers",
            "A true akkor is kézbesít, ha a vásárló offline; a false addig tartja a rendelést, amíg a vásárló nincs online: Spigoton, Paperen és Foliánál ezen a szerveren, Velocityn a hálózat bármelyik szerverén. Lásd: [A kézbesítés működése](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "A true mindenkinek bejelenti a vásárlást, Velocityn a hálózat minden játékosának; a false csak a vásárlót tájékoztatja, offline vásárlónál senkit.", "true"],
          ["boughtMessage", "A vásárláskor elküldött sorok. A %player% a vásárló, a %item% a termék. Az üres lista semmit nem küld.", "4 soros üzenet"],
          ["debug", "Több részlet a szervernaplóban.", "false"],
          ["update-check.enabled", "Újabb plugin-kiadást keres a GitHubon. Az eredmények csak a konzolra kerülnek.", "true"],
          ["update-check.interval-hours", "Az ellenőrzések közötti órák; a 0 csak induláskor ellenőriz.", "24, 1 és 720 között"],
          ["update-check.download", "Emellett letölti és ellenőrzi az újabb JAR-fájlt a plugins/quickshop/updates/ mappába. A cserét kézzel végzed.", "false"],
        ],
      },
      { type: "heading", text: "Parancsok" },
      {
        type: "table",
        columns: ["Parancs", "Mit csinál", "Jogosultság"],
        rows: [
          ["/quickshop help", "Kiírja a parancsokat. A /qs a /quickshop rövidebb álneve.", "nincs"],
          ["/quickshop test", "Ellenőrzi, hogy a shopId és az apiKey érvényes párost alkot-e.", "quickshop.test (operátorok)"],
          ["/quickshop reload", "Újratölti a config.yml fájlt.", "quickshop.reload (operátorok)"],
          ["/quickshopv help, test, reload", "Ugyanezek a parancsok a Velocity proxyn, hogy soha ne takarják el a backendek /quickshop parancsát. A /qsv a rövidebb álnév.", "ugyanezek a jogosultságok"],
        ],
      },
      {
        type: "p",
        text: "A quickshop.admin mindkét jogosultságot megadja. A Velocitynek nincsenek operátorai, ezért ott jogosultságkezelő pluginnal, például a LuckPermsszel add meg őket; a proxy konzolja mindig lefuttathatja ezeket a parancsokat. A plugin mindig a https://quickshop.kotelek.dev címhez csatlakozik; nincs beállítható cím. A régi apiBaseUrl kulcsot figyelmen kívül hagyja, a Spigot, a Paper és a Folia pedig ki is törli a konfigurációból.",
      },
      { type: "heading", text: "Frissítések" },
      {
        type: "p",
        text: "Ha az update-check.enabled be van kapcsolva, a plugin a GitHubtól lekérdezi a quickshop plugin legújabb kiadását, a tesztkiadásokat kihagyva, és csak a konzolra ír, ha van újabb. Semmi nem változik magától.",
      },
      {
        type: "p",
        text: "Az update-check.download: true esetén a plugin emellett letölti az új JAR-fájlt a plugins/quickshop/updates/ mappába, és ellenőrzi: a SHA-256 az ellenőrzőösszeggel, amelyet a GitHub a kiadáshoz közzétesz (kihagyja, ha a kiadásnak nincs), a méretet, és hogy valódi pluginfájl-e. A futó JAR-fájlt soha nem cseréli le. A frissítéshez állítsd le a szervert, cseréld le a JAR-fájlt a plugins mappában, és indítsd újra a szervert.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "A kézbesítés működése",
    summary: "Mi történik a vásárlás után.",
    blocks: [
      {
        type: "p",
        text: "Amikor a Stripe megerősíti a fizetést, a quickshop rögzíti a rendelést a parancsaival együtt. Néhány másodpercenként (checkIntervalSeconds) a plugin lekérdezi a nem kézbesített rendeléseket, átveszi mindegyiket (a quickshop azonnal kézbesítettnek jelöli, így egyetlen másik szerver sem veszi át), majd lefuttatja a parancsait a konzolon. A kifizetett rendelés általában néhány másodperc alatt megérkezik a játékba.",
      },
      {
        type: "list",
        items: [
          "A szerver a vásárláskor le volt állítva: a rendelés a quickshopban vár, és akkor kézbesül, amikor a plugin legközelebb lekérdez.",
          "Offline vásárló: alapértelmezés szerint a rendelés ilyenkor is kézbesül. Lásd lent: „Ha a vásárló offline”.",
          "Minden termék minden parancsa megvásárolt darabonként egyszer, sorban fut le, szerver-tickenként legfeljebb 50 parancs. A sikertelen parancs a naplóba kerül, a többi pedig ettől még lefut.",
          "A vásárlás után a plugin elküldi a boughtMessage üzenetet mindenkinek vagy csak a vásárlónak.",
          "Velocity proxyn a rendelések egymás után futnak a proxy konzolján, a 30 másodpercnél tovább tartó parancs pedig a naplóba kerül, mielőtt a következő elindulna.",
          "Az a rendelés, amelynek játékosneve nem érvényes Minecraft-név, soha nem fut le, és kézbesítetlen marad; egyszer kerül a naplóba.",
          "A visszatérített rendelések soha nem kerülnek kézbesítésre. A nyitott vitával rendelkező rendelés addig vár, amíg a Stripe le nem zárja a vitát.",
        ],
      },
      { type: "heading", text: "Ha a vásárló offline" },
      {
        type: "list",
        items: [
          "A deliverToOfflinePlayers: true, az alapbeállítás, akkor is lefuttatja a parancsokat, ha a vásárló nincs online. Az a parancs, amelyhez a játékosnak a játékban kell lennie, például a give, offline játékosnál nem működik, ezért olyan parancsokat használj, amelyek offline játékosoknál is működnek, például LuckPerms-parancsokat.",
          "A false esetén a plugin az átvétel előtt ellenőrzi ezt: az offline vásárló rendelése „Várakozik” állapotban marad a quickshopban, és a következő lekérdezéseknél újra ellenőrzi, majd akkor kézbesíti, amikor a vásárló online van.",
          "Spigoton, Paperen és Foliánál az online ezen a szerveren értendő, ezért hálózatban a vásárlónak azon a backenden kell lennie, amelyik a rendelést kézbesíti. Velocity proxyn ez a hálózat bármelyik szerverét jelenti.",
          "Ez a beállítás szerverenként külön van, a saját config.yml fájljában, és minden rendelésre vonatkozik, amelyet az a szerver kézbesít. Egy termékre külön nem állítható.",
          "Ha a vásárló az átvétel és a parancsok lefutása között kilép, a rendelés a plugin kézbesítési naplójában vár, bár a felület már „Kézbesítve” állapotot mutat, és akkor fut le, amikor visszatér. Ha 256 ilyen rendelés megtölti a naplót, a legrégebbieket ettől még kézbesíti, figyelmeztetéssel a konzolon.",
        ],
      },
      { type: "heading", text: "Egyszeri átvétel" },
      {
        type: "p",
        text: "Minden átvételnek van egy tokenje, amelyet a plugin a plugins/quickshop/delivery-journal.json fájlba ír, mielőtt lekérdez. Ha az átvételre adott válasz útközben elvész, a plugin ugyanazzal a tokennel újra átveszi a rendelést. Ha a szerver egy rendelés közben összeomlik, a plugin az utolsó rögzített paranccsal folytatja, és az összeomláskor futó parancsot nem futtatja le újra: a szerver naplója megnevezi, így ellenőrizheted és kézzel lefuttathatod. Az a rendelés, amelynek naplója az átvétel után elvész, kézbesítettként megjelölődik, de nem fut le, ezért a plugins/quickshop mappát olyan lemezen tartsd, amely túléli az újraindítást. Egy másik szerver vagy a token nélküli átvétel azt a választ kapja, hogy a rendelést már kézbesítették. Ne szerkeszd a naplót, amíg a szerver fut.",
      },
      {
        type: "note",
        text: "A plugin a rendeléseket legfeljebb 50 darabos és legfeljebb 512 KiB-os oldalakban olvassa. Az az egy oldalnál nagyobb rendelés parancsok nélkül jelenik meg a listában, és soha nem veszi át: futtasd le a parancsait magad, majd használd a „Jelölés kézbesítettként” gombot a rendelésnél. A mögötte lévő rendelések rendesen kézbesülnek.",
      },
      { type: "p", text: "A felületen a rendelés oldala „Kézbesítve” állapotot mutat az idővel, vagy „Nincs kézbesítve” állapotot, azt a szervert, amelyre a rendelés irányul, és a benne lévő pontos parancsokat." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Szerver- és hálózatmódok",
    summary: "A rendelések irányítása BungeeCord, Waterfall vagy Velocity hálózatban.",
    blocks: [
      {
        type: "p",
        text: "Van egy hálózatod több backend szerverrel - SkyBlock, BedWars és így tovább - BungeeCord, Waterfall vagy Velocity mögött? Nyisd meg a bolt „Szerver-üzemmódok” oldalát (a bolt menüjében „Szerver-üzemmódok”), és adj hozzá egy módot mindegyikhez: logó, „Üzemmód neve” és az adott backend szerver „Belső cím” értéke.",
      },
      {
        type: "steps",
        items: [
          "Adj hozzá egy módot backend szerverenként, mindegyiket a belső címével, például 10.0.0.5:25565.",
          "Telepítsd a plugint minden backend szerverre, ugyanazzal a shopId-val.",
          "Minden szerver konfigurációjában állítsd a serverInternalIp értékét a szerver címére. Pontosan egyeznie kell a móddal - ugyanaz a szöveg, ugyanaz a kis- és nagybetűzés, ugyanaz a port.",
          "Rendelj minden termékhez „Szerver-üzemmód” értéket.",
        ],
      },
      {
        type: "p",
        text: "Minden rendelés a termékei módjának címére irányul, a backend pedig csak a hozzá irányított rendeléseket futtatja. A boltban a játékosok kiválasztják a módot, és látják a termékeit; a termék nélküli módok nem jelennek meg. Egy kosárban több mód termékei is lehetnek; a rendelés ilyenkor szerverenként egy részre oszlik.",
      },
      {
        type: "p",
        text: "Ha a mód a fizetés közben megváltozik, a kifizetett rendelés több szerver termékeit tartalmazhatja. A quickshop ilyenkor szétosztja: minden szerver csak a saját termékeinek parancsait kapja, külön kézbesítésként, a rendelés pedig akkor „Kézbesítve” állapotú, amikor minden részt kézbesítettek. A rendelés oldala a részeket a „KÉZBESÍTÉSEK” alatt sorolja fel. Ez a plugin minden verziójával működik.",
      },
      { type: "heading", text: "Kézbesítés Velocity proxyn" },
      {
        type: "p",
        text: "Velocityn a plugin magán a proxyn is futhat, olyan termékekhez, amelyek parancsai proxyparancsok, például lpv user {player} parent add vip. Adj hozzá módot a proxynak belső címmel, például proxy, állítsd a serverInternalIp: 'proxy' értéket a proxy config.yml fájljában, és rendelj módot minden termékhez. Enélkül a proxy átvehet egy backendnek szánt rendelést, a proxy konzolján pedig nincs olyan parancs, mint a give.",
      },
      {
        type: "p",
        text: "A proxy csak a saját módja rendeléseit és a mód nélküli rendeléseket futtatja, a vásárlót pedig online-nak tekinti, ha a hálózat bármelyik szerverén van. A backendek a módjaikat a fentiek szerint tartják meg.",
      },
      { type: "heading", text: "Szabályok, amelyeket érdemes ismerni" },
      {
        type: "list",
        items: [
          "A mód nélküli termékhez („Nincs megadott üzemmód, a Mind alatt látszik”) nincs cím. A rendelései ahhoz a backendhez kerülnek, amelyik először átveszi őket. Hálózatban rendelj módot minden termékhez, kivéve ha bármelyik szerver kézbesítheti.",
          "Az üres serverInternalIp értékű backend minden rendelést lefuttat, a más szerverekre irányulókat is. Hálózatban állítsd be minden backenden.",
          "A belső cím nélküli mód úgy működik, mintha nem lenne mód: a rendeléseit bármelyik szerver kézbesíti. Használd ezt a termékek csoportosítására a boltban, a rendelések irányítása nélkül.",
          "A mód címének módosítása áthelyezi a várakozó rendeléseit az új címre, a felület pedig megadja, hányat. Azok a rendelések, amelyeket a plugin már átvett, ott maradnak, ahol lefutottak. A szerveren is állítsd a serverInternalIp értékét az új címre. Ha egy másik mód még a régi címet használja, csak azok a rendelések kerülnek át, amelyek kizárólag ennek a módnak a termékeiből állnak.",
          "A mód törlése a termékeit az „Mind” alá teszi, mód nélkül.",
          "Boltonként legfeljebb 30 mód, a nevek legfeljebb 40, a címek legfeljebb 100 karakteresek.",
        ],
      },
      { type: "note", text: "Egyetlen szervernek ebből semmi nem kell - hagyd üresen a „Szerver-üzemmódok” oldalt és a serverInternalIp értékét, és minden rendelés azon az egy szerveren kézbesül." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Élő játékosszámláló",
    summary: "Mutasd meg, hány játékos van online.",
    blocks: [
      {
        type: "p",
        text: "A bolt „Beállítások” oldalán add meg a „Hálózati cím” értéket - a nyilvános címet, amelyre a játékosok belépnek (hálózatnál a proxyd, például play.szerverem.hu). A bolt oldala ekkor megmutatja, hány játékos van online, és az „IP másolása” gombot. Hagyd üresen, ha mindkettőt el akarod rejteni.",
      },
      {
        type: "p",
        text: "A szám egy nyilvános Minecraft-szerverállapot-szolgáltatásból származik, körülbelül egy percig gyorsítótárban marad, és magától frissül, amíg az oldal nyitva van. Ha a szerver nem elérhető, a szám elrejtőzik, és csak a cím látszik.",
      },
      { type: "note", text: "Ez a nyilvános cím, nem a szervermód belső címe." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "API-kulcsok",
    summary: "Mit tehet egy kulcs, és milyen API áll a plugin mögött.",
    blocks: [
      {
        type: "table",
        columns: ["Kulcs", "Hol", "Mire működik"],
        rows: [
          ["Boltkulcs", "A bolt „Beállítások” oldala, „Kulcs létrehozása ehhez a bolthoz”", "Csak erre a boltra."],
          ["Fiókkulcs", "„Fiók”, „API-kulcsok”, „Új kulcs”", "Minden olyan boltra, amelyet birtokolsz vagy segítesz vezetni, most és a jövőben."],
        ],
      },
      {
        type: "list",
        items: [
          "Legfeljebb 10 kulcsod lehet, és óránként legfeljebb 10-et hozhatsz létre. A kulcs 64 karakteres; a quickshop csak az ujjlenyomatát és az első 8 karakterét tárolja, ezért teljes egészében csak egyszer látható.",
          "Az „Fiók” oldal minden kulcsot felsorol a hatókörével („Összes boltod” vagy „Csak” és a bolt neve) és az utolsó használat dátumával. Az ott törölt kulcs azonnal megszűnik működni.",
          "A kulcs csak a nem kézbesített rendeléseket sorolhatja fel és veheti át, sikertelen parancsot jelenthet, és tesztelheti a kapcsolatot. Nem módosít termékeket, nem térít vissza, és nem lát kifizetéseket.",
          "A hozzáférést minden kérésnél ellenőrzi: a kulcs megszűnik működni azon a boltnál, amelyet elhagysz. A kulcsok a fiókkal együtt törlődnek, a boltkulcsok pedig a bolttal együtt.",
        ],
      },
      { type: "heading", text: "A saját eszközeidhez" },
      { type: "p", text: "A plugin négy végpontot használ, és te is hívhatod őket. A kulcsot az x-api-key fejlécben küldd." },
      {
        type: "table",
        columns: ["Végpont", "Mit csinál"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Ellenőrzi a kulcsot és a bolt azonosítóját. A bolt nevével válaszol."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "A nem kézbesített, nem visszatérített, vita nélküli rendelések, a legrégebbiektől: id, product, nickname, server és actions (parancsok). Opcionálisan limit (1 és 50 között), ip (csak az ennek a címnek szánt vagy cím nélküli rendelések, valamint a több szerverre szóló rendeléseknél ennek a szervernek a része) és cursor (az előző oldal next_cursor értéke).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Átvesz egy rendelést: JSON { shop_id, order_id, claim_token }. A válasz claimed: true, 409 already_delivered, refunded, disputed vagy oversized, 404 Order not found, vagy 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Az a rendelés, amelynek termékei több szerverre kerülnek, szerverenként egy bejegyzésként jelenik meg, <order id>~<part> azonosítóval; mindegyiket úgy veszed át, mint egy sima rendelést. A rendelés puszta azonosítójának átvételét a rendszer 409-es kóddal elutasítja.",
      },
      {
        type: "p",
        text: "Hibák: 400 a hiányzó vagy hibás shop_id, order_id vagy claim_token esetén, 401 Missing API key vagy Invalid API key, 404 No shop with that id for this key, valamint 429 Retry-After fejléccel (másodpercben), ha a bolt túl gyakran kérdez: percenként 20 teszt, 180 rendeléslista és 300 átvétel, a bolt összes szerverére együtt. Az utolsó használat és az utolsó kapcsolat csak azoknál a kéréseknél változik, amelyek átmennek a kulcs- és korlátellenőrzésen.",
      },
      { type: "heading", text: "Az újabb pluginok jelentései" },
      { type: "p", text: "Az újabb pluginkiadások valamivel többet is elárulhatnak a quickshopnak. Mindez opcionális: az 1.10.0-nál régebbi pluginverziók semmit sem küldenek ebből, és változatlanul működnek. A rendelések lekérdezése hozzáadhatja ezeket a paramétereket, amelyeket a quickshop szerverenként legfeljebb percenként egyszer tárol, és a bolt „Szerverek” oldalán mutat. A nem olvasható értéket eldobja, a lekérdezés pedig ugyanúgy válaszol, mint máskor." },
      {
        type: "table",
        columns: ["Paraméter", "Érték"],
        rows: [
          ["players", "Online játékosok, egész szám legfeljebb 100 000-ig."],
          ["max_players", "Játékoshelyek, egész szám legfeljebb 100 000-ig. Ha a players nagyobb, a players értéket eldobja."],
          ["platform", "A szerverszoftver, például Paper 1.21.4: legfeljebb 40 betű, számjegy, szóköz és a . _ ( ) + / - karakterek"],
          ["version", "A plugin verziója: legfeljebb 32 betű, számjegy és a . _ + - karakterek"],
        ],
      },
      { type: "p", text: "A POST /api/plugin/orders/fail jelenti, hogy egy rendelés végrehajtása nem sikerült: JSON { shop_id, order_id, claim_token, error }, ahol az order_id egy <order id>~<part> bejegyzés is lehet. Egy rendelés vagy rész átvételének tokenjével a rendelés a hibával együtt visszakerül a nem kézbesítettek közé, és nem fut le újra, amíg az eladó újra nem próbálja a kézbesítést, vagy kézbesítettnek nem jelöli. Token nélkül a még át nem vett rendelés függőben marad, így a plugin egy későbbi lekérdezéskor újra megpróbálja. Az eladó a rendelés oldalán „UTOLSÓ HIBA” alatt és az előzményei között látja a hibát. Az újra jelentett ugyanazon hibát csak egyszer rögzíti. A válasz recorded: true vagy false, 409 already_delivered, refunded vagy disputed, vagy 404 Order not found, és boltonként percenként 120 jelentést enged." },
    ],
  },

  {
    section: "Rendelések és pénz",
    slug: "orders",
    title: "Rendelések",
    summary: "Kövesd nyomon minden eladást a fizetéstől a kézbesítésig.",
    blocks: [
      {
        type: "p",
        text: "Nyisd meg a bolt „Rendelések” oldalát a rendelések megtekintéséhez, a legújabbaktól, vagy a felület főoldalán a „Legutóbbi rendelések” részt az összes boltodra. Egyszerre 100 töltődik be; a lista végén a „Régebbi rendelések betöltése” további 100-at hoz. Kereshetsz termék, játékos vagy rendelésazonosító alapján, és szűrhetsz állapot szerint, a betöltött rendeléseken belül. A csempék a listában szereplő rendeléseket számolják, a „Megtartott bevétel ebben a listában” pedig a nem visszatérítetteket összegzi, pénznemenként külön.",
      },
      {
        type: "table",
        columns: ["Állapot", "Jelentés"],
        rows: [
          ["„Várakozik”", "Kifizetve, a plugin általi kézbesítésre vár."],
          ["„Kézbesítve”", "A plugin átvette a rendelést, és lefuttatja a parancsait a játékban."],
          ["„Hiba”", "Egy parancs nem sikerült a szerveren. Javítsd ki az okot, majd használd a „Kézbesítés újrapróbálása” gombot, vagy jelöld a rendelést kézbesítettnek."],
          ["„Visszatartva”", "Visszatartva, mert a fizetés vita alatt áll. A plugin nem kézbesíti, amíg a Stripe le nem zárja a vitát."],
          ["„Visszatérítve”", "A pénz visszakerült a vásárlóhoz. Nem számít bele az összegekbe, és soha nem lesz kézbesítve."],
        ],
      },
      {
        type: "p",
        text: "A rendelés oldala mutatja a játékbeli nevet, a vásárló Stripe-ból származó e-mail-címét, az összeget, a rendelés és a kézbesítés idejét, azt a szervert, amelyre a rendelés irányul, a rendelés azonosítóját és a kézbesítési parancsokat. A 100%-os kódból vagy utalványból származó ingyenes rendelések összege 0, és nincs e-mail-címük.",
      },
      { type: "heading", text: "Megjelölés kézbesítettként" },
      {
        type: "p",
        text: "A bolt tulajdonosa kézzel rendezhet egy várakozó rendelést: ha maga adta át a tárgyakat, vagy a plugin nem tudja kézbesíteni (a plugin számára túl nagy, vagy a rendelésosztás előtti több szerveres rendelés). A „Jelölés kézbesítettként” megerősítést kér, majd a rendelést „Kézzel kézbesítve” állapottal, dátummal és személlyel menti. A plugin ezután soha nem futtatja le, még ha már a sorában is volt, és a rendelés nem akadályozza többé a bolt törlését. Ez nem vonható vissza, a visszatérített és a nyitott vitával rendelkező rendelések pedig nem jelölhetők meg így.",
      },
      { type: "note", text: "A „Várakozik” állapotban elakadt rendelésnek külön rész szól a [Hibaelhárítás](#troubleshooting) cikkben." },
    ],
  },
  {
    section: "Rendelések és pénz",
    slug: "refunds-disputes",
    title: "Visszatérítések és viták",
    summary: "Add vissza a pénzt, és kezeld a visszaterheléseket.",
    blocks: [
      {
        type: "p",
        text: "A rendelés oldalán a „Rendelés visszatérítése” visszatéríti a vásárlónak a teljes összeget a Stripe-fiókodról, a quickshop pedig visszaadja az erre az összegre járó jutalékát. Ez nem vonható vissza. A nem kézbesített rendelés soha többé nem kerül kézbesítésre; a játékban már átadott tárgyakat nem veszi el automatikusan, ezért szükség esetén távolítsd el őket magad.",
      },
      {
        type: "list",
        items: [
          "A Stripe-felületen végzett teljes visszatérítés itt is visszatérítettnek jelöli a rendelést, de nem adja vissza a platform jutalékát; a jutalék visszaszerzéséhez a quickshopból téríts vissza. A Stripe-ban végzett részleges visszatérítés a rendelést változatlanul hagyja.",
          "Teljes visszatérítés után a vásárló e-mailt kap arról, hogy a pénze visszajön. Ha a fizetéshez számla tartozik, minden visszatérítéshez helyesbítő számla készül, a részlegeshez és a Stripe-felületen végzetthez is, az e-mail pedig linkel rá.",
          "Az ingyenes rendeléseknek nincs fizetésük, ezért nincs mit visszatéríteni.",
          "Ha a Stripe elutasítja, semmi nem kerül visszatérítésre, az üzenet pedig megadja az okot, például fizetési vita vagy túl alacsony Stripe-egyenleg.",
          "A csapattagok visszatéríthetik azoknak a boltoknak a rendeléseit, amelyeknek vezetésében segítenek.",
        ],
      },
      { type: "heading", text: "Viták" },
      {
        type: "p",
        text: "Amikor a vásárló a bankjánál vitatja a fizetést, a rendelés „Vitatott” állapotú lesz, és ha még nem volt kézbesítve, visszatartott, hogy semmi ne kerüljön átadásra, amíg a pénz vita alatt áll. Válaszolj a Stripe-felületen a Stripe határideje előtt. A megnyert vita vagy a lekérdezésként lezárt vita felszabadítja a visszatartott rendelést, és kézbesíti; az elvesztett vita miatt a rendelés visszatérítettnek számít. A kézbesített rendelés mindkét esetben kézbesített marad.",
      },
      { type: "note", text: "Te vagy az eladója mindennek, amit a boltod értékesít, ezért a visszatérítéseket és visszaterheléseket magad kezeled, a saját Stripe-fiókodban." },
    ],
  },
  {
    section: "Rendelések és pénz",
    slug: "fees-and-payouts",
    title: "Jutalékok és kifizetések",
    summary: "Mennyit fizetsz, és hogyan kapod meg a pénzt.",
    blocks: [
      {
        type: "p",
        text: `A bolt megnyitása ingyenes. A quickshop minden eladásból platformjutalékot von, amely a bolt tulajdonosának csomagjától függ: ${FEE} a Free, ${PRO_FEE} a Pro és ${PLANS.NETWORK.feePercent === 0 ? "nulla" : NETWORK_FEE} a Network csomagban. A Stripe hozzáadja a saját feldolgozási díját, amelyet a Stripe-egyenlegedből von le. A „Pénztárca” oldal megmutatja a rád vonatkozó jutalékot, az egyedi mértéket is, ha ilyet egyeztettek veled.`,
      },
      {
        type: "p",
        text: "A Stripe a platformjutalékot az eladás pillanatában vonja le, így később nincs mit fizetni. A rendelés visszatérítése a quickshopból visszaadja neked a jutalékot. Az ingyenes rendeléseknek nincs díjuk. Havonta egy dokumentumot kapsz az előző hónapban kifizetett jutalékokról; lásd: [Számlák és visszaigazolások](#invoices).",
      },
      {
        type: "p",
        text: "A Stripe automatikusan kifizeti az egyenleget a bankszámládra a szokásos ütemezése szerint. Nincs kifizetési kérelem, és nem kell a quickshopra várni. A „Pénztárca” megmutatja a bevételedet minden pénznemben a visszatérítések után, valamint az utolsó 30 napodat.",
      },
      { type: "note", text: "Te vagy az eladója mindennek, amit a boltod értékesít, ezért az adókat, visszatérítéseket és visszaterheléseket a saját oldaladon, a saját Stripe-felületeden intézed." },
    ],
  },
  {
    section: "Rendelések és pénz",
    slug: "invoices",
    title: "Számlák és visszaigazolások",
    summary: "Milyen dokumentumokat kapsz te és a vásárlóid.",
    blocks: [
      {
        type: "p",
        text: "Három fajta fizetéshez készül dokumentum: amit a játékosok a boltjaidnak fizetnek, ahol az eladó te vagy, valamint amit te fizetsz a csomagodért és az eladásaidból levont jutalékokért, ahol az eladó a quickshop.",
      },
      { type: "heading", text: "Visszaigazolások a vásárlóknak" },
      {
        type: "list",
        items: [
          "Minden kifizetett rendelésről a quickshop visszaigazoló e-mailt küld arra a címre, amelyet a vásárló a Stripe-ban megadott: a tételek, az összeg, a rendelés azonosítója és a Stripe-visszaigazolás linkje, amely a cégednevet és a Stripe-fiókod nyilvános adatait mutatja.",
          "A Stripe is küldhet saját visszaigazolást. A Stripe-felületen kapcsold be a „Successful payments” és a „Refunds” beállítást a „Settings”, „Customer emails” részben, és állítsd be az arculatot és a nyilvános cégadatokat; ezt látják a vásárlók.",
          "Az ingyenes rendeléseknek nincs fizetésük, ezért visszaigazolásuk sincs.",
        ],
      },
      { type: "heading", text: "Számlák a vásárlóknak" },
      { type: "p", text: "Alapértelmezés szerint ki van kapcsolva. Kapcsold be az „SZÁMLÁK A VÁSÁRLÓKNAK” beállítást a „Pénztárca” oldalon, és a Stripe a Stripe-fiókodról kifizetett számlát állít ki minden fizetéshez." },
      {
        type: "list",
        items: [
          "A fizetés ilyenkor számlázási címet kér, és lehetővé teszi a vásárlást cégként, cégnévvel és adószámmal, amelyek a számlára kerülnek.",
          "A számla a Stripe-ban megadott számlabeállításaidat használja: a sorszámozást és az előtagot, a láblécet, az arculatot és az adószámodat. Állítsd be őket a Stripe-felületen a „Settings”, „Billing”, „Invoices” részben, mielőtt ezt bekapcsolod.",
          "A visszaigazoló e-mail a számla PDF-jére linkel. A Stripe magától is elküldi a számlát, ha a „Successful payments” be van kapcsolva.",
          "A Stripe díjat számít fel minden így kiállított számláért, a Stripe-egyenlegedből.",
          "Ez a beállítás a Stripe-fiókodhoz tartozik, ezért a quickpay eladásaira is vonatkozik, és a módosítás után egy perccel indított fizetésekre érvényes.",
          "Ha ki van kapcsolva, a számlát igénylő vásárló tőled kéri, te pedig a könyvelőprogramodban vagy a Stripe-felületen állítod ki. A rendelés megmutatja az e-mail-címét.",
        ],
      },
      { type: "heading", text: "Visszatérítések és helyesbítő számlák" },
      {
        type: "p",
        text: "A teljes visszatérítés e-mailt küld a vásárlónak arról, hogy a pénze visszajön, a Stripe-visszaigazolással. Ha a fizetéshez számla tartozik, a quickshop a Stripe-fiókodban helyesbítő számlát állít ki minden visszatérítéshez, a Stripe-felületen végzettekhez is, a visszatérítésről szóló e-mail pedig linkel rá. A részleges visszatérítésekhez a visszatérített összegről szóló helyesbítő számla készül, e-mail nélkül. Az a helyesbítő számla, amelyet nem sikerült kiállítani, a naplóba kerül, és a Stripe-felületen a számlából kiállítható.",
      },
      { type: "heading", text: "A csomagodról szóló számlák" },
      {
        type: "list",
        items: [
          "Minden Pro vagy Network fizetéshez számla készül a fizetéskor választott pénznemben: PLN, EUR vagy USD. Az „Fiók”, „Számlák” felsorolja őket PDF-fel és a Stripe-számlaoldalra mutató linkkel, valamint minden visszatérített összegre helyesbítő számlát, a részlegesre is.",
          "A Pro és a Network közötti váltást a Stripe arányosan számolja el, a számla ezt mutatja.",
          "A fizetés vezeték- és keresztnevet, valamint számlázási címet kér. A cégnév és az adószám nem kötelező: magánszemélyként üresen hagyod őket, a dokumentumok pedig csak a nevedet és a címedet mutatják. A „Számlázási adatok” megnyitja a Stripe számlázási oldalát, ahol a későbbi dokumentumokra módosíthatod őket.",
        ],
      },
      { type: "heading", text: "A platformjutalékokról szóló dokumentumok" },
      {
        type: "list",
        items: [
          "Minden hónap második napján minden eladó, aki az előző hónapban jutalékot fizetett, kap egy dokumentumot, amely ezeket külön sorolja fel alkalmazásonként, quickshop és quickpay szerint, és pénznemenként.",
          "A jutalékokat már levonták minden eladásból, ezért a dokumentum kifizetettként készül. Nincs mit fizetni.",
          "A Stripe-dokumentum egy pénznemre szól, ezért több pénznemű eladásnál pénznemenként egy dokumentumot kapsz.",
          "Az „Fiók” oldal „Számlák” részében láthatók, a csomagszámlák alatt, PDF-fel.",
        ],
      },
      {
        type: "p",
        text: "A csomagszámlák, a jutalékdokumentumok és a hozzájuk tartozó helyesbítő számlák tartalmazzák a kiállító nevét és címét, valamint azt a tájékoztatást, hogy a kiállító a lengyel áfatörvény 113. cikkének (1) bekezdése alapján mentesül az áfa alól, ezért nem tüntetnek fel áfát, és nem is számítanak fel.",
      },
      {
        type: "note",
        text: "Te vagy az eladó a boltjaidban, ezért az eladásaid áfája és más adói a te oldaladon vannak, a quickshop pedig nem számít fel adót a fizetéseidre. A platformjutalék minden fizetésnél látható a Stripe-felületen alkalmazásdíjként (application fee).",
      },
    ],
  },
  {
    section: "Rendelések és pénz",
    slug: "analytics",
    title: "Értékesítés és statisztikák",
    summary: "Hogyan olvasd az értékesítési grafikonokat.",
    blocks: [
      {
        type: "p",
        text: "A bolt oldala az elmúlt 7, 30, 90 vagy 365 nap értékesítési grafikonját mutatja a bevétellel, a rendelések számával (az ingyenesekkel együtt), és mindkettő változásával az ugyanennyi nappal korábbi időszakhoz képest. A visszatérített rendeléseket mindenütt kihagyja.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Értékesítési grafikonok", `${ANALYTICS_DAYS.BASIC} nap`, `${ANALYTICS_DAYS.PRO} nap`, `${ANALYTICS_DAYS.NETWORK} nap`],
          ["Tartományok", "7d és 30d", "7d, 30d és 90d", "7d, 30d, 90d és 365d"],
          ["Összehasonlítás az előző időszakkal", "7d", "7d és 30d", "7d, 30d és 90d"],
        ],
      },
      {
        type: "p",
        text: "A grafikon alatti csempék - az utolsó 24 óra, 7 nap, 30 nap és az összbevétel - nem függnek a csomagtól. A felület főoldala azoknak a boltoknak az összegét mutatja, amelyeknek a tulajdonosa vagy, a veled megosztottak nélkül: a boltok számát, az eladott termékeket (a nem visszatérített rendelések), a bevételt és az utolsó 30 napodat. Az előzmények csak a grafikonokat korlátozzák; egyik csomag sem töröl rendeléseket.",
      },
    ],
  },
  {
    section: "Rendelések és pénz",
    slug: "payment-methods",
    title: "Fizetési módok",
    summary: "Milyen fizetési módokat látnak a vásárlók, és hogyan adhatsz hozzá továbbiakat.",
    blocks: [
      {
        type: "p",
        text: "A fizetés a saját Stripe-fiókodon fut, a Stripe pedig kiválasztja, mely módokat mutassa minden vásárlónak: azokat, amelyek be vannak kapcsolva a fiókodon, és illenek a vásárló országához, a bolt pénznemához és az összeghez. A kártyák, az Apple Pay és a Google Pay szinte mindenhol működnek. A helyi módok, például a BLIK, a Przelewy24, az iDEAL, a Bancontact és az EPS ott jelennek meg, ahol illenek.",
      },
      {
        type: "p",
        text: "A „Pénztárca” oldal felsorolja a fiókodon aktív módokat, valamint azokat, amelyek be vannak kapcsolva, de még a Stripe-ra várnak. A „Továbbiak bekapcsolása a Stripe-ban” megnyitja a Stripe-felületet a „Settings”, „Payment methods” részben. Egyes módokhoz további adatokra van szükség tőled, mielőtt a Stripe aktiválja őket.",
      },
      {
        type: "table",
        columns: ["Mód", "A bolt pénzneme", "Jó tudni"],
        rows: [
          ["Kártyák, Apple Pay, Google Pay, Link", "Bármelyik", "Az Apple Pay és a Google Pay azokon az eszközökön és böngészőkben jelenik meg, ahol a vásárló beállította őket."],
          ["BLIK", "PLN", "A lengyelországi vásárlók a bankalkalmazás kódjával erősítik meg a fizetést."],
          ["Przelewy24", "PLN vagy EUR", "Gyors online átutalások Lengyelországban."],
          ["iDEAL", "EUR", "Online banki fizetések Hollandiában."],
          ["Bancontact", "EUR", "Kártyás és alkalmazásos fizetések Belgiumban."],
          ["EPS", "EUR", "Online banki fizetések Ausztriában."],
          [
            "SEPA csoportos beszedési megbízás és más beszedési megbízások",
            "A módtól függ",
            "A fizetés elszámolása több napig tart. A rendelés csak ekkor rögzül és kerül kézbesítésre. A fizetés elrejti ezeket a módokat, ha felhasználási korláttal rendelkező promóciós kódot használtak.",
          ],
        ],
      },
      { type: "heading", text: "Nem elérhető" },
      {
        type: "list",
        items: [
          "PayPal. A Stripe-on keresztül a PayPal csak azoknak a marketplace-eknek érhető el, amelyek maguk fogadják a fizetéseket. A Stripe nem kínálja olyan platformoknak, mint a quickshop, ahol minden eladó közvetlenül a saját fiókjára fogad fizetést.",
          "paysafecard. A Stripe nem támogatja a paysafecardot. Ehhez külön megállapodás kellene a paysafecarddal és a Stripe-on kívüli fizetési útvonal, amellyel a quickshop nem rendelkezik.",
        ],
      },
      { type: "heading", text: "Visszatérítések" },
      {
        type: "p",
        text: "A visszatérítés arra a módra megy vissza, amellyel a vásárló fizetett. A kártyától eltérő módoknál a Stripe-nak elegendő elérhető egyenlegre van szüksége a fiókodon, különben a visszatérítés nem sikerül, ahelyett hogy várna. A BLIK, a Przelewy24, az iDEAL, a Bancontact és az EPS azonnal megerősíti a fizetést, ezért a kézbesítés ugyanolyan gyors, mint kártyánál.",
      },
    ],
  },
  {
    section: "Eladói kisokos",
    slug: "healthy-stripe-account",
    title: "Tartsd rendben a Stripe-fiókodat",
    summary: "Apró beállítások, hogy a kifizetések folyjanak, a viták pedig ritkák legyenek.",
    blocks: [
      {
        type: "p",
        text: "A Stripe figyelmesen követi a digitális tárgyakat értékesítő fiókokat. A legtöbb gond egy olyan vásárlóval kezdődik, aki nem ismeri fel a fizetést, vagy nem tud kapcsolatba lépni veled. Ezek a beállítások pár percig tartanak a Stripe-felületen, és a legtöbbet megelőzik.",
      },
      {
        type: "list",
        items: [
          "A kivonaton megjelenő leírás. A „Settings”, „Business details” részben add meg azt a nevet, amelyet a játékosaid ismernek, például a szervered nevét. A vásárlók ezt látják a bankszámlakivonaton, és az a név, amelyet senki nem ismer fel, a viták gyakori oka.",
          "Kapcsolattartó e-mail és weboldal. Add hozzá a nyilvános adatokhoz a kapcsolattartó e-mail-címet, a telefonszámot, ha van, és a bolt linkjét. A Stripe ezeket mutatja a visszaigazolásokon. A Mojang irányelvei azt is megkövetelik, hogy a vásárlók másképp is kapcsolatba léphessenek veled, mint csevegőn vagy fórumlinken keresztül.",
          "Egyértelmű termékek. Írd le pontosan, mit ad a csomag, melyik szerveren és mennyi időre. A „30 napos VIP a Survivalon: /hat és arany becenév” jobb, mint a „VIP”.",
          "Visszatérítési szabályok. Tedd közzé őket a boltban és a szerver szabályzatában, és tartsd magad hozzájuk. Lásd: [Kiskorúak és visszatérítések](#minors-and-refunds).",
          "A kézbesítések nyoma. Minden rendelés tárolja a játékos nevét, a vásárló e-mail-címét, a kézbesítés idejét és a lefuttatott parancsokat. Őrizd meg a szervernaplókat is. Ezek a bizonyítékaid, ha egy fizetésből vita lesz.",
          "Válaszolj a Stripe-nak. Ha a Stripe dokumentumokat vagy adatokat kér, válaszolj gyorsan. A „Pénztárca” oldal megmutatja, mikor vár a Stripe valamire.",
          "Tartsd ritkán a vitákat. A kártyatársaságok a sok vitával rendelkező cégeket megfigyelési programokba sorolják. Tévedés esetén téríts vissza, mielőtt a vásárló a bankjához fordul.",
        ],
      },
      { type: "note", text: "A Stripe-fiók a tiéd, és közvetlenül rá vonatkoznak a Stripe feltételei. A quickshop nem tudja feloldani a korlátozást, amelyet a Stripe a fiókra ró." },
    ],
  },
  {
    section: "Eladói kisokos",
    slug: "disputes",
    title: "Viták és visszaterhelések",
    summary: "Mi történik, ha a vásárló a bankjához fordul, és hogyan válaszolj.",
    blocks: [
      {
        type: "p",
        text: "A vita, vagyis a visszaterhelés (chargeback) akkor kezdődik, amikor a vásárló arra kéri a bankját, hogy vonja vissza a kártyás fizetést. A Stripe azonnal levonja az egyenlegedből a vita összegét és az esetleges vitadíjat, majd tájékoztat erről. Ilyenkor elfogadod a vitát, vagy a határidő előtt bizonyítékot küldesz, ami általában 7-21 nap a kártyatársaságtól függően. A vásárló bankja dönt.",
      },
      {
        type: "p",
        text: "A vásárlók általában a fizetés után körülbelül 120 napig indíthatnak vitát. A quickshop a rendelést „Vitatott” állapotúnak jelöli, és ha még nem volt kézbesítve, visszatartja, amíg a Stripe le nem zárja a vitát.",
      },
      { type: "heading", text: "Hogyan válaszolj egy vitára" },
      {
        type: "steps",
        items: [
          "Nyisd meg a vitát a Stripe-felületen, és jegyezd fel az okát és a határidejét.",
          "Nyisd meg a rendelést a quickshopban. Jegyezd fel a játékos nevét, a vásárló e-mail-címét, a rendelés és a kézbesítés idejét, valamint a lefuttatott parancsokat.",
          "Adj hozzá bizonyítékot arra, hogy a játékos megkapta a vásárlást: a parancsokat tartalmazó szervernaplókat, azt, hogy a játékos a vásárlás után belépett a szerverre, és használta, amit megvett.",
          "Add hozzá a visszatérítési szabályaidat és a vásárlóval váltott üzeneteket.",
          "Írj rövid, tárgyszerű összefoglalót, és küldd el. A Stripe csak egy választ fogad el, ezért mindent egyszerre csatolj.",
        ],
      },
      {
        type: "table",
        columns: ["Ok", "Mi segít"],
        rows: [
          [
            "Csalás (Fraudulent)",
            "Bizonyíték arra, hogy a kártyatulajdonos játékosa vásárolt: ugyanaz a játékos lépett be a szerverre a vásárlás előtt és után, használta a tárgyakat, vagy korábban már gond nélkül vásárolt. Ha a fizetést 3D Secure erősítette meg, a Stripe ezt helyetted csatolja.",
          ],
          ["A termék nem érkezett meg (Product not received)", "A rendelés oldalán látható kézbesítési idő és parancsok, valamint a szervernaplók, amelyeken látszik, hogy a tárgyak megérkeztek."],
          ["Elfogadhatatlan termék (Product unacceptable)", "A termék vásárláskori leírása és az, amit a játékos kapott."],
          ["Fel nem ismert fizetés (Unrecognized)", "A kivonaton megjelenő leírásod, a visszaigazoló e-mail és a rendelés adatai. A vásárló gyakran egyszerűen nem ismerte fel a nevet."],
          ["Duplikátum (Duplicate)", "Bizonyíték arra, hogy minden fizetés külön rendelés volt, vagy a duplikátum visszatérítése."],
          ["Fel nem dolgozott jóváírás (Credit not processed)", "A visszatérítési szabályaid és az ok, amiért ez a rendelés nem volt jogosult, vagy a visszatérítés bizonyítéka."],
        ],
      },
      { type: "heading", text: "Lekérdezések" },
      {
        type: "p",
        text: "Egyes viták lekérdezéssel kezdődnek, vagyis információkéréssel a visszaterhelés előtt. Mindig válaszolj rá. A figyelmen kívül hagyott lekérdezés általában visszaterheléssé válik, amelyet nem lehet megnyerni.",
      },
      { type: "heading", text: "Mikor fogadd el" },
      {
        type: "p",
        text: "Ha a vásárlónak igaza van, vagy az összeg nem éri meg az idődet, fogadd el a vitát. Az elvesztett vita itt visszatérítésnek számít, a visszatartott rendelés pedig ilyenkor soha nem lesz kézbesítve. A visszatérítés, mielőtt a vásárló vitát indít, teljesen elkerülhetővé teszi a vitadíjat.",
      },
    ],
  },
  {
    section: "Eladói kisokos",
    slug: "minors-and-refunds",
    title: "Kiskorúak és visszatérítések",
    summary: "Sok játékos 18 évnél fiatalabb. Készülj fel erre.",
    blocks: [
      {
        type: "p",
        text: "Sok Minecraft-játékos gyerek vagy tinédzser, és van, aki a szülő kártyájával fizet, megkérdezés nélkül. Ha a szülő meglátja a terhelést, gyakran felhívja a bankot, te pedig csalásra hivatkozó vitát kapsz, amelyet nehéz megnyerni. Az egyértelmű szabályok és a gyors visszatérítés kevesebbe kerülnek, mint egy elvesztett vita.",
      },
      {
        type: "list",
        items: [
          "Írd le a visszatérítési szabályokat, és tedd közzé őket a boltban és a szerver szabályzatában. Írd meg, mikor térítesz vissza, például a kártyatulajdonos engedélye nélküli fizetésnél, a soha meg nem érkezett rendelésnél vagy a duplikátumnál.",
          "Írd ki, hogy a 18 évnél fiatalabb játékosoknak vásárlás előtt szülői vagy gondviselői engedélyre van szükségük.",
          "Ha egy szülő olyan vásárlásról szól, amelyhez nem járult hozzá, téríts vissza a rendelésért, majd távolítsd el a tárgyakat a játékban. A gyors visszatérítés általában megállítja a vitát.",
          "A visszatérítési kérésekre válaszolj gyorsan, e-mailben. A Mojang irányelvei azt is megkövetelik, hogy a vásárlók hozzáférjenek a fizetéseik és vásárlásaik előzményeihez; az „Rendelések” oldal a játékos nevével megtalálja minden rendelését.",
          "Egyes országokban a fogyasztóknak joguk van elállni az online vásárlástól, az azonnal kézbesített digitális tartalomra különleges szabályokkal. Hogy mi érvényes, attól függ, hol vagy te és a vásárlóid, ezért nézd meg a helyi fogyasztóvédelmi szabályokat.",
        ],
      },
      {
        type: "note",
        text: "A rendelés oldalán a „Rendelés visszatérítése” a teljes összeget visszatéríti a vásárlónak, a quickshop pedig visszaadja neked a jutalékát. Ez nem vonható vissza, a már kézbesített tárgyak pedig a játékban maradnak, hacsak el nem távolítod őket.",
      },
    ],
  },
  {
    section: "Eladói kisokos",
    slug: "fraud",
    title: "Csalás, Radar és 3D Secure",
    summary: "Tartsd távol a boltodtól a lopott kártyákat.",
    blocks: [
      {
        type: "p",
        text: "A másodpercek alatt kézbesített digitális tárgyak vonzzák a lopott kártyákat. Egy csalási vita a fizetésedbe, a tárgyakba és egy díjba kerül, ezért érdemes a csalást korán megállítani.",
      },
      { type: "heading", text: "Mit tesz a Stripe" },
      {
        type: "list",
        items: [
          "A Radar, a Stripe csalásfelismerő rendszere, ellenőrzi a kártyás fizetéseket, és blokkolja a legkockázatosabbakat. A quickshopos fizetések közvetlenül a te fiókodon mennek, ezért a saját Radar-beállításaid és szabályaid érvényesek.",
          "A 3D Secure arra kéri a vásárlót, hogy a bankjánál erősítse meg a fizetést, általában a bankalkalmazásban. A fizetés használja, ha a bank vagy jogszabály, például az európai erős ügyfél-hitelesítés (SCA) megköveteli, és ha a Radar kéri.",
          "Ha egy 3D Secure által megerősített fizetésből később csalási vita lesz, a veszteség általában a kártya bankjára száll. A Stripe ezt egyetlen fizetésre sem garantálja.",
          "A Radar for Fraud Teams, a Stripe fizetős kiegészítője, lehetővé teszi saját szabályok írását, például 3D Secure megkövetelését egy összeg felett, vagy azoknak az országoknak a tiltását, ahová soha nem értékesítesz.",
        ],
      },
      { type: "heading", text: "A lopott kártya jelei" },
      {
        type: "list",
        items: [
          "Egy játékostól több rendelés egymás után, mindegyik más kártyával vagy más e-mail-címmel.",
          "Egy vadonatúj játékos, aki rögtön a legdrágább csomagokat veszi.",
          "Sok apró fizetés, ami azt jelentheti, hogy valaki kártyákat tesztel.",
          "Egy e-mail-cím, amelynek semmi köze a játékoshoz, vagy egy eldobható cím.",
        ],
      },
      { type: "heading", text: "Mit tegyél" },
      {
        type: "list",
        items: [
          "Téríts vissza a csalásnak tartott fizetést, mielőtt vita lesz belőle, és távolítsd el a tárgyakat. A visszatérítés kevesebbe kerül, mint a vita.",
          "Nézd át a Radar által megjelölt fizetéseket a Stripe-felületen.",
          "Tiltsd ki azokat a játékosokat, akik tovább próbálkoznak. A vita alatt álló, még nem kézbesített rendelés visszatartott marad, amíg a Stripe le nem zárja a vitát.",
        ],
      },
    ],
  },
  {
    section: "Eladói kisokos",
    slug: "minecraft-rules",
    title: "Mit adhatnak el a Minecraft-szerverek",
    summary: "A Mojang irányelvei egyszerű szavakkal.",
    blocks: [
      {
        type: "p",
        text: "Ha bármit árulsz egy Minecraft-szerveren, rád vonatkoznak a Mojang Minecraft Usage Guidelines irányelvei, és a Mojang dönt arról, hogy egy bevételszerzési mód megfelel-e nekik. Ez egy rövid összefoglaló. Olvasd el a teljes irányelveket a minecraft.net/usage-guidelines oldalon, mert időnként változnak.",
      },
      { type: "heading", text: "Eladhatsz" },
      {
        type: "list",
        items: [
          "Hozzáférést a szerverhez, mindenkinek ugyanazon az áron, és ugyanolyan hozzáféréssel mindenkinek, aki fizet.",
          "Kozmetikumokat, például sapkákat, háziállatokat, részecskéket, csevegőszíneket vagy becenévjelvényeket. Köpenyeket nem, és semmit, ami a Minecraft köpenyére hasonlít.",
          "A játékmenetet befolyásoló kiegészítőket, amennyiben nem rontják el a játékot a többi játékos számára, és nem adnak előnyt a versengésben.",
          "Játékbeli pénznemet, ha nem lehet kifizetni, más szerverekre átvinni vagy valódi pénzre váltani, és nem hasonlít a Minecoinsra.",
          "Adományokat, amennyiben az adományozó nem kap semmit, amit csak ő használhat. A gyűjtési cél elérése utáni, az egész szervernek szóló jutalmak rendben vannak.",
        ],
      },
      { type: "heading", text: "Nem adhatsz el" },
      {
        type: "list",
        items: [
          "Előnyt a többi játékossal szemben, vagyis az úgynevezett pay-to-win-t: például erősebb fegyvert, páncélt vagy PvP-készleteket, illetve olyan haladást, amelyet mások fizetés nélkül nem érnek el.",
          "Köpenyeket vagy bármit, aminek köpenyre kell hasonlítania.",
          "Semmit, ami nem megfelelő minden korosztálynak. Az irányelvek a szerencsejátékot nem megfelelőnek nevezik, ezért gondold meg jól, mielőtt fizetős véletlenszerű jutalmakat, például ládakulcsokat árulnál.",
          "A szerverhez való hozzáférést másik termék vagy szolgáltatás birtoklásától függővé tenni.",
          "Úgy tenni, mintha a bolt hivatalos volna, vagy kapcsolódna a Mojanghoz vagy a Microsofthoz.",
        ],
      },
      { type: "heading", text: "Mit kell megmutatnod" },
      {
        type: "list",
        items: [
          "Egy „NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” jellegű közleményt a boltban, az oldalon és a hirdetésekben. A quickshop bolt a láblécben mutatja; tedd ki a saját oldalaidra is.",
          "Ki üzemelteti a szervert és árulja a tárgyakat, és hogyan lehet veled kapcsolatba lépni a vásárlásokkal kapcsolatban. A csevegőre vagy fórumra mutató link nem elég, ezért add meg az e-mail-címedet.",
          "Minden tartalmat és árat, mielőtt a játékos belép a szerverre vagy regisztrál.",
          "A fizetések és vásárlások előzményeit mindenkinek, aki fizetett neked. Ezt a visszaigazoló e-mailek és az „Rendelések” oldalad biztosítják.",
          "Hogy te felelsz a játékosaid adataiért és adatvédelméért.",
        ],
      },
    ],
  },
  {
    section: "Eladói kisokos",
    slug: "taxes",
    title: "Adók és az eladó szerepe",
    summary: "Te vagy az eladó. Mit jelent ez, nagy vonalakban.",
    blocks: [
      {
        type: "p",
        text: "A quickshop boltot, fizetést és kézbesítést ad, de az eladó te vagy. A fizetések a saját Stripe-fiókodon mennek, a vásárlók tőled vásárolnak, az eladásaid után fizetendő adók pedig a te oldaladon vannak. A quickshop nem számít fel adót a fizetéseidre, és semmit nem jelent be és nem számol el helyetted.",
      },
      { type: "heading", text: "Eladás magánszemélyként" },
      {
        type: "p",
        text: "Sok szerver-tulajdonos cég nélkül kezd, a Stripe pedig lehetővé teszi a magánszemélyként való regisztrációt. Sok országban azonban a nyereségszerzési céllal végzett rendszeres értékesítés vállalkozási tevékenységnek számít, akkor is, ha kicsi. Ez jelenthet regisztrációt, nyilvántartásvezetést, jövedelemadó fizetését a bevétel után, vagy áfa vagy forgalmi adó felszámítását. Egyes országokban vannak összeghatárok, amelyek alatt ezek a kötelezettségek részben nem érvényesek, a digitális tárgyaknál pedig a szabályok attól is függhetnek, hol lakik a vásárló.",
      },
      {
        type: "list",
        items: [
          "A rendszeres értékesítés vállalkozóvá tesz-e ott, ahol élsz, és kell-e regisztrálnod.",
          "Hogyan adóznak a bevételeid, és milyen nyilvántartást kell vezetned. Ebben segítenek a Stripe-jelentések és az „Rendelések” oldalad.",
          "Kell-e áfát, GST-t vagy forgalmi adót felszámítanod, mekkora összegtől, és mely vásárlóknak.",
          "A vásárlóknak adott formájú számlát vagy nyugtát kell-e kapniuk. A „Pénztárca” oldal „SZÁMLÁK A VÁSÁRLÓKNAK” beállítása azt eredményezi, hogy a számlákat a Stripe állítja ki helyetted.",
          "Ha 18 évnél fiatalabb vagy, előbb beszélj a szülőddel vagy gondviselőddel. Hogy lehet-e Stripe-fiókod vagy folytathatsz-e vállalkozást, a Stripe feltételeitől és a helyi jogtól függ.",
        ],
      },
      {
        type: "note",
        text: "Ezek általános információk, nem jogi vagy adótanács, a szabályok pedig országonként eltérnek. Mielőtt értékesíteni kezdesz, kérdezd meg a helyi adóhivatalt vagy egy könyvelőt, és tartsd meg a válaszukat írásban.",
      },
    ],
  },

  {
    section: "Fiók",
    slug: "plans",
    title: "Csomagok: Free, Pro és Network",
    summary: "Kezdd ingyen, és válts magasabbra, amikor növekszel.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Havi ár", "Ingyenes, örökre", planPrices("PRO"), planPrices("NETWORK")],
          ["Platformjutalék az eladásokból", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripe tranzakciós díjak", "A Stripe-nak fizeted", "A Stripe-nak fizeted", "A Stripe-nak fizeted"],
          ["A boltjaid", ...planCount("shops", "Korlátlan")],
          ["Szerverek boltonként", ...planCount("serversPerShop", "Korlátlan")],
          ["Látható termékek boltonként", ...planCount("activeProductsPerShop", "Korlátlan")],
          ["Csapattagok boltonként", ...planSeats("Csak a tulajdonos", "{n}, szerepkörökkel")],
          ["Értékesítési grafikonok", `${ANALYTICS_DAYS.BASIC} nap`, `${ANALYTICS_DAYS.PRO} nap`, `${ANALYTICS_DAYS.NETWORK} nap`],
          ["Termékek, fizetés, kézbesítés pluginnal, utalványok és kedvezménykódok", "Igen", "Igen", "Igen"],
          ["Változatok, termékcsomagok és készlet", ...planHas("advancedProducts", "Igen", "Nem")],
          ["Ütemezett akciók és közzététel", ...planHas("scheduledPromotions", "Igen", "Nem")],
          ["Haladó kedvezménykódok", ...planHas("advancedCoupons", "Igen", "Nem")],
          ["Prémium témák", ...planHas("premiumThemes", "Igen", "Nem")],
          ...(DOMAINS ? [["Saját domain", DOMAINS_ON_BASIC ? "Igen" : "Nem", "Igen", "Igen"]] : []),
          ["Bolt-widgetek és haladó megjelenés", ...planHas("advancedAppearance", "Igen", "Nem")],
          ["A „Powered by quickshop” elrejtése", ...planHas("branding", "Igen", "Nem")],
          ["Haladó riportok, CSV-exportok és boltmentés", ...planHas("exports", "Igen", "Nem")],
          ["Egyéni CSS", ...planHas("customCss", "Igen", "Nem")],
          ["Csapatszerepkörök", ...planHas("advancedRoles", "Igen", "Nem")],
          ["Csak olvasható REST API", ...planHas("apiAccess", "Igen", "Nem")],
          ["Az összes bolt és szerver áttekintése", ...planHas("networkManagement", "Igen", "Nem")],
          ["Elsőbbségi támogatás", ...planHas("prioritySupport", "Igen", "Nem")],
        ],
      },
      {
        type: "p",
        text: "A korlátlan azt jelenti, hogy a csomagnak nincs korlátja, méltányos használat mellett. Látható termék az, amelyik nincs elrejtve, egy szerver egy belső cím a szervermódokban, a csapattagokba pedig a függő meghívások is beleszámítanak. A Stripe tranzakciós díjai egyik csomagnak sem részei: a Stripe a saját Stripe-egyenlegedből vonja le őket.",
      },
      { type: "heading", text: "Mit tartalmaznak az egyes csomagok" },
      {
        type: "p",
        text: `A Free ${FREE_LIMITS.shops} boltot nyit ${FREE_LIMITS.serversPerShop} szerverrel és legfeljebb ${FREE_LIMITS.activeProductsPerShop} látható termékkel. Rangokat, kiteket és kulcsokat adsz el, amelyeket a plugin kézbesít, százalékos kedvezménykódokat adhatsz használati korláttal és lejárati dátummal, használod a standard témákat, a közleménysávot és a közösségi widgetet, és ${ANALYTICS_DAYS.BASIC} napos értékesítési grafikonokat látsz. Minden csomagban ott van a „Szerverek” oldal és minden rendelésnél a kézbesítés idővonala, a fizetéstől a szerverig, amely végrehajtotta. A boltot csak te kezeled.`,
      },
      {
        type: "p",
        text: `A Pro a növekvő szervereknek szól: legfeljebb ${PRO_LIMITS.shops} bolt, boltonként ${PRO_LIMITS.serversPerShop} szerver és ${PRO_LIMITS.activeProductsPerShop} látható termék, boltonként ${PRO_LIMITS.teamMembers} csapattag, ${ANALYTICS_DAYS.PRO} napos értékesítési grafikonok és ${PRO_FEE} platformjutalék. Ezeket adja hozzá:`,
      },
      {
        type: "list",
        items: [
          "Változatok és termékcsomagok: VIP 30, 90 és 365 napra egyetlen termék opcióiként, csomagba fogott termékek, és az eladás leáll az általad beállított készletnél.",
          "Ütemezett akciók és közzététel: egy akció vagy egy új termék az általad választott időpontban indul és ér véget.",
          "Haladó kedvezménykódok: fix összegű kedvezmény, kezdő dátum, minimális kosárérték, csak bizonyos termékekre vagy kategóriákra érvényes kódok és játékosonkénti korlát.",
          DOMAINS
            ? "Prémium témák, saját domain, bolt-widgetek eladási céllal és legutóbbi vásárlásokkal, valamint haladó megjelenési beállítások."
            : "Prémium témák, bolt-widgetek eladási céllal és legutóbbi vásárlásokkal, valamint haladó megjelenési beállítások.",
          "Haladó riportok, a rendelések és eladások CSV-exportja és az egész bolt biztonsági mentése.",
          "Márkabeállítások, például a „Powered by quickshop” elrejtése a boltodban.",
        ],
      },
      {
        type: "p",
        text: `A Network a sok szerverrel és csapattal működő hálózatoknak szól: nincs platformjutalék (${NETWORK_FEE}), nincs csomagkorlát a boltokra, szerverekre és termékekre, boltonként ${NETWORK_LIMITS.teamMembers} csapattag és ${ANALYTICS_DAYS.NETWORK} napos értékesítési grafikonok. Mindent tartalmaz, ami a Pro csomagban van, és ezeket adja hozzá:`,
      },
      {
        type: "list",
        items: [
          "Csapatszerepkörök, így az ügyfélszolgálat a termékekhez és a kifizetésekhez való hozzáférés nélkül intézheti a rendeléseket és a kézbesítéseket.",
          "Csak olvasható REST API a saját eszközeidhez és irányítópultjaidhoz.",
          "Egyéni CSS bármelyik téma fölött.",
          "Egyetlen áttekintés az összes boltodról és szerveredről.",
          "Elsőbbségi támogatás.",
        ],
      },
      {
        type: "p",
        text: "Az adminisztrátor Pro vagy Network csomagot is adományozhat a fióknak, lejárati dátummal vagy anélkül. Az „Fiók” oldal ilyenkor adományozottként mutatja a csomagot és azt, meddig érvényes; a fizetett és az adományozott csomag közül a magasabbat kapod, az adományozás végén pedig újra a fizetett csomag érvényes.",
      },
      {
        type: "p",
        text: "A fizetős csomagért PLN, EUR vagy USD pénznemben fizetsz. A fizetés a böngésző nyelve alapján javasol pénznemet, te pedig megváltoztathatod; az előfizetés és a számlái ebben a pénznemben maradnak. A Stripe feldolgozási díjai minden csomagban érvényesek, a veled egyeztetett egyedi jutalék pedig felváltja a csomag mértékét.",
      },
      {
        type: "p",
        text: "A fizetés, a kifizetések, a plugin, a szervermódok, az utalványok, a MOTD és a Look oldal minden csomagban ugyanúgy működik. Egyik csomag sem töröl rendeléseket; a grafikonelőzmények csak azt korlátozzák, amit a grafikonok mutatnak.",
      },
      { type: "heading", text: "Csomagváltás" },
      {
        type: "p",
        text: "Nyisd meg az „Fiók” oldalt, majd a „Csomagok megtekintése” vagy a „Csomag kezelése” gombot. Free csomagról a Pro vagy a Network kiválasztása Stripe-fizetést nyit meg, amely számlázási címet kér; a cégnév és az adószám nem kötelező. A csomag a fizetés megerősítése után vált, és havonta megújul, amíg le nem mondod.",
      },
      {
        type: "p",
        text: "Fizetős csomagnál a „Váltás a(z) Pro csomagra” vagy a „Váltás a(z) Network csomagra” megnyit egy Stripe-oldalt, amely a megerősítés előtt megmutatja a számlázási időszak hátralévő részére arányos összeget. Az előfizetés megtartja a pénznemét; ha másikban akarsz fizetni, mondd le a csomagot, és indíts újat, amikor a régi lejár.",
      },
      { type: "p", text: "A „Váltás a Free csomagra” megnyitja a Stripe számlázási oldalát, ahol lemondhatod a csomagot. A csomag a kifizetett időszak végéig működik, az „Fiók” oldal pedig megmutatja, meddig." },
      { type: "p", text: "Minden fizetéshez számla készül, amely az „Fiók” oldal „Számlák” részében látható PDF-fel. Lásd: [Számlák és visszaigazolások](#invoices)." },
      {
        type: "p",
        text: `A kisebb csomagra váltás semmit sem töröl. Az új korlátok feletti boltok, szerverek, termékek és csapattagok tovább működnek; csak újakat nem adhatsz hozzá, amíg a korlát felett vagy. A Free csomagra visszatérve az új eladások jutaléka ${FEE}, a hosszabb értékesítési grafikonok zárolódnak${DOMAINS && !DOMAINS_ON_BASIC ? ", a saját domainek nem nyitják meg többé a boltot, de mentve maradnak" : ""}, a prémium témájú boltok az alapértelmezett kinézetre váltanak, az egyéni CSS pedig nem érvényesül többé. A már beállított ütemezett akciók rendben lefutnak.`,
      },
      { type: "note", text: "A quickshopnak és a quickpaynek közös fiókja van, ezért egy csomag mindkettőre vonatkozik." },
    ],
  },
  {
    section: "Fiók",
    slug: "api",
    title: "REST API",
    summary: "Olvasd ki a rendeléseidet, termékeidet és eladásaidat a saját eszközeiddel.",
    blocks: [
      { type: "p", text: "A Network csomag egy csak olvasható REST API-t tartalmaz a saját boltjaidhoz. Használd Discord-bot, táblázat vagy saját irányítópult adatforrásaként. Soha semmit nem módosít a boltjaidban." },
      { type: "heading", text: "API-kulcsok" },
      { type: "p", text: `Nyisd meg a dashboardon az „Fiók” oldalt, és keresd meg a „Network API” részt. Válaszd az „Összes boltod” lehetőséget vagy egy boltot, majd kattints a „Új API-kulcs” gombra. A kulcs qsa_ előtaggal kezdődik, és teljes egészében csak egyszer látható, ezért azonnal másold ki. Legfeljebb ${MAX_API_KEYS} API-kulcsod lehet, láthatod, mikor használtad utoljára mindegyiket, és bármelyiket visszavonhatod.` },
      { type: "note", text: "Az API-kulcsok és a pluginkulcsok különállóak. Pluginkulcs soha nem működik a REST API-n, és API-kulcs soha nem működik a pluginban. Úgy bánj az API-kulcsokkal, mint a jelszavakkal." },
      { type: "p", text: "Egy bolthoz csak a tulajdonosa hozhat létre kulcsot. Azok a boltok, amelyek vezetésében csak csapattagként segítesz, nem részei az API-nak. A kulcs minden kérésnél ellenőrzi a csomagodat: ha a csomagod már nem tartalmaz API-hozzáférést, a kérések 403-as választ kapnak plan_feature kóddal, amíg újra Network csomagon nem vagy. Kulcsot bármelyik csomagon visszavonhatsz." },
      { type: "heading", text: "Kérések küldése" },
      { type: "p", text: "A kulcsot az Authorization fejlécben küldd, Bearer tokenként. Minden válasz JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Végpont", "Mit ad vissza"],
        rows: [
          ["GET /api/v1/shops", "A boltok, amelyeket a kulcs olvashat, a legrégebbitől: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Rendelések, a legújabbtól. limit (1 és ${ORDER_PAGE_MAX} között, alapértelmezés ${ORDER_PAGE_DEFAULT}), cursor (az előző oldal next_cursor értéke) és since (ISO 8601 dátum vagy unix másodperc; az ekkor vagy ezután létrehozott rendelések).`],
          ["GET /api/v1/shops/{id}/products", `Minden termék, a rejtettek is, állandó sorrendben. limit (1 és ${ORDER_PAGE_MAX} között, alapértelmezés ${ORDER_PAGE_DEFAULT}) és cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Bevétel és rendelésszám UTC naponként az utolsó days napra, a mait is beleértve, a visszatérített rendelések nélkül. days 1 és ${PLANS.NETWORK.analyticsDays} között, alapértelmezés 30.`],
        ],
      },
      { type: "p", text: "A rendelések és a termékek oldalakban érkeznek: { \"data\": [...], \"next_cursor\": \"...\" }. A következő oldalhoz küldd vissza a next_cursor értékét cursor-ként; ha null, nincs több oldal. A boltok { \"data\": [...] } formában, az eladások egyetlen { \"data\": {...} } objektumként érkeznek. Az időpontok unix másodpercek, az eladási napok YYYY-MM-DD dátumok, az összegek egyszerű számok." },
      {
        type: "list",
        items: [
          "Egy rendelés mezői: id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed és created_at. A vásárlók e-mail-címei soha nem részei az API-nak.",
          "Egy termék mezői: id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at és updated_at.",
          "Az eladások mezői: currency, days, revenue, orders és series, naponként egy { day, revenue, orders } bejegyzéssel.",
        ],
      },
      { type: "heading", text: "Hibák és korlátok" },
      { type: "p", text: "A hiba JSON error: true és message mezővel, és a legtöbb hiba code mezőt is tartalmaz." },
      {
        type: "table",
        columns: ["Állapot", "Jelentés"],
        rows: [
          ["400", "Egy paraméter érvénytelen (code bad_request), például a cursor, since vagy days értéke. Az üzenet megmondja, melyik."],
          ["401", "A kulcs hiányzik, hibás, visszavont, vagy nem API-kulcs (code unauthorized)."],
          ["403", "A csomagod nem tartalmaz API-hozzáférést (code plan_feature)."],
          ["404", "Ehhez a kulcshoz nincs ilyen id-jű bolt (code not_found): nem a tiéd, vagy a kulcs egy másik bolthoz tartozik."],
          ["429", `Túl sok kérés. Kulcsonként percenként ${API_REQUESTS_PER_MINUTE} kérés engedélyezett; várj annyi másodpercet, amennyit a Retry-After megad.`],
        ],
      },
    ],
  },
  {
    section: "Fiók",
    slug: "account",
    title: "A fiókod",
    summary: "Bejelentkezés, kulcsok, adatexport és a fiók törlése.",
    blocks: [
      {
        type: "p",
        text: "Discorddal jelentkezel be; jelszó nincs. Az „Fiók” oldal tartalmazza a csomagodat, a csomagszámlákat, a jutalékdokumentumokat és a helyesbítő számlákat az „Számlák” részben, az API-kulcsokat a „API-kulcsok” részben, a „Adataid lekérése” és a „Fiók törlése” gombot.",
      },
      { type: "heading", text: "Számlák" },
      {
        type: "p",
        text: "Az „Számlák” felsorolja a legfrissebb dokumentumaidat, legfeljebb 24 számlát és 24 helyesbítő számlát: a csomagszámlákat sorszámmal, dátummal, összeggel és állapottal („Kifizetve”, „Esedékes”, „Érvénytelenítve” vagy „Kifizetetlen”), a havi dokumentumokat a „PLATFORMDÍJAK” alatt, alattuk a helyesbítő számlákat, mindegyiket PDF-fel. A „Számlázási adatok” megnyitja a Stripe számlázási oldalát, ahol a későbbi dokumentumokon módosíthatod a nevet vagy cégnevet, a címet, az adószámot vagy az e-mail-címet; a cégnév és az adószám nem kötelező. A gomb akkor jelenik meg, ha már van számlázási profilod, vagyis az első csomagfizetés vagy az első jutalékdokumentum után.",
      },
      { type: "heading", text: "Töltsd le az adataidat" },
      {
        type: "p",
        text: "Az „Küldd el az adataimat e-mailben” elküldi a Discord-os e-mail-címedre azt a fájlt, amely mindent tartalmaz, ami a fiókodról a quickshopban és a quickpayben el van mentve - boltok, termékek, rendelések, szerverek, oldalak, eladások és vásárlások. Óránként kétszer kérheted.",
      },
      { type: "heading", text: "A fiók törlése" },
      {
        type: "p",
        text: "A quickshopnak és a quickpaynek közös fiókja van, ezért a törlés mindkettőt megszünteti, és nem vonható vissza. A következő oldal felsorol mindent, amit előbb rendezni kell, és megerősítésként egy kifejezés beírását kéri.",
      },
      {
        type: "list",
        items: [
          "Előbb töröld a boltjaidat. Ez véglegesen törli a rendeléseiket, ezért előtte töltsd le az adataidat.",
          "Mondd le a Pro vagy Network csomagot, és várd meg, amíg az előfizetés véget ér.",
          "A quickpay ügyeit, például a Discord-szerverekről érkező kifizetéseket, az oldalelőfizetéseket, a nyitott vitákat és a függő kifizetési kérelmeket a quickpayben rendezed.",
        ],
      },
      {
        type: "p",
        text: "Azonnal törlődnek: a Discorddal való bejelentkezés, az összes munkamenet, a plugin API-kulcsai, a mások boltjaiban lévő tagságaid, a neked küldött meghívások, valamint a neved, e-mail-címed, avatarod és Discord-felhasználóneved. A neved és az e-mail-címed nélkül megmaradnak: a quickpay eladási nyilvántartásai, amelyeket a könyvelési szabályok és a visszaterhelési szabályok megkövetelnek. Magát a Stripe-fiókot nem törli - azt a Stripe-ban kezeled. A későbbi újbóli bejelentkezés új, üres fiókot hoz létre.",
      },
    ],
  },
  {
    section: "Fiók",
    slug: "legal",
    title: "Feltételek, adatvédelem és sütik",
    summary: "A rád és a vásárlóidra vonatkozó dokumentumok és döntések.",
    blocks: [
      {
        type: "p",
        text: "A Felhasználási feltételek, az Eladói feltételek, az Adatfeldolgozási megállapodás, az Adatvédelmi tájékoztató és a Sütiszabályzat angolul és lengyelül jelent meg. A bolt létrehozása, a Stripe csatlakoztatása és egy csomag megvásárlása kéri az aktuális változatok elfogadását, ha azok megváltoztak.",
      },
      { type: "p", text: "Te vagy az eladó: a vásárlóid tőled vásárolnak, a quickshop pedig a fizetést a te Stripe-fiókodon bonyolítja. A bolt ezt közli a vásárlókkal a fizetés gomb mellett." },
      {
        type: "p",
        text: "A quickshop alapvető sütiket használ, hogy a bejelentkezés működjön. A látogatások Vercel Analytics általi számlálása csak az „Analitika elfogadása” gombra kattintás után kapcsol be; a „Analitika elutasítása” kikapcsolva hagyja. A választást bármikor módosíthatod a „Cookie settings” gombbal a Sütiszabályzat oldalán. Ezek a szabályzatok angolul és lengyelül olvashatók.",
      },
      {
        type: "note",
        text: "A quickshop nem hivatalos Minecraft-termék, a Mojang vagy a Microsoft nem hagyta jóvá, és nem is kapcsolódik hozzájuk. Gondoskodj róla, hogy amit értékesítesz, megfeleljen a Minecraft EULA-nak és a Mojang kereskedelmi felhasználásra vonatkozó irányelveinek.",
      },
    ],
  },

  {
    section: "Segítség",
    slug: "troubleshooting",
    title: "Hibaelhárítás",
    summary: "Gyakori problémák és teendők velük.",
    blocks: [
      { type: "heading", text: "A rendelés „Várakozik” állapotban áll" },
      {
        type: "list",
        items: [
          "Fut a szerver, és a bolt „Beállítások” oldala „Plugin csatlakozva” állapotot mutat? Ha nem, ellenőrizd a shopId-t és az apiKey-t, és írd be: /quickshop test, Velocityn pedig /quickshopv test.",
          "Nyisd meg a bolt „Szerverek” oldalát: felsorol minden szervert, amelynek a pluginja lekérdez, mikor jelentkezett utoljára mindegyik, és a rá váró rendeléseket. A rendelés saját oldala mutatja a kézbesítési előzményeket (elküldve, kézbesítve, újrapróbálva vagy kézzel megjelölve), az újabb plugin által utoljára jelentett hibát, és ha lehetséges, a „Kézbesítés újrapróbálása” gombot.",
          "Hálózatban: a rendelés SERVER értéke pontosan egyezik valamelyik backend serverInternalIp értékével, azonos kis- és nagybetűzéssel és porttal? A backend csak a saját címének szóló rendeléseket kapja, ezért az eltérés „Várakozik” állapotban hagyja a rendelést, a naplóban egyetlen sor nélkül. A mód címének módosítása átviszi a várakozó rendeléseit, ezért a serverInternalIp értékét is állítsd az új címre.",
          "A deliverToOfflinePlayers értéke false, a vásárló pedig offline? A rendelés akkor kézbesül, amikor belép a szerverre.",
          "A rendelés „Visszatartva” állapotú? A vita alatt álló fizetés a Stripe-ra vár.",
          "Nézd meg a szervernaplót. A plugin egyszer naplózza a hibás játékosnevű vagy az API számára túl nagy rendelés kihagyását (futtasd le a parancsait magad, majd „Jelölés kézbesítettként”). Az offline vásárlók miatt visszatartott rendelések csak debug: true esetén kerülnek a naplóba.",
          "A rendelés oldala azt mondja: „KÉZI KÉZBESÍTÉS”? A rendelés több szervert érint, és még a rendelésosztás előtt rögzült. Futtasd le a parancsait a megfelelő szervereken, majd „Jelölés kézbesítettként”.",
        ],
      },
      { type: "heading", text: "Üzenetek, amelyeket a játékosok látnak" },
      { type: "p", text: "A játékosok a bolt nyelvén látják az üzeneteket. Lent a magyar változatuk szerepel." },
      {
        type: "table",
        columns: ["Üzenet", "Miért", "Mit tegyél"],
        rows: [
          ["Ez a bolt még nincs nyitva", "A boltnak még nincs témája.", "Telepíts rá témát."],
          ["Ez a bolt még nem tud fizetést fogadni", "A Stripe nincs csatlakoztatva, vagy még nem kész.", "Fejezd be a Stripe-ot a „Pénztárca” oldalon."],
          ["A minimális rendelési érték ...", "A promóciós kódok utáni összeg kisebb a Stripe pénznemre vonatkozó minimumánál.", "Adj hozzá tárgyakat. Az ingyenes tárgyak 100%-os kóddal vagy utalvánnyal működnek."],
          [
            "Ez a rendelés kisebb a legkisebb fizetésnél, amelyet ez a bolt elfogadhat",
            "A kifizetési pénznemre átszámolva az összeg kisebb az adott pénznem minimumánál.",
            "Adj hozzá tárgyakat, vagy add meg a bolt árait a kifizetési pénznemben.",
          ],
          ["Ez a bolt zárva van", "Egy olyan bolt utalványa, amelynek tulajdonosa törölte a fiókját, vagy éppen törli.", "Nincs teendő; a bolt már nem ad át tárgyakat."],
          ["Már nem elérhető, eltávolítottuk a kosaradból", "A terméket az oldal betöltése után elrejtették vagy törölték.", "Nincs teendő; a többit továbbra is megveheted."],
          ["Add meg a játékosneved: 3-16 betű, szám vagy aláhúzásjel", "A név nem Java Edition név.", "Használd a pontos Minecraft-nevet."],
          ["Ez a kód érvénytelen / Ez a kód már elfogyott", "Hibás kód, vagy nincs több felhasználás.", "Ellenőrizd a „Kedvezménykódok” oldalon."],
          ["Ezzel a kóddal már van egy nyitott fizetésed", "A felhasználás egy befejezetlen fizetésnek van fenntartva.", "Fejezd be, vagy várj körülbelül 30 percet."],
          ["Ez az utalványkód érvénytelen / Ezt az utalványt már beváltották", "Hibás kód, vagy korábban használták.", "Ellenőrizd a „Utalványok” oldalon."],
          ["Nem sikerült elindítani a fizetést", "A Stripe elutasította a fizetést.", "Próbáld újra, vagy nézd meg a Stripe-fiókodat."],
          ["Too many requests (mindig angolul)", "Túl sok próbálkozás egy percen belül.", "Várj egy percet."],
        ],
      },
      { type: "heading", text: "Üzenetek, amelyeket te látsz" },
      {
        type: "table",
        columns: ["Üzenet", "Mit tegyél"],
        rows: [
          [
            "„Couldn't connect. Check your shopId and apiKey.” (a játékban)",
            "Másold ki mindkettőt újra a „Beállítások” oldalról. A törölt kulcs vagy egy másik boltra használt boltkulcs sem működik. Ha mindkettő helyes, a quickshop hibával válaszolt: próbáld újra kicsit később.",
          ],
          ["„quickshop is rate limiting this shop right now. Try again in ...” (a játékban)", "Percenként több mint 20 teszt ennél a boltnál. Várj annyit, amennyit megadott."],
          ["„Még egyetlen plugin sem csatlakozott”", "Még egyetlen plugin sem csatlakozott a quickshophoz ennél a boltnál. Ellenőrizd a konfigurációt, töltsd újra, majd teszteld."],
          ["„... includes up to ... stores. ... raises the limit.”", "A csomagod boltkorlátja. A boltjaid tovább működnek; törölj egyet, amelyre már nincs szükséged, vagy válts nagyobb csomagra az „Fiók” oldalon."],
          ["„A mai árfolyamot nem sikerült betölteni, ezért semmi nem változott”", "Az új pénznem mentéséhez árfolyam kell. Próbáld újra néhány perc múlva."],
          ["„... have an open Stripe dispute / are not delivered yet / are still open”", "A boltot még nem lehet törölni. Lásd: [Bolt beállításai](#shop-settings)."],
          ["„Ez a téma a Pro és Network csomagokkal jár”", "A prémium témákhoz Pro vagy Network csomag kell a bolt tulajdonosának fiókján."],
          ["„Csak a bolt tulajdonosa módosíthatja a témát”", "Kérd meg a tulajdonost, hogy telepítse."],
          ["„You can keep at most 10 credentials”", "Töröld a nem használt kulcsot az „Fiók” oldalon."],
        ],
      },
      { type: "p", text: "Semmi nem töltődik be? Az állapotoldal megmutatja, működik-e a quickshop, az API-ja és a saját domainek: https://status.kotelek.dev" },
      { type: "p", text: "Még mindig nem működik? Kérdezz a quickshop Discordján: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
