// Czech documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-i18n.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Czech versions show them.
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

export const CURRENCY_NAMES_CS = Object.freeze({
  PLN: "polský zlotý",
  EUR: "euro",
  USD: "americký dolar",
  GBP: "britská libra",
  CAD: "kanadský dolar",
  AUD: "australský dolar",
  CHF: "švýcarský frank",
  SEK: "švédská koruna",
  NOK: "norská koruna",
  DKK: "dánská koruna",
  CZK: "česká koruna",
  BRL: "brazilský real",
  JPY: "japonský jen",
});

export const LANGUAGE_NAMES_CS = Object.freeze({
  en: "angličtina",
  pl: "polština",
  de: "němčina",
  fr: "francouzština",
  es: "španělština",
  it: "italština",
  pt: "portugalština (Brazílie)",
  nl: "nizozemština",
  sv: "švédština",
  nb: "norština",
  da: "dánština",
  fi: "finština",
  cs: "čeština",
  sk: "slovenština",
  hu: "maďarština",
  ro: "rumunština",
  tr: "turečtina",
  uk: "ukrajinština",
  ja: "japonština",
});

export const VARIABLE_DESCRIPTIONS_CS = Object.freeze({
  player: "Minecraftové jméno kupujícího",
  product: "Název tohoto produktu",
  price: "Cena jednoho kusu ve tvém obchodě, před slevovými kódy",
  currency: "Kód měny tvého obchodu",
  shop: "Název tvého obchodu",
  order_id: "ID objednávky, užitečné v logách a při pomoci kupujícím",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Žádná" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_CS[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_CS[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("cs-CZ");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("cs-CZ")} až ${max.toLocaleString("cs-CZ")}`];
});

const CUSTOM_DOMAIN = {
  section: "Prodej",
  slug: "custom-domain",
  title: "Vlastní doména",
  summary: "Otevři obchod na vlastní doméně, například shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Tvůj obchod může běžet na doméně, kterou vlastníš, například shop.example.com, místo odkazu quickshop. Platba, plugin i doručování fungují stejně, po zaplacení ve Stripe se kupující vrátí na tvou doménu a odkaz quickshop dál funguje.",
    },
    { type: "heading", text: "Nastavení" },
    {
      type: "steps",
      items: [
        "Otevři „Nastavení“ obchodu, najdi „Vlastní doména“, zadej doménu a klikni na „Přidat doménu“. Panel ukáže, kde spravuješ DNS té domény, například v Cloudflare.",
        DOMAIN_CONNECT
          ? "Pokud panel nabízí „Připojit přes Cloudflare“, klikni, v případě potřeby se přihlas do Cloudflare a potvrď změnu. Cloudflare přidá oba záznamy s nastavením „DNS only“ a vrátí tě do „Nastavení“, kde se DNS ověří samo. Jinak, nebo pokud chceš, klikni na „Přidat záznamy ručně“."
          : "Přihlas se tam, kde spravuješ DNS té domény (u registrátora, v Cloudflare, OVH a podobně).",
        `${DOMAIN_CONNECT ? "Pro ruční přidání vytvoř" : "Vytvoř"} každý záznam přesně podle tabulky v panelu: typ, název, hodnota a v Cloudflare „Proxy status“ nastavený na „DNS only“.`,
        "Počkej pár minut a klikni na „Zkontrolovat DNS“. Když projdou oba testy, doména má stav „Live“.",
        "Otevři doménu. První návštěva může trvat několik sekund, protože se tehdy vystavuje certifikát HTTPS.",
      ],
    },
    { type: "heading", text: "Záznamy" },
    {
      type: "table",
      columns: ["Tvoje doména", "Záznam", "Hodnota", "Proxy"],
      rows: [
        ["Subdoména, např. shop.example.com", "CNAME s názvem shop", PROXY_HOST, "DNS only"],
        ["Hlavní doména, např. example.com", "Záznam A s názvem @", "IP adresa zobrazená v panelu", "DNS only"],
        ["Každá", "TXT s názvem _quickshop.shop (nebo _quickshop pro hlavní doménu)", "quickshop-verify= a kód zobrazený v panelu", "Bez proxy"],
      ],
    },
    {
      type: "p",
      text: "Záznam TXT potvrzuje, že doména patří tobě, a váže ji na tento obchod, takže ji nikdo jiný nemůže připojit. Nemaž ho. Názvy zadáváš relativně k tvé doméně, jak chce většina poskytovatelů DNS: shop, @ nebo _quickshop.shop. Pokud tvůj poskytovatel vyžaduje celý název, například _quickshop.shop.example.com, použij šedý název zobrazený v panelu pod každým záznamem.",
    },
    {
      type: "note",
      text: "V Cloudflare musí mít záznam CNAME nebo A nastaveno „DNS only“ (šedý obláček), nikdy „Proxied“ (oranžový obláček). Oranžový obláček skrývá adresu quickshop, takže „Zkontrolovat DNS“ neprojde a doména nedostane certifikát HTTPS. Panel píše „DNS only“ u každého záznamu, který má přepínač proxy.",
    },
    {
      type: "note",
      text: `Subdoména je nejjednodušší. U většiny poskytovatelů nemůže mít hlavní doména záznam CNAME, proto používá záznam A. ALIAS, ANAME nebo zploštění CNAME (CNAME flattening) na hlavní doméně, ukazující na ${PROXY_HOST}, také fungují. Obchod může běžet na vaší doméně (example.com) nebo na jedné její subdoméně (shop.example.com), ne hlubší, jako a.shop.example.com.`,
    },
    { type: "heading", text: "Jak dlouho to trvá" },
    {
      type: "p",
      text: "Většina poskytovatelů zveřejní nové záznamy za pár minut, někteří za několik hodin a ve vzácných případech to trvá až 48 hodin. „Zkontrolovat DNS“ pokaždé ověřuje záznamy znovu, takže pokud test ještě neprochází, klikni na něj později. Změněný záznam může zůstat v mezipaměti tak dlouho, jak byla dlouhá jeho stará TTL, proto při nastavování pomáhá TTL 300 sekund.",
    },
    { type: "heading", text: "Plány a tým" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Vlastní doména funguje v každém plánu."
        : "Vlastní doména je v plánech Pro a Network. Pokud se majitel obchodu vrátí na Free, doména přestane obchod otevírat, ale zůstane uložená a znovu funguje, jakmile má majitel Pro nebo Network.",
    },
    { type: "p", text: "Pouze majitel obchodu může doménu přidat, připojit, ověřit nebo odebrat. Přihlášení, panel a právní dokumenty se vždy otevírají na samotném quickshop." },
    { type: "heading", text: "Odebrání domény" },
    { type: "p", text: "Klikni na „Odebrat“ v „Nastavení“. Obchod okamžitě přestane na té doméně fungovat; potom smaž záznamy u svého poskytovatele DNS." },
    { type: "heading", text: "Řešení problémů" },
    {
      type: "table",
      columns: ["Co vidíš", "Řešení"],
      rows: [
        ["„Not pointing to quickshop yet: No CNAME record / No A record“", "Záznam chybí nebo ještě není zveřejněný. Zkontroluj jeho název a počkej pár minut."],
        ["„Přes proxy Cloudflare“", "Záznam má „Proxied“ (oranžový obláček). V Cloudflare ho uprav a nastav „Proxy status“ na „DNS only“ (šedý obláček)."],
        ["„Ukazuje jinam“", "Záznam CNAME nebo A má jinou hodnotu. Změň ji na hodnotu z panelu."],
        ["„Překáží jiný záznam“", "Další záznam A nebo záznam AAAA (IPv6) ukazuje jinam, takže část návštěvníků se do obchodu nedostane. Smaž záznam uvedený ve zprávě."],
        ["„TXT vlastnictví zatím nenalezen“", "Vytvoř záznam TXT s názvem a hodnotou z panelu a pak počkej pár minut."],
        ["„TXT vlastnictví má jinou hodnotu“", "Zkopíruj hodnotu z panelu znovu, bez uvozovek a mezer."],
        [
          "„Tato doména je připojena k jinému obchodu quickshop“",
          "Někdo ji přidal dříve. Pokud je doména tvoje, přidej zobrazený záznam TXT, smaž všechny ostatní záznamy TXT quickshop-verify= se stejným názvem, počkej pár minut a přidej doménu znovu: přejde na tvůj obchod.",
        ],
        ["„Hlavní domény zatím nejsou k dispozici“", "Použij subdoménu, například shop.example.com."],
        [
          "Varování o certifikátu nebo soukromí v prohlížeči",
          "Počkej minutu a obnov stránku; certifikát se vystavuje při první návštěvě. Pokud varování zůstává, klikni na „Zkontrolovat DNS“: doména musí mít stav „Live“.",
        ],
        ["Obyčejná stránka „Nenalezeno“ na doméně", "Doména nemá stav „Live“: ještě není ověřená, obchod ještě není otevřený, nebo majitel nemá Pro ani Network."],
      ],
    },
  ],
};

export const DOCS_CS = [
  {
    section: "První kroky",
    slug: "introduction",
    title: "Úvod",
    summary: "Co je quickshop a jak funguje prodej.",
    blocks: [
      {
        type: "p",
        text: "quickshop ti umožňuje prodávat předměty na tvém herním serveru - ranky, klíče, kity a cokoli dalšího - a vydává je automaticky ve chvíli, kdy hráč zaplatí. Dnes jsou podporovány servery Minecraft Java Edition na Spigot a Paper od 1.8.8, Folia od 1.20.1 a sítě BungeeCord, Waterfall a Velocity. Další hry přijdou později. Podrobnosti v článku [Podporované platformy](#platforms).",
      },
      {
        type: "p",
        text: "Celek má tři části. V panelu zakládáš obchody, produkty a platby. Na stránce obchodu nakupují hráči. Plugin quickshop na tvém serveru přebírá zaplacené objednávky a spouští jejich příkazy v konzoli.",
      },
      {
        type: "p",
        text: "Peníze zůstávají u tebe. Platby vznikají na tvém vlastním účtu Stripe, quickshop nikdy nedrží tvůj zůstatek a Stripe vyplácí prostředky na tvůj bankovní účet podle svého běžného harmonogramu. Začni zdarma a přejdi na Pro nebo Network, až se ti bude hodit nižší provize nebo víc obchodů.",
      },
      {
        type: "note",
        text: "Potřebuješ účet Discord pro přihlášení, účet Stripe, který může přijímat platby ve tvé zemi, a server Minecraft, na který můžeš instalovat pluginy. Panel je i v češtině; názvy tlačítek zde uvádíme v uvozovkách.",
      },
      {
        type: "p",
        text: "Teprve začínáš? Přečti si popořadě [Založ obchod](#create-a-shop), [Připoj Stripe](#connect-stripe) a [Kontrolní seznam před startem](#go-live). [Řešení problémů](#troubleshooting) shrnuje nejčastější zprávy a radí, co s nimi dělat.",
      },
    ],
  },
  {
    section: "První kroky",
    slug: "create-a-shop",
    title: "Založ obchod",
    summary: "První obchod otevřeš za minutu.",
    blocks: [
      { type: "p", text: "Přihlas se přes Discord, otevři panel a klikni na „Nový obchod“. Průvodce se zeptá na pět věcí a vedle ukáže živý náhled obchodu:" },
      {
        type: "table",
        columns: ["Krok", "Co zvolit"],
        rows: [
          ["„Name“", `Název zobrazený v hlavičce obchodu, až ${MAX_SHOP_NAME} znaků.`],
          ["„Hra“", "Minecraft. Další hry přijdou později."],
          ["„Měna“", "Měna, ve které hráči platí. V ní nastavuješ ceny produktů a v ní účtuje Stripe. Viz [Měny a jazyky](#currencies-languages)."],
          [
            "„Jazyk“",
            "Jazyk obchodu, košíku, zpráv a plateb Stripe. Na začátku je to jazyk tvého prohlížeče a výběr měny, jako je PLN nebo JPY, navrhne odpovídající jazyk, dokud nějaký sám nevybereš.",
          ],
          ["„Shrnutí“", "Zkontroluj vše a klikni na „Vytvořit obchod“. „Upravit“ vrací na libovolný krok."],
        ],
      },
      { type: "p", text: "Název, měnu a jazyk můžeš později změnit v „Nastavení“ obchodu." },
      { type: "heading", text: "Po založení" },
      {
        type: "p",
        text: "Dostaneš se na stránku obchodu. Vidíš na ní celkový výdělek, graf prodejů, příjem za posledních 24 hodin, 7 a 30 dní a mřížku „Spravovat“: „Produkty“, „Režimy serveru“, „Slevové kódy“, „Vouchery“, „Objednávky“, „Tým“, „MOTD“ a „Nastavení“. „Upravit“ otevře nastavení a „Zobrazit“ otevře stránku obchodu v nové kartě.",
      },
      {
        type: "note",
        text: "Nový obchod ještě není otevřený. Jeho stránka odpovídá „not found“ a platba se odmítá, dokud nenainstaluješ motiv. Vede tam banner „Vyber motiv“. Viz [Kontrolní seznam před startem](#go-live).",
      },
      { type: "heading", text: "Kolik obchodů" },
      {
        type: "p",
        text: `Free zahrnuje ${SHOP_LIMIT} tvůj obchod, Pro až ${PRO_LIMITS.shops} a Network nemá limit plánu, v rámci férového používání. Obchody, které ti sdíleli jiní, se nepočítají. Obvykle se zakládá jeden obchod na server nebo síť. Obchody, které už máš, fungují i po přechodu na menší plán; jen nezaložíš další.`,
      },
      {
        type: "p",
        text: "Pokud tě quickshop požádá o přijetí aktuálních dokumentů, přečti uvedené dokumenty, zaškrtni políčko a pokračuj. Prohlížení, export dat a smazání účtu to nikdy nevyžadují.",
      },
    ],
  },
  {
    section: "První kroky",
    slug: "connect-stripe",
    title: "Připoj Stripe",
    summary: "Nastav platby, než začneš prodávat.",
    blocks: [
      {
        type: "p",
        text: "Otevři „Peněženka“ v menu panelu a klikni na „Připojit Stripe“. Stripe na svých stránkách požádá o údaje o firmě a bankovním účtu a pak tě pošle zpět. Bez toho nic neprodáš, protože platby jdou přímo na tvůj účet.",
      },
      {
        type: "table",
        columns: ["Stav", "Co znamená"],
        rows: [
          ["„Nepřipojeno“", "Ještě nemáš účet Stripe. Klikni na „Připojit Stripe“."],
          ["„Nastavení nedokončeno“", "Stripe ještě potřebuje údaje. Klikni na „Dokončit nastavení Stripe“; stránka ukazuje, kolik položek Stripe čeká."],
          [
            "„V kontrole“",
            "Údaje jsou odeslané a Stripe je kontroluje. Obvykle to trvá až jeden den a nemusíš nic dělat. Účet v testovacím režimu tu může zůstat, dokud ho nepřepneš do ostrého režimu.",
          ],
          ["„Připojeno“", "Můžeš prodávat. Stránka ukazuje tvou zemi a měnu výplat."],
        ],
      },
      {
        type: "p",
        text: "Seznam pod stavem sleduje „Firemní údaje odeslány“, „Platby kartou zapnuty“ a „Výplaty na tvůj bankovní účet zapnuty“. „Panel Stripe“ otevře tvůj účet Stripe, kde vidíš platby, vratky, spory a výplaty. Po připojení přepínač „FAKTURY PRO KUPUJÍCÍ“ níže zapíná faktury Stripe pro tvůj prodej (viz [Faktury a potvrzení](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop nikdy nevidí údaje o kartách ani klíče API Stripe. Jeden účet Stripe obsluhuje všechny tvé obchody. Obchody, které jen pomáháš spravovat jako člen týmu, přijímají platby na účet Stripe svého majitele, ne na tvůj.",
      },
    ],
  },
  {
    section: "První kroky",
    slug: "go-live",
    title: "Kontrolní seznam před startem",
    summary: "Vše, co obchod potřebuje, než začnou hráči nakupovat.",
    blocks: [
      {
        type: "steps",
        items: [
          "Stránka „Peněženka“ ukazuje Stripe jako „Připojeno“.",
          "Obchod má motiv. Otevři „Motivy“, vyber motiv a nainstaluj ho na obchod - právě to obchod otevírá.",
          "Je tam alespoň jeden produkt s příkazy a zapnutým „Zobrazit v obchodě“.",
          "Plugin je nainstalovaný, ID obchodu a klíč API jsou v jeho konfiguraci a /quickshop test odpovídá „Connected to the API successfully.“",
          "„Nastavení“ obchodu ukazují „Plugin připojen“ v sekci „PŘIPOJENÍ SERVERU“.",
          "Udělej zkušební doručení: vygeneruj jeden voucher, uplatni ho na stránce obchodu se svým herním jménem a sleduj, jak se spouštějí příkazy. Nic to nestojí a v „Objednávky“ se objeví jako zdarma objednávka.",
        ],
      },
      {
        type: "p",
        text: "Pak sdílej odkaz z tlačítka „Zobrazit“ na stránce obchodu: https://quickshop.kotelek.dev/shop/<ID tvého obchodu>. Náhledy odkazů na Discordu a jinde ukazují tvé logo a název obchodu.",
      },
    ],
  },

  {
    section: "Tvůj obchod",
    slug: "shop-settings",
    title: "Nastavení obchodu",
    summary: "Každá volba na stránce „Nastavení“.",
    blocks: [
      {
        type: "p",
        text: "Otevři obchod a klikni na „Nastavení“ (nebo „Upravit“). Změny se sbírají v liště dole na obrazovce: „Uložit změny“ (nebo Ctrl+S / Cmd+S) je uloží, „Zahodit“ je zahodí a při odchodu ze stránky s neuloženými změnami se objeví dotaz.",
      },
      {
        type: "table",
        columns: ["Volba", "Co dělá", "Limity"],
        rows: [
          ["„Název obchodu“", "Zobrazuje se v hlavičce obchodu a v náhledech odkazů.", `Až ${MAX_SHOP_NAME} znaků.`],
          ["„Logo“", "Zobrazuje se v hlavičce obchodu a v náhledech odkazů.", "PNG, JPG, WEBP nebo GIF, do 2 MB."],
          ["„Měna“", "Měna, ve které hráči platí. Uložení nové přepočítá ceny všech produktů, podrobnosti níže.", `Jedna z ${CURRENCIES.length} podporovaných měn.`],
          [
            "„Jazyk obchodu“",
            "V tomto jazyce hráči vidí obchod, košík a platbu Stripe. Názvy a popisy produktů zůstávají takové, jaké je napíšeš.",
            `Jeden z ${LOCALES.length} podporovaných jazyků.`,
          ],
          [
            "„Adresa sítě“",
            "Veřejná adresa, na kterou hráči vstupují, například play.example.net. Obchod pak ukazuje živý počet hráčů a tlačítko „Kopírovat IP“. Nech prázdné, pokud chceš skrýt obojí.",
            `Až ${MAX_NETWORK_ADDRESS} znaků.`,
          ],
        ],
      },
      { type: "heading", text: "Změna měny" },
      {
        type: "p",
        text: "Uložení nové měny vyžaduje potvrzení a pak přepočítá ceny všech produktů a původní (přeškrtnuté) ceny podle dnešního kurzu, zaokrouhlené na haléře (na celé jeny u JPY). Hráči hned vidí nové ceny. Dřívější objednávky si ponechávají svou měnu. Procentní slevové kódy žádnou změnu nepotřebují. Přepočítají se také ceny možností, pevné akční ceny, kódy s pevnou částkou, minimální hodnoty košíku a měsíční cíl.",
      },
      {
        type: "note",
        text: "Pokud se dnešní kurz nepodaří načíst, nic se neuloží a panel ukáže „Today's exchange rate could not be loaded, so nothing was changed.“ Zkus to znovu za pár minut.",
      },
      { type: "heading", text: "Motiv" },
      {
        type: "p",
        text: "Panel „MOTIV“ ukazuje nainstalovaný motiv. Pokud má motiv víc než jednu barevnou paletu, majitel tu může palety přepínat a obchod hned používá nové barvy. „Změnit motiv“ otevře obchod s motivy a „Upravit vzhled“ otevře stránku Look obchodu. Viz [Motivy](#themes) a [Look](#look).",
      },
      { type: "heading", text: "Připojení serveru" },
      {
        type: "p",
        text: "Tato sekce tě provede nastavením pluginu: „Vytvořit klíč pro tento obchod“, „Kopírovat ID“, vložení obou hodnot do konfigurace pluginu a příkaz /quickshop test. Stav pod ní se změní, jakmile se plugin spojí s quickshop. Viz [Instalace pluginu](#install-plugin).",
      },
      { type: "heading", text: "Smazání obchodu" },
      {
        type: "p",
        text: "„NEBEZPEČNÁ ZÓNA“ vidí jen majitel. „Smazat obchod“ trvale smaže obchod včetně produktů, režimů serveru, slevových kódů, voucherů, objednávek a nahraných obrázků. Pokud chceš zachovat historii objednávek, nejdřív použij „Vyžádat svá data“ na stránce „Účet“. Smazání se odmítne, když:",
      },
      {
        type: "list",
        items: [
          "objednávka má otevřený spor ve Stripe - počkej, až ho Stripe uzavře;",
          "objednávka z posledních 120 dní, placená nebo zdarma, není ani doručená, ani vrácená - nejdřív ji doruč, označ jako doručenou nebo vrať peníze;",
          "platba Stripe v tomto obchodě je ještě otevřená nebo čeká na odloženou platbu, například bankovní převod - počkej, až bude zaplacena nebo vyprší (platby vypršují asi po 30 minutách).",
        ],
      },
    ],
  },
  {
    section: "Tvůj obchod",
    slug: "currencies-languages",
    title: "Měny a jazyky",
    summary: "Čím hráči platí a v jakém jazyce čtou.",
    blocks: [
      { type: "heading", text: "Měny" },
      {
        type: "p",
        text: `Obchod má jednu měnu: ${CURRENCY_LIST}. Hráči v ní platí vždy - v obchodě není přepínač měn. Pokud se liší od měny tvých výplat, Stripe ji převede.`,
      },
      {
        type: "p",
        text: "Každá placená objednávka musí po slevových kódech činit alespoň minimum Stripe pro danou měnu. Košík ukazuje minimum, dokud je součet nižší, a platba odpovídá „Minimální hodnota objednávky je ...“ s částkou. Objednávka zdarma (kód 100 % nebo voucher) minimum nemá. Cena jednoho produktu se vejde do rozsahů z tabulky.",
      },
      {
        type: "table",
        columns: ["Měna", "Nejmenší placená objednávka", "Cena jednoho produktu"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY nemá desetinné části: ceny jsou v celých jenech.",
          "Pokud dostáváš výplaty Stripe v jiné měně, Stripe součet přepočítá a ten musí splnit i minimum té měny (například 2.00 PLN nebo 15.00 CZK). Příliš malý součet dostane zprávu „Tato objednávka je nižší než nejmenší platba, kterou tento obchod může přijmout. Přidej další položky.“ Ceny v měně výplat tomu předcházejí.",
        ],
      },
      { type: "heading", text: "Jazyky" },
      { type: "p", text: `Obchod mluví jazykem nastaveným v „Nastavení“: ${LANGUAGE_LIST}. Hráči ho nemohou změnit.` },
      {
        type: "p",
        text: "Překládají se: tlačítka, košík, zprávy a chyby a platební stránka Stripe (pro ukrajinštinu si Stripe jazyk vybírá sám). Nepřekládá se: vše, co píšeš sám (název obchodu, produkty, režimy serveru, MOTD), potvrzovací e-maily a náhledy odkazů. Právní dokumenty existují v angličtině a polštině; ostatní jazyky odkazují na anglickou verzi.",
      },
    ],
  },
  {
    section: "Tvůj obchod",
    slug: "team",
    title: "Pozvi lidi do obchodu",
    summary: "Nech tým spravovat obchod, aniž byste sdíleli přihlášení.",
    blocks: [
      {
        type: "p",
        text: `Otevři obchod a klikni na „Tým“ (v menu obchodu nebo v mřížce „Spravovat“), abys někoho pozval na pomoc. Zveš podle e-mailové adresy nebo uživatelského jména na Discordu - toho s @, kterým se přihlašuje, ne zobrazovaného jména. Místa v týmu se řídí plánem vlastníka obchodu: ve Free žádná, v Pro až ${PRO_LIMITS.teamMembers} na obchod a v Network ${NETWORK_LIMITS.teamMembers}, včetně čekajících pozvání. Lidé, kteří už v týmu jsou, v něm zůstanou i po přechodu na menší plán.`,
      },
      {
        type: "steps",
        items: [
          "Otevři obchod, pak „Tým“.",
          "Zadej e-mailovou adresu nebo uživatelské jméno na Discordu a klikni na „Pozvat“.",
          "Pozvaný dostane e-mail s odkazem. Pokud nemá adresu, na kterou jde poslat e-mail, odkaz se zkopíruje do tvé schránky a pošleš ho sám. „Čekající pozvánky“ ukazuje každý odkaz s tlačítkem kopírování.",
          "Dotyčný se přihlásí přes Discord a pozvání přijme. Obchod se mu pak objeví v panelu s označením „Sdíleno s tebou“.",
        ],
      },
      {
        type: "p",
        text: "Pozvání platí jen pro osobu, kterou určuje: e-mailové pozvání pro účet Discord s touto e-mailovou adresou, pozvání podle jména pro účet s tímto uživatelským jménem na Discordu. Platí 7 dní, do použití nebo stažení. Můžeš odeslat až 20 pozvání za hodinu.",
      },
      {
        type: "p",
        text: "V Pro spravuje každý v týmu celý obchod: produkty, režimy serveru, slevové kódy, vouchery, MOTD, objednávky a vratky. V Network dáš každému roli, která určuje, co smí dělat, například podporu, která vyřizuje objednávky a doručení, ale ne produkty. Klíč API vytvořený členem týmu funguje pro tento obchod také, takže může spustit plugin na vlastním serveru.",
      },
      {
        type: "note",
        text: "Jen ty, majitel, můžeš obchod smazat, změnit jeho motiv, paletu nebo Look, ručně označovat objednávky jako doručené a zvát a odebírat lidi - tvůj plán, tvé ostatní obchody a tvé výplaty Stripe zůstávají tvé. Když někoho odebereš na stránce „Tým“, jeho přístup, včetně jeho klíčů API k tomuto obchodu, hned končí. Člen týmu může obchod také sám opustit.",
      },
      { type: "heading", text: "Když je pozvání odmítnuto" },
      {
        type: "table",
        columns: ["Zpráva", "Co dělat"],
        rows: [
          ["„This invitation was sent to ...“", "Dotyčný je přihlášený na jiném účtu Discord. Ať se přihlásí na ten, který byl pozván."],
          ["„Sign out and sign in with Discord again ...“", "quickshop nemohl přečíst jeho aktuální uživatelské jméno na Discordu. Nové přihlášení ho obnoví."],
          ["„Tomuto uživatelskému jménu na Discordu odpovídá více než jeden účet“", "Pozvi tuto osobu podle e-mailové adresy."],
          ["„Tato pozvánka už není platná“", "Pozvání vypršelo, bylo použito nebo staženo. Pošli nové."],
        ],
      },
    ],
  },
  {
    section: "Tvůj obchod",
    slug: "motd",
    title: "Zpráva dne (MOTD)",
    summary: "Novinky a odkazy nahoře v obchodě.",
    blocks: [
      {
        type: "p",
        text: "Otevři obchod a klikni na „MOTD“. Zapni „Zobrazit v mém obchodě“, vyplň potřebná pole a ulož (Ctrl+S / Cmd+S). Náhled ukazuje zprávu na počítači i telefonu. Nic se nezobrazí, když je přepínač vypnutý nebo jsou všechna pole prázdná.",
      },
      {
        type: "table",
        columns: ["Pole", "Co to je", "Limit"],
        rows: [
          ["„Zvýraznění“", "Krátký řádek na banneru s tónem: „Info“, „Úspěch“, „Varování“ nebo „Nebezpečí“.", `${MOTD_LIMITS.highlight} znaků`],
          ["„Titulek“", "Nadpis na jednom řádku.", `${MOTD_LIMITS.title} znaků`],
          [
            "„ZPRÁVA“",
            "Hlavní text. Podporuje **tučné písmo**, *kurzívu*, [popisek](https://example.com) a zalomení řádků; vše ostatní se zobrazí jako obyčejný text.",
            `${MOTD_LIMITS.body} znaků`,
          ],
          ["„OZNÁMENÍ“", "Menší poznámka, například hodiny technické odstávky. Podporuje tučné písmo, kurzívu a odkazy.", `${MOTD_LIMITS.notice} znaků`],
          ["„Odkazy“", "Tlačítka, například Discord nebo Pravidla.", `Až ${MOTD_LIMITS.links}, popisky až ${MOTD_LIMITS.linkLabel} znaků`],
        ],
      },
      { type: "note", text: "Přijímají se jen odkazy https://, bez uživatelského jména a hesla v adrese. Kde se MOTD na stránce objeví, závisí na motivu." },
    ],
  },

  {
    section: "Prodej",
    slug: "add-products",
    title: "Přidej produkty",
    summary: "Vytvoř předměty, které mohou hráči koupit.",
    blocks: [
      { type: "p", text: `V obchodě otevři „Produkty“ a klikni na „Přidat produkt“. Produkt potřebuje název, cenu a obvykle příkazy, které ho vydávají. Free ukazuje v obchodě až ${FREE_LIMITS.activeProductsPerShop} produktů a Pro až ${PRO_LIMITS.activeProductsPerShop}; Network nemá limit plánu. Skryté produkty se nepočítají.` },
      {
        type: "table",
        columns: ["Pole", "Co dělá", "Limity"],
        rows: [
          ["„Name“", "To vidí hráč, např. „Rank VIP“.", `Povinné, až ${PRODUCT_LIMITS.name} znaků.`],
          ["„Popis“", "Zobrazuje se pod názvem v obchodě. Zalomení řádků zůstávají.", `Nepovinné, až ${PRODUCT_LIMITS.description} znaků.`],
          ["„Obrázek produktu“", "Zobrazuje se vedle produktu na stránce obchodu.", "Nepovinné. PNG, JPG, WEBP nebo GIF, do 2 MB."],
          [
            "„Režim serveru“",
            "Objeví se, když má obchod režimy serveru. Objednávky jdou na server toho režimu. Výchozí je „Žádný konkrétní režim, zobrazí se ve „Vše““.",
            "Viz [Režimy serveru a sítě](#server-modes).",
          ],
          ["„Příkazy“", "Příkazy konzole, které vydávají nákup. Viz [Příkazy a proměnné](#commands).", `Až ${PRODUCT_LIMITS.commands} příkazů, dohromady ${PRODUCT_LIMITS.action} znaků.`],
          [
            "„Cena“",
            "Cena jednoho kusu v měně obchodu. Haléře odděl tečkou, např. 9.99; JPY přijímá celé jeny. Formulář varuje, když jeden kus stojí méně než nejmenší placená objednávka.",
            "Od nejmenší jednotky do zhruba 100 000 amerických dolarů ve tvé měně, viz [Měny a jazyky](#currencies-languages).",
          ],
          ["„Původní cena“", "Zobrazuje se vedle ceny jako přeškrtnutá, při akci.", "Nepovinné, musí být vyšší než cena."],
          [
            "„Limit na objednávku“",
            "Nejvíc kusů tohoto produktu v jedné objednávce. Zadej 1 pro ranky, které hráč potřebuje jen jednou.",
            `Nepovinné, od 1 do ${PRODUCT_LIMITS.maxPerOrder}. Prázdné pole povoluje 64.`,
          ],
          ["„Zobrazit v obchodě“", "Vypnutí produkt skryje: hráči ho nemohou vidět ani koupit, ale jeho vouchery dál fungují.", "Ve výchozím stavu zapnuto."],
        ],
      },
      { type: "p", text: "Produkt bez příkazů lze prodat, ale jeho doručení na serveru nic neudělá - používej to jen pro věci, které vydáváš sám." },
      { type: "heading", text: "Správa produktů" },
      {
        type: "list",
        items: [
          "Stránka „Produkty“ ukazuje každý produkt s cenou, akční cenou, prvním příkazem a štítky „Skryté“ a „Max“ (limit na objednávku). Vyhledávání najde produkty podle názvu nebo příkazu.",
          "„Upravit“ otevře formulář. „Duplikovat“ nahoře ve formuláři otevře kopii s vyplněnými poli a dodatkem „ (kopie)“ v názvu; kopie vznikne až po uložení.",
          "Změna ceny se hned projeví v obchodě. Hráč, který už má předmět v košíku, zaplatí novou cenu na stránce Stripe.",
          "Skrytí nebo smazání produktu ho hned stáhne z prodeje. Hráč, který ho má v košíku, uvidí „Už není k dispozici, odebráno z košíku“ a může zaplatit zbytek.",
          "Smazání produktu smaže i jeho vouchery. Podané objednávky zůstávají a nedoručené se stále doručí s příkazy, se kterými byly koupeny.",
        ],
      },
    ],
  },
  {
    section: "Prodej",
    slug: "import",
    title: "Import z Tebex nebo CraftingStore",
    summary: "Přenes kategorie a balíčky za pár minut.",
    blocks: [
      {
        type: "p",
        text: "Přecházíš z Tebex nebo CraftingStore? Otevři „Produkty“ v obchodě a klikni na „Importovat“. quickshop přečte tvůj katalog pomocí tvého klíče, ukáže, co našel, a zkopíruje vybrané balíčky do obchodu jako skryté produkty.",
      },
      {
        type: "steps",
        items: [
          "Vyber Tebex nebo CraftingStore a vlož klíč. V Tebex je to „Public token“ v panelu tvůrce, v „Developers“, „API keys“. V CraftingStore je to token jednoho z tvých serverů, v „Servers“ v jeho panelu.",
          "Klikni na „Načíst balíčky“. Seznam ukazuje název, cenu, popis a obrázek každého balíčku, seskupené podle kategorií, spolu s tím, co quickshop nemůže zkopírovat.",
          "Zaškrtni balíčky, které chceš, a klikni na „Importovat“. Balíčky se stejným názvem jako produkt, který už v obchodě je, jsou na začátku odškrtnuté.",
          "Další stránka ukazuje, co každý produkt ještě potřebuje. Otevři každý z nich, přidej příkazy, zkontroluj cenu a zapni „Zobrazit v obchodě“.",
        ],
      },
      { type: "heading", text: "Co se kopíruje" },
      {
        type: "table",
        columns: ["Ve starém obchodě", "V quickshop"],
        rows: [
          ["Název balíčku", `Název produktu, až ${PRODUCT_LIMITS.name} znaků.`],
          ["Cena", "Stejné číslo. Nepřepočítává se, když starý obchod používal jinou měnu, takže ji zkontroluj."],
          ["Popis", `Obyčejný text bez formátování (zalomení řádků a odrážky zůstávají), až ${PRODUCT_LIMITS.description} znaků.`],
          ["Obrázek", "Zkopíruje se do quickshop, když ho Tebex nebo CraftingStore hostují u sebe a je to PNG, JPG, WEBP nebo GIF do 2 MB."],
          [
            "Kategorie",
            "Režim serveru se stejným názvem (až 40 znaků) a bez interní adresy, takže ho může doručit libovolný server. Podkategorie se stane režimem „Kategorie / Podkategorie“ a existující režim se stejným názvem se použije znovu. Obchod může mít až 30 režimů; produkty nad tento limit přijdou bez režimu. Vypni tuto volbu, pokud chceš importovat bez režimů.",
          ],
          ["Vypnuté množství (Tebex)", "Limit na objednávku rovný 1."],
        ],
      },
      { type: "heading", text: "Co doplníš ručně" },
      {
        type: "list",
        items: [
          "Příkazy. Tebex ani CraftingStore nesdílejí příkazy balíčků s jinými aplikacemi, takže každý produkt přijde bez nich. Viz [Příkazy a proměnné](#commands); herní jméno kupujícího je {player}.",
          "Předplatné. quickshop prodává jednorázové nákupy, takže balíčky Tebex dostupné jen jako předplatné se neimportují; balíčky prodávané oběma způsoby přijdou jako jednorázové nákupy.",
          "Balíčky zdarma, balíčky bez ceny a ceny mimo rozsah tvého obchodu se neimportují. Předměty zdarma rozdávej voucherem nebo slevovým kódem 100 %.",
          "Volby, proměnné, limity na hráče, akce a slevy se nekopírují.",
          "Obrázky hostované jinde se nekopírují. Nahraj je ve formuláři produktu.",
          "Balíčky z dynamických kategorií Tebex, které Tebex jiným aplikacím neukazuje.",
        ],
      },
      {
        type: "note",
        text: `Klíč slouží jen k tomuto importu. quickshop ho neukládá ani nelogguje a nic nemění ve tvém starém obchodě. Importované produkty jsou skryté, dokud nezapneš „Zobrazit v obchodě“, takže hráči nikdy neuvidí produkt bez příkazů. Až ${MAX_IMPORT_PACKAGES} balíčků na jeden import.`,
      },
    ],
  },
  {
    section: "Prodej",
    slug: "commands",
    title: "Příkazy a proměnné",
    summary: "Co se spustí na serveru, když se objednávka doručuje.",
    blocks: [
      {
        type: "p",
        text: `Produkt má až ${PRODUCT_LIMITS.commands} příkazů konzole. Spouštějí se shora dolů v konzoli serveru, jednou pro každý koupený kus: košík se 3 klíči od beden spustí příkaz klíče 3krát. Vynech lomítko na začátku - editor ho označí a nabídne odstranění.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Proměnné" },
      { type: "p", text: "Napiš { do příkazu nebo otevři „Proměnné“ a vlož proměnnou. Pod každým příkazem editor ukazuje, jak se spustí s ukázkovými hodnotami." },
      {
        type: "table",
        columns: ["Proměnná", "Nahradí se", "Příklad"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_CS[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} doplňuje plugin na tvém serveru; fungují i {{player}} a %player%. Ostatní doplňuje quickshop při vytvoření objednávky, takže fungují s každou verzí pluginu. {price} má dvě desetinná místa (u JPY žádné). Vše ostatní ve složených závorkách se odešle přesně tak, jak to napíšeš, a editor na to upozorňuje.",
      },
      { type: "heading", text: "Šablony" },
      {
        type: "p",
        text: "Šablony („Předvolby“) vloží hotový příkaz s označenou částí, kterou obvykle měníš, takže stačí začít psát. Vyžadují plugin uvedený vedle nich na tvém serveru. Názvy jsou takové jako v panelu.",
      },
      {
        type: "table",
        columns: ["Šablona", "Plugin", "Příkaz"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Zkratky v editoru" },
      {
        type: "list",
        items: [
          "Enter přidá nový příkaz pod a rozdělí řádek v místě kurzoru. Backspace v prázdném příkazu ho smaže.",
          "Alt+šipka nahoru a Alt+šipka dolů posunou příkaz; tlačítka se šipkami dělají totéž.",
          "Vložení několika řádků vytvoří jeden příkaz na řádek.",
          "Ctrl+Enter nebo Cmd+Enter uloží produkt.",
          "Tabulátory a další řídicí znaky se zahazují.",
        ],
      },
      { type: "note", text: "Příkazy se kopírují do každé objednávky v okamžiku jejího vytvoření. Pozdější úprava produktu nemění objednávky, které už čekají na doručení." },
    ],
  },
  {
    section: "Prodej",
    slug: "promo-codes",
    title: "Slevové kódy",
    summary: "Dávej slevy pomocí kódů.",
    blocks: [
      { type: "p", text: "Otevři „Slevové kódy“ v obchodě. Vyplň „Kód“, „Sleva v %“ a případně „Max. použití“ a pak kód vytvoř. Hned funguje v obchodě." },
      {
        type: "table",
        columns: ["Pole", "Pravidla"],
        rows: [
          ["„Kód“", `Až ${MAX_CODE_LENGTH} znaků, bez mezer, jedinečný v obchodě. Ukládá se velkými písmeny; hráči ho mohou zadat s libovolnou velikostí písmen.`],
          ["„Sleva v %“", "Celé číslo od 1 do 100."],
          ["„Max. použití“", `Prázdné znamená bez limitu, jinak od 1 do ${MAX_USES}. Použití se počítá, když se spustí platba s kódem, a vrací se, pokud ta platba vyprší nezaplacená.`],
        ],
      },
      {
        type: "p",
        text: "Každý kód má stav „Aktivní“ nebo „Vyčerpáno“ a ukazatel využití. „Upravit“ mění slevu a limit použití; smazání kód okamžitě vypne. Kód může mít datum konce; pokud ho nemá, smaž ho, když akce skončí.",
      },
      { type: "heading", text: "Při platbě" },
      {
        type: "list",
        items: [
          "Hráči zadávají kód do pole „Slevový kód (nepovinné)“ v košíku. Sleva se objeví na platební stránce Stripe.",
          "Procento se odečte z každého produktu v košíku, zaokrouhlené na kus. V Pro a Network může kód odečíst i pevnou částku nebo platit jen pro některé produkty či kategorie.",
          "Kód 100 % učiní objednávku bezplatnou: obejde Stripe, nemá minimum a hned jde k doručení.",
          "V ostatních případech musí součet po slevě stále dosáhnout nejmenší placené objednávky pro tvou měnu.",
        ],
      },
      { type: "heading", text: "Kódy s limitem použití" },
      {
        type: "p",
        text: "Když hráč zahájí platbu s kódem, jedno použití se mu drží asi 30 minut, takže kód nikdy nebude použit častěji, než dovoluje limit. Opuštěná platba použití vrátí, jakmile ji Stripe nechá vypršet. U kódu s limitem může jeden kupující, rozpoznaný podle síťové adresy, zahájit jednu platbu s tímto kódem za půl hodiny (dvě u kódů s alespoň 20 použitími), zaplacenou či nikoli; další pokus uvidí „S tímto kódem už máš otevřenou platbu. Dokonči ji nebo to zkus později.“ Platby s kódem s limitem nabízejí jen metody potvrzované okamžitě, bez převodů a poukázek, které se vyúčtují několik dní.",
      },
      { type: "note", text: "Proto kód na 1 použití může až půl hodiny vypadat jako vyčerpaný, když někdo sedí na stránce Stripe a neplatí." },
    ],
  },
  {
    section: "Prodej",
    slug: "vouchers",
    title: "Vouchery",
    summary: "Jednorázové kódy, které dají produkt zdarma.",
    blocks: [
      { type: "p", text: "Voucher je jednorázový kód, který dá jeden kus produktu zdarma. Hodí se v soutěžích, na eventech a při pomoci hráčům." },
      {
        type: "steps",
        items: [
          "Otevři „Vouchery“ v obchodě. Obchod musí mít alespoň jeden produkt.",
          "Vyber „Produkt“ a „Kolik“, až 50 najednou, a klikni na „Generovat“.",
          "Zkopíruj kód nebo všechny nové kódy najednou a rozdej je. Kódy vypadají takto: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Hráči je uplatňují na stránce tvého obchodu: „Uplatnit voucher“, pak kód a herní jméno. Platba není potřeba. quickshop zapíše objednávku zdarma a plugin ji doručí jako každou jinou, příkazy produktu spustí jednou.",
      },
      {
        type: "list",
        items: [
          "Každý kód funguje jednou. Seznam ukazuje „Připraveno“ nebo „Uplatněno“ a kým; filtruj podle „Vše“, „Neuplatněno“ nebo „Uplatněno“.",
          "Vouchery fungují i pro skryté produkty, takže odměny mohou zůstat mimo obchod.",
          "Smazání voucheru ho okamžitě vypne. Smazání produktu smaže jeho vouchery.",
          "Obchod musí být otevřený (potřebuje motiv), aby šlo vouchery uplatňovat.",
        ],
      },
    ],
  },
  {
    section: "Prodej",
    slug: "storefront",
    title: "Stránka tvého obchodu",
    summary: "Co hráči v obchodě vidí a dělají.",
    blocks: [
      {
        type: "p",
        text: `Tvůj obchod běží na adrese /shop/<ID tvého obchodu>${DOMAINS ? " a může běžet i na tvé vlastní doméně (viz [Vlastní doména](#custom-domain))" : ""}. Rozložení závisí na motivu. Sekce jsou slogan, adresa serveru s počtem hráčů, MOTD, produkty (s navigací podle režimů serveru, pokud je používáš) a nejlepší kupující.`,
      },
      { type: "heading", text: "Nákup" },
      {
        type: "steps",
        items: [
          "Hráč přidá produkty do košíku. Tlačítko + se zastaví na limitu na objednávku daného produktu.",
          "V košíku zadá herní jméno a případně slevový kód a pak klikne na „K pokladně“.",
          "Zaplatí na platební stránce Stripe, v jazyce a měně tvého obchodu, [platebními metodami](#payment-methods), které mu Stripe nabídne.",
          "Po návratu do obchodu vidí „Objednávka dokončena. Položky budou doručeny do hry po potvrzení platby.“ Objednávka se zapíše, když Stripe platbu potvrdí, i když hráč zavře kartu, a quickshop posílá kupujícímu potvrzovací e-mail s odkazem na potvrzení Stripe (a na fakturu, když je zapnuto „FAKTURY PRO KUPUJÍCÍ“).",
          "Plugin nákup doručí na tvém serveru, obvykle za pár sekund. Viz [Jak funguje doručování](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Herní jméno musí mít 3 až 16 písmen, číslic nebo podtržítek - stejně jako jména v Java Edition. Obchod to kontroluje před platbou nebo uplatněním voucheru, v jazyce obchodu; jména z Bedrocku s mezerami nebo tečkou na začátku se odmítají.",
          "Dokud je součet košíku nižší než nejmenší placená objednávka pro tvou měnu, okno pokladny o tom informuje.",
          "Jedna objednávka může obsahovat až 20 různých produktů a až 64 kusů od každého.",
          "Košík se ukládá v prohlížeči hráče, takže po obnovení stránky zůstane.",
          "Když používáš režimy serveru, jeden košík může obsahovat produkty z režimů s různými adresami serveru. Objednávka se pak rozdělí na části, jednu pro každý server, a plugin každého serveru doručí jen svou část, takže nastav serverInternalIp na každém backendu.",
          "Platby, které se potvrzují několik dní, například inkasa, se doručí, až je Stripe potvrdí.",
        ],
      },
      { type: "heading", text: "Nejlepší kupující" },
      {
        type: "p",
        text: "Sekce „Nejlepší kupující“ ukazuje pět hráčů, kteří v obchodě utratili nejvíc, s jejich skiny a součty v měně obchodu. Vrácené objednávky a objednávky zaplacené v měně, kterou obchod už nepoužívá, se nepočítají. Zda je sekce vidět, závisí na motivu.",
      },
      { type: "heading", text: "Drobný text" },
      {
        type: "p",
        text: "Patička každého obchodu obsahuje větu „quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.“ (anglicky, ve znění požadovaném Mojangem) a odkazy na podmínky, zásady ochrany soukromí a zásady cookies. U tlačítka platby se hráč dozví, že nakupuje od tebe, majitele obchodu, a quickshop zajišťuje platbu.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Prodej",
    slug: "themes",
    title: "Motivy",
    summary: "Změň vzhled svého obchodu.",
    blocks: [
      {
        type: "p",
        text: "Otevři „Motivy“ v menu panelu a prohlížej obchod s motivy. Hledej podle názvu, autora, popisu nebo štítku, filtruj podle „Vše“, „Free“, „Premium“, „Používá se“ nebo štítku a řaď podle „Doporučené“, „Název A až Z“ nebo „Nejnovější verze“.",
      },
      {
        type: "p",
        text: "Otevři motiv a uvidíš snímky obrazovky, živý náhled a srovnání vedle sebe („Porovnat vedle sebe“). V „INSTALOVAT NA OBCHOD“ vyber obchod a, pokud ji motiv má, barevnou paletu a pak potvrď. Obchod se změní hned; produkty, objednávky a nastavení zůstávají beze změny.",
      },
      {
        type: "list",
        items: [
          "Instalace prvního motivu otevře nový obchod pro hráče.",
          "Motiv nainstalovat nebo změnit paletu může jen majitel obchodu. Členové týmu mohou prohlížet náhled, ale instalovat ne.",
          `Paleta je jiná sada barev pro stejné rozložení. Motiv má výchozí paletu a až ${MAX_PALETTES} dalších. Palety přepínáš kdykoli v „Nastavení“ obchodu.`,
          "Motiv označený „Vyřazen“ dál funguje tam, kde je nainstalovaný, ale po přechodu na jiný se k němu nelze vrátit.",
        ],
      },
      { type: "heading", text: "Prémiové motivy" },
      {
        type: "p",
        text: "Motivy označené v obchodě s motivy jako „Premium“, dnes Forge, Nebula, Obsidian, Prism a Realm, jsou v plánech Pro a Network na účtu majitele obchodu, placených nebo udělených.",
      },
      {
        type: "list",
        items: [
          "Účty Free je mohou otevřít, prohlédnout si živý náhled a porovnat, ale nemohou je nainstalovat.",
          "Žádný plán neumožňuje použít prémiový motiv jako výchozí bod v „Navrhni si vlastní“ a koncept začatý z takového motivu nelze odeslat.",
          "Look funguje na prémiových motivech stejně jako na každém jiném.",
          "Když placený plán majitele skončí, jeho obchody si prémiový motiv ponechají, ale ukazují výchozí vzhled, dokud majitel znovu nemá Pro nebo Network.",
          "Totéž platí, když skončí udělené Pro nebo Network.",
        ],
      },
      { type: "note", text: "Obchod, jehož motiv autor odstranil, také běží dál s výchozím vzhledem. Jiný motiv nainstaluješ kdykoli." },
    ],
  },
  {
    section: "Prodej",
    slug: "look",
    title: "Vzhled (Look)",
    summary: "Přizpůsob obchod sobě na libovolném motivu.",
    blocks: [
      {
        type: "p",
        text: "Otevři „Vzhled“ v menu obchodu nebo „Upravit vzhled“ v „Nastavení“ obchodu. Look mění tento jeden obchod nad motivem, bez tvorby vlastního motivu, a funguje s každým motivem, i prémiovým, v každém plánu. Měnit ho může jen majitel obchodu; členové týmu ho vidí jen pro čtení.",
      },
      {
        type: "list",
        items: [
          "„Barvy“: palety motivu a tvé vlastní barvy akcentu a zvýraznění. U akcentu je vidět, jak čitelný je na pozadí stránky.",
          "„Typografie“: písma textu a nadpisů.",
          "„Hlavička“: styl hlavičky, přilepená hlavička a styl úvodní sekce.",
          "„Produkty“: rozložení, počet sloupců, styl karet, karta produktu a štítek s cenou.",
          "„Navigace a tlačítka“: navigace po kategoriích, styl a tvar tlačítek.",
          "„Sekce“: pořadí sekcí obchodu.",
          "„Patička a pohyb“: styl patičky a vstupní animace.",
        ],
      },
      {
        type: "p",
        text: "Náhled vedle nastavení je tvůj skutečný obchod s tvými produkty, na počítači nebo telefonu. Změny tam vidíš hned a hráči je uvidí až po kliknutí na „Uložit“ (Ctrl+S). „Výchozí z motivu“ u nastavení vrací hodnotu z motivu; „Obnovit vše“ vymaže všechny změny. Při odchodu s neuloženými změnami se objeví dotaz.",
      },
      { type: "note", text: "Tvůj Look zůstane po změně palety i po aktualizaci motivu. Týká se motivu, který obchod právě používá, takže po změně motivu se na Look podívej znovu." },
    ],
  },
  {
    section: "Prodej",
    slug: "theme-editor",
    title: "Navrhni vlastní motiv",
    summary: "Vytvoř motiv a odešli ho do obchodu s motivy.",
    blocks: [
      {
        type: "p",
        text: "Klikni na „Navrhni si vlastní“ v obchodě s motivy. Koncepty vidíš jen ty a nikdy nemění běžící obchod; můžeš jich mít až 20. Začni od „Prázdný“ nebo od motivu zdarma. Prémiové motivy nemohou být výchozím bodem v žádném plánu a koncept začatý z takového motivu nelze odeslat.",
      },
      {
        type: "p",
        text: "Editor seskupuje všechny volby: „Podrobnosti“ (název, slug, popis, verze, štítky), „Barvy“, „Palety“, „Typografie“, „Rozvržení“ (hlavička, úvodní sekce, rozložení a sloupce produktů, pořadí sekcí), „Komponenty“ (tlačítka, pole, karty, zaoblení, pohyb), „Responzivita“ a „Vlastní CSS“. Náhled vedle používá ukázkové produkty v šířkách počítače, tabletu a telefonu. Změny se ukládají samy, Ctrl+S / Cmd+S uloží hned a „Obnovit základ“ vrací k motivu, od kterého koncept vznikl.",
      },
      { type: "heading", text: "Pravidla vlastního CSS" },
      {
        type: "list",
        items: [
          "Každý selektor začíná .qs-store a používá třídy samotného obchodu. Bez id, bez * a bez !important.",
          "Zakázáno: url(), @import, @font-face, position fixed nebo sticky, content v uvozovkách a vše ostatní, co načítá soubory.",
          "@media je jediné pravidlo @, nejvýš se 4 dotazy v jednom pravidle. Pravidla @ nelze vnořovat.",
          "Až 64 KB CSS. Chyby se vypisují pod editorem spolu s tím, co opravit.",
        ],
      },
      { type: "heading", text: "Jak se dostat do obchodu s motivy" },
      {
        type: "p",
        text: "Koncept nelze nainstalovat přímo na obchod. Připoj GitHub („Připojit GitHub“), pak „Odeslat ke kontrole“: quickshop otevře pull request do veřejného repozitáře quickshop-themes pod tvým jménem na GitHubu. Motiv projde stavy „Odesláno“, „V kontrole“, „Schváleno“ a „Publikováno“; zamítnutí přijde s poznámkou a odemkne koncept pro úpravy. Po zveřejnění je to motiv zdarma v obchodě, který může nainstalovat kdokoli, i ty. „Obnovit stav“ v „Moje odeslání“ zkontroluje pull request; jeho zavření na GitHubu odeslání stáhne.",
      },
      {
        type: "p",
        text: "Chceš-li motiv stáhnout, smaž ho z konceptů nebo použij „Vyžádat smazání“ v „Moje odeslání“. Zveřejněný motiv hned zmizí z obchodu s motivy a po potvrzení správcem se smaže; obchody, které ho používají, přejdou na výchozí vzhled.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Podporované platformy",
    summary: "Na jakých serverech, proxy a verzích plugin funguje.",
    blocks: [
      {
        type: "p",
        text: "Jeden soubor JAR pluginu podporuje všechny podporované platformy. Je sestavený pro Javu 8, takže se načte na starých i nových serverech; jen část pro Velocity vyžaduje Javu 17. Podporován je pouze Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Platforma", "Verze", "Kam ho nainstalovat"],
        rows: [
          ["Spigot a Paper a jejich forky", "Minecraft 1.8.8 a novější", "Na každý server, který doručuje objednávky."],
          ["Folia", "1.20.1 a novější", "Na každý server, který doručuje objednávky. Plugin Folii pozná sám a používá její schedulery."],
          ["Velocity", "Sestaveno pro API Velocity 3.4, Java 17", "Volitelně, na proxy, pro produkty, jejichž příkazy jsou příkazy proxy. Backendové servery plugin stále potřebují."],
          ["BungeeCord a Waterfall", "Žádný plugin na proxy", "Ne na proxy. Nainstaluj ho na každý backendový server."],
        ],
      },
      {
        type: "p",
        text: "Obchod přijímá výhradně jména z Java Edition: 3 až 16 písmen, číslic nebo podtržítek. Jména s mezerami nebo tečkou na začátku, jaká často mají hráči Bedrocku, se odmítají.",
      },
      { type: "heading", text: "Sítě BungeeCord a Waterfall" },
      {
        type: "steps",
        items: [
          "Proxy nech beze změn. Verze pluginu pro BungeeCord ani Waterfall neexistuje.",
          "Nahraj stejný soubor JAR do složky plugins každého backendového serveru, který má doručovat objednávky, se stejným shopId a klíčem API na každém z nich.",
          "V obchodě přidej režim serveru pro každý backend s jeho interní adresou a na každém backendu nastav serverInternalIp na tuto adresu.",
          "Přiřaď každému produktu režim, aby se každá objednávka provedla na svém backendu. Viz [Režimy serveru a sítě](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Příkazy se vždy spouštějí v konzoli backendového serveru. Odměna pro všechny servery sítě vyžaduje příkaz, který funguje z backendu, například příkaz LuckPerms, když LuckPerms sdílí data mezi tvými backendy.",
      },
      { type: "heading", text: "Sítě Velocity" },
      {
        type: "p",
        text: "Nainstaluj plugin na každý backend, jako výše. Stejný soubor JAR můžeš nahrát i na proxy Velocity pro produkty, jejichž příkazy jsou příkazy proxy, a dát proxy vlastní režim. Viz [Instalace pluginu](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Instalace pluginu",
    summary: "Propoj server s quickshop.",
    blocks: [
      {
        type: "p",
        text: "Plugin běží na tvém serveru, pravidelně se ptá quickshop na zaplacené objednávky a spouští jejich příkazy. Jeden soubor JAR funguje na Spigot, Paper a jejich forcích od Minecraft 1.8.8, na Folii od 1.20.1 a na proxy Velocity (sestaveno pro API Velocity 3.4, Java 17). U BungeeCord a Waterfall ho instaluj na backendové servery, ne na proxy (viz [Podporované platformy](#platforms)). Stáhneš ho tlačítkem „Stáhnout“ na stránce obchodu nebo z vydání pluginu na GitHubu.",
      },
      {
        type: "steps",
        items: [
          "Nahraj soubor JAR do složky plugins serveru a jednou server spusť, aby vytvořil plugins/quickshop/config.yml.",
          "Vytvoř klíč API: „Vytvořit klíč pro tento obchod“ na stránce „Nastavení“ obchodu (funguje jen pro tento obchod) nebo „Nový klíč“ na stránce „Účet“ (funguje pro každý obchod, který vlastníš nebo pomáháš spravovat). Hned ho zkopíruj - zobrazí se jen jednou.",
          "Zkopíruj ID obchodu tlačítkem „Kopírovat ID“ na stejné stránce „Nastavení“.",
          "Vlož obojí do config.yml jako shopId a apiKey.",
          "Napiš /quickshop reload nebo restartuj server.",
          "Napiš /quickshop test. Odpověď „Connected to the API successfully.“ znamená, že je hotovo.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<zkopírovaný klíč>'" },
      {
        type: "p",
        text: "/quickshop test vyžaduje oprávnění quickshop.test, které mají operátoři ve výchozím stavu, a funguje i z konzole. „Couldn't connect. Check your shopId and apiKey.“ znamená, že quickshop tuto dvojici odmítl: klíč je chybný nebo smazaný, ID obchodu má překlep, nebo klíč patří jinému obchodu. Stejná zpráva se objeví, když quickshop odpoví chybou, takže pokud jsou obě hodnoty správné, zkus to znovu o něco později. Víc než 20 testů za minutu pro jeden obchod dá „quickshop is rate limiting this shop right now.“ s informací, jak dlouho počkat.",
      },
      {
        type: "p",
        text: "„Nastavení“ a stránka „Účet“ ukazují, kdy se plugin naposledy spojil s quickshop: „Plugin connected, last seen ...“, „Last contact ...“ (před více než dnem, takže server je nejspíš vypnutý) nebo „Žádný plugin se zatím nepřipojil“. Klíč s popiskem „Nikdy nepoužit“ se k quickshop nikdy nedostal.",
      },
      {
        type: "note",
        text: "Klíč API drž v tajnosti. quickshop ukládá jen jeho otisk, proto je celý klíč vidět jen jednou. Pokud ho ztratíš, smaž ho na stránce „Účet“ a vytvoř nový.",
      },
      { type: "heading", text: "Na proxy Velocity" },
      {
        type: "p",
        text: "Stejný soubor JAR funguje i na proxy, pro produkty, jejichž příkazy jsou příkazy proxy, například lpv user {player} parent add vip pro LuckPerms na Velocity. Backendové servery dál doručují své objednávky se souborem JAR ve své vlastní složce plugins.",
      },
      {
        type: "steps",
        items: [
          "Nahraj soubor JAR do složky plugins proxy a jednou proxy spusť, aby vytvořila plugins/quickshop/config.yml.",
          "Vyplň shopId a apiKey stejně. Proxy může používat stejný klíč jako backendy.",
          "Napiš /quickshopv reload, pak /quickshopv test.",
        ],
      },
      { type: "p", text: "Proxy spouští každý příkaz ve své vlastní konzoli. Když objednávky doručují i backendy, dej proxy vlastní režim serveru, viz [Režimy serveru a sítě](#server-modes)." },
      {
        type: "note",
        text: "Na Folii nemusíš nic navíc nastavovat: plugin Folii pozná sám a používá její regionální schedulery. Folia spouští každý příkaz konzole v globálním regionu, takže příkaz produktu, který něco mění u hráče, musí Folii podporovat sám.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Konfigurace pluginu",
    summary: "Každá volba config.yml a každý příkaz.",
    blocks: [
      {
        type: "p",
        text: "Konfigurace je v plugins/quickshop/config.yml. Chybějící nebo špatně napsané klíče se při startu a po /quickshop reload vrátí na výchozí hodnoty, přičemž /quickshop reload hned použije i nový interval kontroly. Na Velocity plugin config.yml nikdy nepřepisuje, takže tvé komentáře zůstanou: chybějící nebo chybný klíč se zapíše do logu při startu a po /quickshopv reload a plugin použije výchozí hodnotu.",
      },
      {
        type: "table",
        columns: ["Klíč", "Co dělá", "Výchozí"],
        rows: [
          ["shopId", "Obchod, pro který tento server doručuje objednávky. Zkopíruj ho z „Nastavení“ obchodu.", "prázdné"],
          ["apiKey", "Klíč API tohoto obchodu. Dokud je kterékoli z nich prázdné, plugin se na nic neptá.", "prázdné"],
          [
            "serverInternalIp",
            "Jen v sítích: interní adresa režimu tohoto serveru, přesně taková jako v režimu, např. 10.0.0.5:25565, nebo proxy na proxy Velocity, která doručuje objednávky. Na jednotlivém serveru nech prázdné.",
            "prázdné",
          ],
          ["checkIntervalSeconds", "Jak často se ptát na nové objednávky, v sekundách.", "5, minimum 3"],
          [
            "deliverToOfflinePlayers",
            "true doručuje i tehdy, když je kupující offline; false drží objednávku, dokud kupující nebude online: na Spigot, Paper a Folii na tomto serveru, na Velocity na libovolném serveru sítě. Viz [Jak funguje doručování](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true oznámí nákup všem, na Velocity každému hráči v síti; false informuje jen kupujícího a když je offline, nikoho.", "true"],
          ["boughtMessage", "Řádky odesílané při nákupu. %player% je kupující a %item% je produkt. Prázdný seznam nic neodešle.", "zpráva na 4 řádcích"],
          ["debug", "Víc podrobností v logu serveru.", "false"],
          ["update-check.enabled", "Hledá novější vydání pluginu na GitHubu. Výsledky jdou jen do konzole.", "true"],
          ["update-check.interval-hours", "Hodiny mezi kontrolami; 0 kontroluje jen při startu.", "24, v rozsahu od 1 do 720"],
          ["update-check.download", "Navíc stáhne a ověří novější soubor JAR do plugins/quickshop/updates/. Vyměníš ho ručně.", "false"],
        ],
      },
      { type: "heading", text: "Příkazy" },
      {
        type: "table",
        columns: ["Příkaz", "Co dělá", "Oprávnění"],
        rows: [
          ["/quickshop help", "Vypíše příkazy. /qs je kratší alias /quickshop.", "žádné"],
          ["/quickshop test", "Ověří, že shopId a apiKey tvoří platný pár.", "quickshop.test (operátoři)"],
          ["/quickshop reload", "Znovu načte config.yml.", "quickshop.reload (operátoři)"],
          ["/quickshopv help, test, reload", "Stejné příkazy na proxy Velocity, aby nikdy nezastínily /quickshop na backendech. /qsv je kratší alias.", "stejná oprávnění"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin dává obě oprávnění. Velocity nemá operátory, takže je tam přiděl pluginem pro oprávnění, například LuckPerms; konzole proxy může tyto příkazy spustit vždy. Plugin se vždy připojuje na https://quickshop.kotelek.dev; adresa k nastavení neexistuje. Starý klíč apiBaseUrl se ignoruje a Spigot, Paper a Folia ho navíc z konfigurace odstraní.",
      },
      { type: "heading", text: "Aktualizace" },
      {
        type: "p",
        text: "Když je update-check.enabled zapnuté, plugin se GitHubu ptá na nejnovější vydání pluginu quickshop, přeskakuje zkušební vydání, a jen napíše do konzole, když existuje novější. Nic se nemění samo.",
      },
      {
        type: "p",
        text: "S update-check.download: true plugin navíc stáhne nový soubor JAR do plugins/quickshop/updates/ a ověří ho: SHA-256 s kontrolním součtem, který GitHub u vydání zveřejňuje (přeskočí se, když ho vydání nemá), velikost a to, zda jde o skutečný soubor pluginu. Nikdy nenahradí běžící soubor JAR. Pro aktualizaci zastav server, vyměň soubor JAR ve složce plugins a server znovu spusť.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Jak funguje doručování",
    summary: "Co se stane po nákupu.",
    blocks: [
      {
        type: "p",
        text: "Když Stripe potvrdí platbu, quickshop zapíše objednávku spolu s jejími příkazy. Každých pár sekund (checkIntervalSeconds) se plugin ptá na nedoručené objednávky, každou z nich převezme (quickshop ji hned označí jako doručenou, takže ji žádný jiný server nevezme) a pak spustí její příkazy v konzoli. Zaplacená objednávka se obvykle dostane do hry za pár sekund.",
      },
      {
        type: "list",
        items: [
          "Server vypnutý v okamžiku nákupu: objednávka čeká v quickshop a doručí se, až se plugin příště zeptá.",
          "Kupující offline: ve výchozím stavu se objednávka doručí i tak. Viz níže „Když je kupující offline“.",
          "Každý příkaz každého produktu se spustí jednou na koupený kus, popořadě, nejvýš 50 příkazů na tick serveru. Příkaz, který selže, se zapíše do logu a zbytek se přesto provede.",
          "Po nákupu plugin odešle boughtMessage všem nebo jen kupujícímu.",
          "Na proxy Velocity se objednávky provádějí jedna po druhé v konzoli proxy a příkaz, který trvá déle než 30 sekund, se zapíše do logu, než začne další.",
          "Objednávka, jejíž herní jméno není platné jméno Minecraftu, se nikdy neprovede a zůstane nedoručená; do logu se zapíše jednou.",
          "Vrácené objednávky se nikdy nedoručují. Objednávka s otevřeným sporem je pozdržena, dokud Stripe spor neuzavře.",
        ],
      },
      { type: "heading", text: "Když je kupující offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, výchozí nastavení, spouští příkazy i tehdy, když kupující není online. Příkaz, který vyžaduje hráče ve hře, například give, nezafunguje, když je offline, proto používej příkazy fungující pro offline hráče, například příkazy LuckPerms.",
          "Při false plugin kontroluje před převzetím: objednávka offline kupujícího zůstává v quickshop jako „Čeká“ a kontroluje se při dalších dotazech, doručí se, až na ni plugin narazí, když je kupující online.",
          "Na Spigot, Paper a Folii online znamená na tomto serveru, takže v síti musí být kupující na backendu, který objednávku doručuje. Na proxy Velocity to znamená na libovolném serveru sítě.",
          "Toto nastavení je zvlášť pro každý server, v jeho config.yml, a týká se každé objednávky, kterou tento server doručuje. Nelze ho nastavit pro jednotlivý produkt.",
          "Pokud kupující odejde mezi převzetím a spuštěním příkazů, objednávka čeká v deníku doručení pluginu, přestože panel už ukazuje „Doručeno“, a provede se, až se vrátí. Když 256 takových objednávek zaplní deník, nejstarší se přesto doručí, s varováním v konzoli.",
        ],
      },
      { type: "heading", text: "Převzetí jen jednou" },
      {
        type: "p",
        text: "Každé převzetí má token, který plugin zapíše do plugins/quickshop/delivery-journal.json dřív, než se zeptá. Pokud se odpověď na převzetí cestou ztratí, plugin objednávku převezme znovu se stejným tokenem. Pokud server spadne uprostřed objednávky, plugin pokračuje od posledního zapsaného příkazu, a příkaz prováděný v okamžiku pádu už znovu nespustí: najdeš ho v logu serveru, takže ho můžeš ověřit a spustit ručně. Objednávka, jejíž deník se po převzetí ztratí, je označena jako doručená, ale neprovede se, proto drž plugins/quickshop na disku, který přežije restart. Jiný server nebo převzetí bez tokenu dostane odpověď, že objednávka už byla doručena. Deník needituj, když server běží.",
      },
      {
        type: "note",
        text: "Plugin čte objednávky po stránkách po nejvýš 50 kusech a nejvýš 512 KiB. Objednávka příliš velká na jednu stránku se vypíše bez příkazů a nikdy se nepřevezme: proveď její příkazy sám a pak v objednávce použij „Označit jako doručené“. Objednávky za ní se doručují normálně.",
      },
      { type: "p", text: "Stránka objednávky v panelu ukazuje „Doručeno“ s časem nebo „Nedoručeno“, server, na který je objednávka směrována, a přesné příkazy, které obsahuje." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Režimy serveru a sítě",
    summary: "Směrování objednávek v síti BungeeCord, Waterfall nebo Velocity.",
    blocks: [
      {
        type: "p",
        text: "Máš síť s několika backendovými servery - SkyBlock, BedWars a podobně - za BungeeCord, Waterfall nebo Velocity? Otevři „Režimy serveru“ v obchodě a přidej režim pro každý z nich: logo, „Název režimu“ a „Interní adresa“ toho backendového serveru.",
      },
      {
        type: "steps",
        items: [
          "Přidej jeden režim na backendový server, každý s jeho interní adresou, například 10.0.0.5:25565.",
          "Nainstaluj plugin na každý backendový server, se stejným shopId.",
          "V konfiguraci každého serveru nastav serverInternalIp na adresu toho serveru. Musí přesně odpovídat režimu - stejný text, stejná velikost písmen, stejný port.",
          "Přiřaď každému produktu „Režim serveru“.",
        ],
      },
      {
        type: "p",
        text: "Každá objednávka se směruje na adresu režimu jejích produktů a backend provádí jen objednávky směrované na něj. V obchodě hráči vybírají režim a vidí jeho produkty; režimy bez produktů se nezobrazují. Jeden košík může obsahovat produkty z více režimů; objednávka se pak rozdělí na části, jednu pro každý server.",
      },
      {
        type: "p",
        text: "Pokud se režim změní během platby, zaplacená objednávka může obsahovat produkty pro několik serverů. quickshop ji pak rozdělí: každý server dostane jen příkazy svých produktů, jako samostatné doručení, a objednávka má stav „Doručeno“, když byla doručena každá část. Stránka objednávky vypisuje části v „DORUČENÍ“. Funguje to s každou verzí pluginu.",
      },
      { type: "heading", text: "Doručování na proxy Velocity" },
      {
        type: "p",
        text: "Na Velocity může plugin běžet i na samotné proxy, pro produkty, jejichž příkazy jsou příkazy proxy, například lpv user {player} parent add vip. Přidej režim pro proxy s interní adresou, například proxy, nastav serverInternalIp: 'proxy' v config.yml proxy a přiřaď režim každému produktu. Bez toho může proxy převzít objednávku určenou pro backend a příkaz jako give v konzoli proxy neexistuje.",
      },
      {
        type: "p",
        text: "Proxy provádí jen objednávky svého režimu a objednávky bez režimu a kupujícího považuje za online, když je na libovolném serveru sítě. Backendy si své režimy ponechávají jako výše.",
      },
      { type: "heading", text: "Pravidla, která stojí za to znát" },
      {
        type: "list",
        items: [
          "Produkt bez režimu („Žádný konkrétní režim, zobrazí se ve „Vše““) nemá adresu. Jeho objednávky jdou na backend, který je převezme první. V síti přiřaď režim každému produktu, pokud ho nemůže doručit libovolný server.",
          "Backend s prázdným serverInternalIp provádí každou objednávku, i ty směrované na jiné servery. V síti ho nastav na každém backendu.",
          "Režim bez interní adresy funguje jako žádný režim: jeho objednávky doručuje libovolný server. Použij to k seskupení produktů v obchodě bez směrování objednávek.",
          "Změna adresy režimu přesune jeho čekající objednávky na novou adresu a panel uvede, kolik jich bylo. Objednávky, které plugin už převzal, zůstanou tam, kde se provedly. Nastav také serverInternalIp na serveru na novou adresu. Pokud jiný režim stále používá starou adresu, přesunou se jen objednávky složené výhradně z produktů tohoto režimu.",
          "Smazání režimu přesune jeho produkty do „Vše“, bez režimu.",
          "Až 30 režimů na obchod, názvy až 40 znaků, adresy až 100.",
        ],
      },
      { type: "note", text: "Jednotlivý server nic z toho nepotřebuje - nech „Režimy serveru“ prázdné a serverInternalIp prázdné a každá objednávka se doručí na tom jediném serveru." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Živý počet hráčů",
    summary: "Ukaž, kolik hráčů je online.",
    blocks: [
      {
        type: "p",
        text: "V „Nastavení“ obchodu nastav „Adresa sítě“ - veřejnou adresu, na kterou hráči vstupují (v síti tvoje proxy, například play.tvujserver.cz). Stránka obchodu pak ukáže, kolik hráčů je online, a tlačítko „Kopírovat IP“. Nech prázdné, pokud chceš skrýt obojí.",
      },
      {
        type: "p",
        text: "Počet pochází z veřejné služby stavu serverů Minecraftu, ukládá se asi na minutu a obnovuje se sám, když je stránka otevřená. Když je server nedostupný, počet se skryje a vidět je jen adresa.",
      },
      { type: "note", text: "Je to veřejná adresa, ne interní adresa režimu serveru." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Klíče API",
    summary: "Co klíč může a jaké API stojí za pluginem.",
    blocks: [
      {
        type: "table",
        columns: ["Klíč", "Kde", "Funguje pro"],
        rows: [
          ["Klíč obchodu", "„Nastavení“ obchodu, „Vytvořit klíč pro tento obchod“", "Jen tento obchod."],
          ["Klíč účtu", "„Účet“, „API klíče“, „Nový klíč“", "Každý obchod, který vlastníš nebo pomáháš spravovat, teď i v budoucnu."],
        ],
      },
      {
        type: "list",
        items: [
          "Můžeš mít až 10 klíčů a vytvářet až 10 za hodinu. Klíč má 64 znaků; quickshop ukládá jen jeho otisk a prvních 8 znaků, proto je celý vidět jen jednou.",
          "Stránka „Účet“ vypisuje každý klíč s rozsahem („Všechny tvé obchody“ nebo „Jen“ a název obchodu) a datem posledního použití. Klíč tam smazaný okamžitě přestane fungovat.",
          "Klíč může jen vypisovat nedoručené objednávky, přebírat je, hlásit neúspěšný příkaz a testovat spojení. Nezmění produkty, neudělá vratku a neuvidí výplaty.",
          "Přístup se kontroluje při každém dotazu: klíč přestane fungovat pro obchod, který opustíš. Klíče se mažou spolu s účtem a klíče obchodu spolu s obchodem.",
        ],
      },
      { type: "heading", text: "Pro vlastní nástroje" },
      { type: "p", text: "Plugin používá čtyři endpointy a můžeš je volat i ty. Klíč posílej v hlavičce x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Co dělá"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Ověří klíč a ID obchodu. Odpoví názvem obchodu."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Nedoručené, nevrácené objednávky bez sporu, od nejstarších: id, product, nickname, server a actions (příkazy). Volitelně limit (od 1 do 50), ip (jen objednávky pro tuto adresu nebo bez adresy a část tohoto serveru u objednávek na více serverů) a cursor (next_cursor z předchozí stránky).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Převezme objednávku: JSON { shop_id, order_id, claim_token }. Odpoví claimed: true, 409 already_delivered, refunded, disputed nebo oversized, 404 Order not found nebo 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Objednávka, jejíž produkty jdou na více serverů, se vypíše jako jeden záznam na server, s ID <order id>~<part>; každý převezmeš jako běžnou objednávku. Převzetí samotného ID objednávky se odmítne kódem 409.",
      },
      {
        type: "p",
        text: "Chyby: 400 pro chybějící nebo chybné shop_id, order_id nebo claim_token, 401 Missing API key nebo Invalid API key, 404 No shop with that id for this key a 429 s hlavičkou Retry-After (v sekundách), když se obchod ptá příliš často: 20 testů, 180 výpisů objednávek a 300 převzetí za minutu, společně pro všechny servery obchodu. Poslední použití a poslední kontakt se mění jen u dotazů, které projdou kontrolou klíče a limitu.",
      },
      { type: "heading", text: "Hlášení novějších pluginů" },
      { type: "p", text: "Novější verze pluginu mohou quickshopu říct o něco víc. Všechno je to volitelné: verze pluginu starší než 1.10.0 nic z toho neposílají a fungují beze změny. Dotaz na objednávky může přidat tyto parametry, které quickshop ukládá nejvýš jednou za minutu pro každý server a ukazuje na stránce „Servery“ obchodu. Hodnota, kterou nedokáže přečíst, se zahodí a dotaz odpoví jako obvykle." },
      {
        type: "table",
        columns: ["Parametr", "Hodnota"],
        rows: [
          ["players", "Hráči online, celé číslo do 100 000."],
          ["max_players", "Počet slotů pro hráče, celé číslo do 100 000. Když je players vyšší, players se zahodí."],
          ["platform", "Serverový software, například Paper 1.21.4: až 40 písmen, číslic, mezer a znaků . _ ( ) + / -"],
          ["version", "Verze pluginu: až 32 písmen, číslic a znaků . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail hlásí, že provedení objednávky selhalo: JSON { shop_id, order_id, claim_token, error }, kde order_id může být záznam <order id>~<part>. S tokenem převzetí objednávky nebo její části se objednávka vrátí mezi nedoručené i s chybou a znovu se nespustí, dokud prodejce doručení nezopakuje nebo objednávku neoznačí jako doručenou. Bez tokenu zůstane nepřevzatá objednávka čekat, takže ji plugin zkusí znovu při některém dalším dotazu. Prodejce vidí chybu na stránce objednávky jako „POSLEDNÍ CHYBA“ a v její historii. Stejná chyba nahlášená znovu se zaznamená jen jednou. Odpoví recorded: true nebo false, 409 already_delivered, refunded nebo disputed, nebo 404 Order not found, a povolí 120 hlášení za minutu na obchod." },
    ],
  },

  {
    section: "Objednávky a peníze",
    slug: "orders",
    title: "Objednávky",
    summary: "Sleduj každý prodej od platby po doručení.",
    blocks: [
      {
        type: "p",
        text: "Otevři „Objednávky“ v obchodě a uvidíš jeho objednávky od nejnovějších, nebo „Poslední objednávky“ na úvodní stránce panelu pro všechny své obchody. Načítá se 100 najednou; „Načíst starší objednávky“ na konci seznamu načte dalších 100. Hledej podle produktu, hráče nebo ID objednávky a filtruj podle stavu, v rámci načtených objednávek. Dlaždice počítají objednávky ze seznamu a „Zachované tržby v tomto seznamu“ sečte ty nevrácené, zvlášť pro každou měnu.",
      },
      {
        type: "table",
        columns: ["Stav", "Význam"],
        rows: [
          ["„Čeká“", "Zaplaceno, čeká na doručení pluginem."],
          ["„Doručeno“", "Plugin objednávku převzal a spouští její příkazy ve hře."],
          ["„Selhalo“", "Příkaz na serveru selhal. Odstraň příčinu a pak použij „Zopakovat doručení“ nebo objednávku označ jako doručenou."],
          ["„Pozastaveno“", "Pozdrženo, protože platba je ve sporu. Plugin ji nedoručí, dokud Stripe spor neuzavře."],
          ["„Vráceno“", "Peníze se vrátily kupujícímu. Nezapočítává se do součtů a nikdy nebude doručeno."],
        ],
      },
      {
        type: "p",
        text: "Stránka objednávky ukazuje herní jméno, e-mail kupujícího ze Stripe, součet, čas objednávky a doručení, server, na který je objednávka směrována, ID objednávky a příkazy doručení. Objednávky zdarma s kódem 100 % nebo voucheru mají součet 0 a nemají e-mail.",
      },
      { type: "heading", text: "Označit jako doručené" },
      {
        type: "p",
        text: "Majitel obchodu může čekající objednávku vyřídit ručně: když předměty vydal sám nebo ji plugin nemůže doručit (příliš velká pro plugin nebo objednávka na více serverů z doby před dělením objednávek). „Označit jako doručené“ požádá o potvrzení a pak objednávku zapíše jako „Doručeno ručně“, s datem a osobou. Plugin ji potom nikdy neprovede, i kdyby ji už měl ve frontě, a objednávka přestane blokovat smazání obchodu. Nelze to vrátit a vrácené objednávky ani objednávky s otevřeným sporem takto označit nejde.",
      },
      { type: "note", text: "Objednávce, která uvízla jako „Čeká“, je věnována sekce v [Řešení problémů](#troubleshooting)." },
    ],
  },
  {
    section: "Objednávky a peníze",
    slug: "refunds-disputes",
    title: "Vratky a spory",
    summary: "Vracej peníze a řeš zpětné stržení plateb.",
    blocks: [
      {
        type: "p",
        text: "Na stránce objednávky „Vrátit peníze za objednávku“ vrátí kupujícímu celou částku z tvého účtu Stripe a quickshop ti vrátí svou provizi z této částky. Nelze to vrátit zpět. Nedoručená objednávka už nikdy nebude doručena; předměty vydané ve hře se automaticky neodebírají, takže je v případě potřeby odeber sám.",
      },
      {
        type: "list",
        items: [
          "Plná vratka provedená v panelu Stripe zde také označí objednávku jako vrácenou, ale nevrací provizi platformy; peníze vrať z quickshop, abys provizi získal zpět. Částečná vratka provedená ve Stripe nechá objednávku beze změny.",
          "Po plné vratce dostane kupující e-mail, že se mu peníze vrací. Když má platba fakturu, každá vratka dostane opravnou fakturu, i částečná a provedená v panelu Stripe, a e-mail na ni odkazuje.",
          "Objednávky zdarma nemají platbu, takže není co vracet.",
          "Pokud Stripe odmítne, nic se nevrátí a zpráva uvede důvod, například spor o platbu nebo příliš nízký zůstatek Stripe.",
          "Členové týmu mohou vracet objednávky obchodů, které pomáhají spravovat.",
        ],
      },
      { type: "heading", text: "Spory" },
      {
        type: "p",
        text: "Když kupující zpochybní platbu ve své bance, objednávka má stav „Ve sporu“ a pokud ještě nebyla doručena, je pozdržena, aby se nic nevydalo, dokud jsou peníze ve sporu. Odpověz v panelu Stripe před termínem Stripe. Výhra nebo uzavření jako dotaz uvolní pozdrženou objednávku a doručí ji; prohra způsobí, že se objednávka počítá jako vrácená. Doručená objednávka zůstane v obou případech doručená.",
      },
      { type: "note", text: "Ty jsi prodávající všeho, co tvůj obchod prodává, takže vratky a zpětná stržení plateb řešíš sám, na svém účtu Stripe." },
    ],
  },
  {
    section: "Objednávky a peníze",
    slug: "fees-and-payouts",
    title: "Provize a výplaty",
    summary: "Kolik platíš a jak dostáváš peníze.",
    blocks: [
      {
        type: "p",
        text: `Otevření obchodu je zdarma. quickshop z každého prodeje strhává provizi platformy podle plánu majitele obchodu: ${FEE} ve Free, ${PRO_FEE} v Pro a ${PLANS.NETWORK.feePercent === 0 ? "žádnou" : NETWORK_FEE} v Network. Stripe připočítává svůj poplatek za zpracování, strhávaný z tvého zůstatku Stripe. Stránka „Peněženka“ ukazuje provizi, která se na tebe vztahuje, i individuální sazbu, pokud byla s tebou dohodnuta.`,
      },
      {
        type: "p",
        text: "Stripe strhává provizi platformy v okamžiku prodeje, takže později není co platit. Vratka objednávky z quickshop ti provizi vrací. Objednávky zdarma nemají poplatky. Každý měsíc dostaneš jeden dokument s provizemi zaplacenými v předchozím měsíci; viz [Faktury a potvrzení](#invoices).",
      },
      {
        type: "p",
        text: "Stripe automaticky vyplácí zůstatek na tvůj bankovní účet podle svého běžného harmonogramu. Nejsou žádosti o výplatu ani čekání na quickshop. „Peněženka“ ukazuje tvůj výdělek v každé měně po vratkách a tvých posledních 30 dní.",
      },
      { type: "note", text: "Ty jsi prodávající všeho, co tvůj obchod prodává, takže daně, vratky a zpětná stržení plateb řešíš na své straně a ve svém panelu Stripe." },
    ],
  },
  {
    section: "Objednávky a peníze",
    slug: "invoices",
    title: "Faktury a potvrzení",
    summary: "Jaké dokumenty dostáváš ty a tvoji kupující.",
    blocks: [
      {
        type: "p",
        text: "Dokumenty dostávají tři druhy plateb: to, co hráči platí tvým obchodům, kde jsi prodávajícím ty, a to, co platíš za plán a provize strhávané z tvého prodeje, kde je prodávajícím quickshop.",
      },
      { type: "heading", text: "Potvrzení pro kupující" },
      {
        type: "list",
        items: [
          "Každá zaplacená objednávka dostane od quickshop potvrzovací e-mail na adresu, kterou kupující zadal ve Stripe: předměty, součet, ID objednávky a odkaz na potvrzení Stripe, které ukazuje název tvé firmy a veřejné údaje z tvého účtu Stripe.",
          "Stripe může posílat i vlastní potvrzení. V panelu Stripe zapni „Successful payments“ a „Refunds“ v „Settings“, „Customer emails“ a nastav branding a veřejné údaje firmy; to právě kupující vidí.",
          "Objednávky zdarma nemají platbu, takže nemají potvrzení.",
        ],
      },
      { type: "heading", text: "Faktury pro kupující" },
      { type: "p", text: "Ve výchozím stavu vypnuto. Zapni „FAKTURY PRO KUPUJÍCÍ“ na stránce „Peněženka“ a Stripe vystaví z tvého účtu Stripe zaplacenou fakturu ke každé platbě." },
      {
        type: "list",
        items: [
          "Platba pak žádá o fakturační adresu a umožňuje nakoupit jako firma, s názvem firmy a DIČ, které se dostanou na fakturu.",
          "Faktura využívá tvá nastavení faktur ve Stripe: číslování a prefix, patičku, branding a tvé daňové číslo. Nastav je v panelu Stripe v „Settings“, „Billing“, „Invoices“, než to zapneš.",
          "Potvrzovací e-mail odkazuje na PDF faktury. Stripe posílá fakturu i sám, když je zapnuto „Successful payments“.",
          "Stripe za každou takto vystavenou fakturu účtuje poplatek z tvého zůstatku Stripe.",
          "Toto nastavení patří k tvému účtu Stripe, takže se týká i prodeje v quickpay, a platí pro platby zahájené minutu po změně.",
          "Když je vypnuto, kupující, který potřebuje fakturu, požádá o ni tebe a ty ji vystavíš ve svém účetním programu nebo v panelu Stripe. Objednávka ukazuje jeho e-mail.",
        ],
      },
      { type: "heading", text: "Vratky a opravné faktury" },
      {
        type: "p",
        text: "Plná vratka pošle kupujícímu e-mail, že se mu peníze vrací, s potvrzením Stripe. Když má platba fakturu, quickshop na tvém účtu Stripe vystaví ke každé vratce opravnou fakturu, i k vratkám provedeným v panelu Stripe, a e-mail o vratce na ni odkazuje. Částečné vratky dostanou opravnou fakturu na vrácenou částku, bez e-mailu. Opravná faktura, kterou se nepodařilo vystavit, se zapíše do logu a jde vystavit z faktury v panelu Stripe.",
      },
      { type: "heading", text: "Faktury za tvůj plán" },
      {
        type: "list",
        items: [
          "Každá platba za Pro nebo Network dostane fakturu v měně zvolené při platbě: PLN, EUR nebo USD. „Účet“, „Faktury“ je vypisuje s PDF a odkazem na stránku faktury Stripe, a k tomu opravnou fakturu ke každé vrácené částce, i částečné.",
          "Přechod mezi Pro a Network Stripe vyúčtuje poměrně a faktura to ukazuje.",
          "Platba žádá o jméno a příjmení a fakturační adresu. Název firmy a daňové číslo jsou nepovinné: jako soukromá osoba je nech prázdné a dokumenty ukážou jen tvé jméno, příjmení a adresu. „Fakturační údaje“ otevře stránku fakturace Stripe, kde je pro další dokumenty změníš.",
        ],
      },
      { type: "heading", text: "Dokumenty s provizemi platformy" },
      {
        type: "list",
        items: [
          "Druhého dne každého měsíce dostane každý prodejce, který v předchozím měsíci zaplatil provize, dokument, který je vypisuje zvlášť pro každou aplikaci, quickshop a quickpay, a každou měnu.",
          "Provize už byly z každého prodeje strženy, takže dokument se vystavuje jako zaplacený. Není co platit.",
          "Dokument Stripe zahrnuje jednu měnu, takže při prodeji ve více měnách dostaneš jeden dokument na každou.",
          "Vidíš je v „Faktury“ na stránce „Účet“, pod fakturami za plán, s PDF.",
        ],
      },
      {
        type: "p",
        text: "Faktury za plán, dokumenty s provizemi a k nim opravné faktury obsahují jméno a adresu vystavitele a informaci, že vystavitel je osvobozen od DPH podle art. 113 ust. 1 polského zákona o DPH, takže DPH neuvádějí a neúčtuje se.",
      },
      {
        type: "note",
        text: "Ty jsi prodávající ve svých obchodech, takže DPH a další daně z tvého prodeje jsou na tvé straně a quickshop k tvým platbám žádnou daň nepřipočítává. Provize platformy je u každé platby v panelu Stripe vidět jako poplatek aplikace (application fee).",
      },
    ],
  },
  {
    section: "Objednávky a peníze",
    slug: "analytics",
    title: "Prodeje a statistiky",
    summary: "Jak číst grafy prodejů.",
    blocks: [
      {
        type: "p",
        text: "Stránka obchodu ukazuje graf prodejů za posledních 7, 30, 90 nebo 365 dní, s příjmem, počtem objednávek (včetně těch zdarma) a změnou obou oproti stejnému počtu dní dříve. Vrácené objednávky se všude vynechávají.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Grafy prodejů", `${ANALYTICS_DAYS.BASIC} dní`, `${ANALYTICS_DAYS.PRO} dní`, `${ANALYTICS_DAYS.NETWORK} dní`],
          ["Rozsahy", "7d a 30d", "7d, 30d a 90d", "7d, 30d, 90d a 365d"],
          ["Srovnání s předchozím obdobím", "7d", "7d a 30d", "7d, 30d a 90d"],
        ],
      },
      {
        type: "p",
        text: "Dlaždice pod grafem - posledních 24 hodin, 7 dní, 30 dní a celkový výdělek - na plánu nezávisí. Úvodní stránka panelu sčítá obchody, jejichž jsi majitelem, bez těch, které ti někdo sdílel: počet obchodů, prodané produkty (objednávky, které nebyly vráceny), výdělek a tvých posledních 30 dní. Historie omezuje jen grafy; žádný plán objednávky nemaže.",
      },
    ],
  },
  {
    section: "Objednávky a peníze",
    slug: "payment-methods",
    title: "Platební metody",
    summary: "Jaké platební metody kupující vidí a jak přidat další.",
    blocks: [
      {
        type: "p",
        text: "Platba běží na tvém vlastním účtu Stripe a Stripe vybírá metody, které každému kupujícímu ukáže: ty zapnuté na tvém účtu, které odpovídají zemi kupujícího, měně obchodu a částce. Karty, Apple Pay a Google Pay fungují téměř všude. Místní metody, jako BLIK, Przelewy24, iDEAL, Bancontact a EPS, se objeví tam, kde se hodí.",
      },
      {
        type: "p",
        text: "Stránka „Peněženka“ vypisuje metody aktivní na tvém účtu a ty zapnuté, ale stále čekající na Stripe. „Zapnout další ve Stripe“ otevře panel Stripe v „Settings“, „Payment methods“. Některé metody vyžadují od tebe další údaje, než je Stripe aktivuje.",
      },
      {
        type: "table",
        columns: ["Metoda", "Měna obchodu", "Dobré vědět"],
        rows: [
          ["Karty, Apple Pay, Google Pay, Link", "Libovolná", "Apple Pay a Google Pay se objeví na zařízeních a v prohlížečích, kde je kupující nastavil."],
          ["BLIK", "PLN", "Kupující v Polsku potvrzují platbu kódem z aplikace banky."],
          ["Przelewy24", "PLN nebo EUR", "Rychlé online převody v Polsku."],
          ["iDEAL", "EUR", "Online bankovní platby v Nizozemsku."],
          ["Bancontact", "EUR", "Platby kartou a v aplikaci v Belgii."],
          ["EPS", "EUR", "Online bankovní platby v Rakousku."],
          [
            "Inkaso SEPA a další inkasa",
            "Podle metody",
            "Platba se vypořádává několik dní. Objednávka se zapíše a doručí až poté. Platba tyto metody skryje, když byl použit slevový kód s limitem použití.",
          ],
        ],
      },
      { type: "heading", text: "Nedostupné" },
      {
        type: "list",
        items: [
          "PayPal. Přes Stripe je PayPal dostupný jen pro marketplace, které samy přijímají platby. Stripe ho platformám jako quickshop, kde každý prodejce přijímá platby přímo na vlastní účet, nenabízí.",
          "paysafecard. Stripe paysafecard nepodporuje. Vyžadovalo by to samostatnou smlouvu s paysafecard a platební cestu mimo Stripe, kterou quickshop nemá.",
        ],
      },
      { type: "heading", text: "Vratky" },
      {
        type: "p",
        text: "Vratka se vrací na metodu, kterou kupující zaplatil. U metod jiných než karty potřebuje Stripe dostatečný dostupný zůstatek na tvém účtu, jinak se vratka nezdaří, místo aby čekala. BLIK, Przelewy24, iDEAL, Bancontact a EPS potvrzují platbu hned, takže doručení je stejně rychlé jako u karty.",
      },
    ],
  },
  {
    section: "Příručka prodejce",
    slug: "healthy-stripe-account",
    title: "Pečuj o účet Stripe",
    summary: "Drobná nastavení, díky nimž výplaty plynou a sporů je málo.",
    blocks: [
      {
        type: "p",
        text: "Stripe pozorně sleduje účty, které prodávají digitální předměty. Většina potíží začíná kupujícím, který platbu nepozná nebo se s tebou nemůže spojit. Tato nastavení zaberou pár minut v panelu Stripe a většině z nich předcházejí.",
      },
      {
        type: "list",
        items: [
          "Popis na výpisu. V „Settings“, „Business details“ nastav název, který tvoji hráči znají, například název serveru. Kupující ho vidí na výpisu z banky a název, který nikdo nepozná, je častý důvod sporů.",
          "Kontaktní e-mail a stránka. Do veřejných údajů přidej kontaktní e-mail, telefonní číslo, pokud ho máš, a odkaz na obchod. Stripe je ukazuje na potvrzeních. Pokyny Mojangu také vyžadují, aby se s tebou kupující mohli spojit jinak než přes chat nebo odkaz na fórum.",
          "Jasné produkty. Napiš přesně, co balíček dává, na kterém serveru a na jak dlouho. „VIP na 30 dní na Survivalu: /hat a zlaté jméno“ je lepší než „VIP“.",
          "Pravidla vratek. Uveď je v obchodě i v pravidlech serveru a drž se jich. Viz [Nezletilí a vratky](#minors-and-refunds).",
          "Záznam o doručení. Každá objednávka uchovává herní jméno hráče, e-mail kupujícího, čas doručení a spuštěné příkazy. Uchovávej i logy serveru. To jsou tvé důkazy, když platba skončí ve sporu.",
          "Odpovídej Stripe. Když Stripe žádá o dokumenty nebo údaje, odpovídej rychle. Stránka „Peněženka“ ukazuje, kdy na něco Stripe čeká.",
          "Udržuj spory vzácné. Karetní organizace dávají firmám s mnoha spory do programů sledování. Vrať peníze za poctivý omyl dřív, než kupující půjde do banky.",
        ],
      },
      { type: "note", text: "Účet Stripe je tvůj a přímo se na něj vztahují podmínky Stripe. quickshop nemůže zrušit omezení, které na něj Stripe uvalí." },
    ],
  },
  {
    section: "Příručka prodejce",
    slug: "disputes",
    title: "Spory a zpětná stržení plateb",
    summary: "Co se děje, když kupující jde do banky, a jak odpovědět.",
    blocks: [
      {
        type: "p",
        text: "Spor, neboli zpětné stržení platby (chargeback), začíná, když kupující požádá banku o stornování platby kartou. Stripe hned stáhne z tvého zůstatku částku sporu a případný poplatek za spor a pak tě o tom informuje. Pak spor přijmeš nebo před termínem pošleš důkazy, obvykle od 7 do 21 dní podle karetní organizace. Rozhoduje banka kupujícího.",
      },
      {
        type: "p",
        text: "Kupující obvykle mohou spor zahájit do zhruba 120 dnů po zaplacení. quickshop označí objednávku jako „Ve sporu“ a pokud ještě nebyla doručena, pozdrží ji, dokud Stripe spor neuzavře.",
      },
      { type: "heading", text: "Jak odpovědět na spor" },
      {
        type: "steps",
        items: [
          "Otevři spor v panelu Stripe a poznamenej si jeho důvod a termín.",
          "Otevři objednávku v quickshop. Poznamenej si herní jméno hráče, e-mail kupujícího, čas objednávky a doručení a spuštěné příkazy.",
          "Přidej důkazy, že hráč nákup dostal: logy serveru s příkazy, vstup hráče na server po nákupu a používání toho, co koupil.",
          "Přidej svá pravidla vratek a zprávy vyměněné s kupujícím.",
          "Napiš krátké, věcné shrnutí a odešli. Stripe přijímá jen jednu odpověď, takže přilož vše najednou.",
        ],
      },
      {
        type: "table",
        columns: ["Důvod", "Co pomáhá"],
        rows: [
          [
            "Podvod (Fraudulent)",
            "Důkaz, že nakoupil hráč majitele karty: stejný hráč vstupoval na server před nákupem i po něm, používal předměty nebo už dříve nakupoval bez problémů. Pokud byla platba potvrzena přes 3D Secure, Stripe to připojí za tebe.",
          ],
          ["Produkt nedorazil (Product not received)", "Čas doručení a příkazy ze stránky objednávky a logy serveru, na kterých je vidět, že předměty dorazily."],
          ["Produkt nevyhovuje (Product unacceptable)", "Popis produktu z okamžiku nákupu a to, co hráč dostal."],
          ["Nepoznaná platba (Unrecognized)", "Tvůj popis na výpisu, potvrzovací e-mail a údaje o objednávce. Kupující často jen nepoznal název."],
          ["Duplikát (Duplicate)", "Důkaz, že každá platba byla samostatnou objednávkou, nebo vratka duplikátu."],
          ["Nezpracovaná vratka (Credit not processed)", "Tvá pravidla vratek a důvod, proč tato objednávka nesplňovala podmínky, nebo důkaz vratky."],
        ],
      },
      { type: "heading", text: "Dotazy" },
      {
        type: "p",
        text: "Některé spory začínají dotazem, tedy žádostí o informace před zpětným stržením platby. Vždy na něj odpovídej. Ignorovaný dotaz se obvykle změní ve zpětné stržení platby, které nejde vyhrát.",
      },
      { type: "heading", text: "Kdy spor přijmout" },
      {
        type: "p",
        text: "Pokud má kupující pravdu nebo částka nestojí za tvůj čas, spor přijmi. Prohraný spor se zde počítá jako vratka a pozdržená objednávka pak nebude nikdy doručena. Vratka provedená dřív, než kupující spor zahájí, umožňuje poplatku za spor úplně předejít.",
      },
    ],
  },
  {
    section: "Příručka prodejce",
    slug: "minors-and-refunds",
    title: "Nezletilí a vratky",
    summary: "Mnoho hráčů je mladších 18 let. Připrav se na to.",
    blocks: [
      {
        type: "p",
        text: "Mnoho hráčů Minecraftu jsou děti nebo teenageři a někteří platí kartou rodiče bez ptaní. Když rodič uvidí stržení, často volá do banky a ty dostaneš spor o podvod, který se těžko vyhrává. Jasná pravidla a rychlá vratka stojí méně než prohraný spor.",
      },
      {
        type: "list",
        items: [
          "Sepiš pravidla vratek a ukaž je v obchodě i v pravidlech serveru. Napiš, kdy peníze vracíš, například za platbu bez souhlasu majitele karty, za objednávku, která nikdy nedorazila, nebo za duplikát.",
          "Napiš, že hráči mladší 18 let potřebují před nákupem souhlas rodiče nebo zákonného zástupce.",
          "Když ti rodič řekne o nákupu, se kterým nesouhlasil, vrať peníze za objednávku a pak odeber předměty ve hře. Rychlá vratka obvykle spor zastaví.",
          "Na žádosti o vratku odpovídej rychle, e-mailem. Pokyny Mojangu také vyžadují, aby kupující měli přístup k historii svých plateb a nákupů; stránka „Objednávky“ najde každou objednávku hráče podle herního jména.",
          "V některých zemích mají spotřebitelé právo od online nákupu odstoupit, se zvláštními pravidly pro digitální obsah doručený okamžitě. Co platí, závisí na tom, kde jsi ty a tvoji kupující, takže si ověř místní spotřebitelské předpisy.",
        ],
      },
      {
        type: "note",
        text: "„Vrátit peníze za objednávku“ na stránce objednávky vrátí kupujícímu celou částku a quickshop ti vrátí svou provizi. Nelze to vrátit zpět a už doručené předměty zůstanou ve hře, pokud je neodebereš.",
      },
    ],
  },
  {
    section: "Příručka prodejce",
    slug: "fraud",
    title: "Podvody, Radar a 3D Secure",
    summary: "Drž ukradené karty mimo obchod.",
    blocks: [
      {
        type: "p",
        text: "Digitální předměty doručované za pár sekund přitahují ukradené karty. Spor o podvod tě stojí platbu, předměty i poplatek, takže se vyplatí podvod zastavit včas.",
      },
      { type: "heading", text: "Co dělá Stripe" },
      {
        type: "list",
        items: [
          "Radar, systém Stripe pro odhalování podvodů, kontroluje platby kartou a blokuje nejrizikovější. Platby v quickshop probíhají přímo na tvém účtu, takže platí tvá vlastní nastavení a pravidla Radaru.",
          "3D Secure žádá kupujícího o potvrzení platby v bance, obvykle v bankovní aplikaci. Platba ho používá, když to vyžaduje banka nebo předpisy, jako evropské silné ověření zákazníka (SCA), a když o to žádá Radar.",
          "Když platba potvrzená přes 3D Secure později skončí ve sporu jako podvod, ztráta obvykle přechází na banku karty. Stripe to u žádné jednotlivé platby nezaručuje.",
          "S Radar for Fraud Teams, placeným doplňkem Stripe, můžeš psát vlastní pravidla, například vyžadovat 3D Secure nad určitou částku nebo blokovat země, do kterých nikdy neprodáváš.",
        ],
      },
      { type: "heading", text: "Znaky ukradené karty" },
      {
        type: "list",
        items: [
          "Několik objednávek po sobě od jednoho hráče, každá s jinou kartou nebo jiným e-mailem.",
          "Úplně nový hráč, který hned kupuje nejdražší balíčky.",
          "Mnoho drobných plateb, což může znamenat, že někdo testuje karty.",
          "E-mail, který nemá nic společného s hráčem, nebo jednorázová adresa.",
        ],
      },
      { type: "heading", text: "Co dělat" },
      {
        type: "list",
        items: [
          "Vrať peníze za platbu, kterou považuješ za podvod, dřív než skončí ve sporu, a odeber předměty. Vratka stojí méně než spor.",
          "Procházej platby označené Radarem v panelu Stripe.",
          "Banuj hráče, kteří to zkoušejí dál. Objednávka ve sporu, která ještě nebyla doručena, zůstane pozdržena, dokud Stripe spor neuzavře.",
        ],
      },
    ],
  },
  {
    section: "Příručka prodejce",
    slug: "minecraft-rules",
    title: "Co mohou servery Minecraftu prodávat",
    summary: "Pokyny Mojangu jednoduše.",
    blocks: [
      {
        type: "p",
        text: "Pokud na serveru Minecraftu cokoli prodáváš, vztahují se na tebe Minecraft Usage Guidelines společnosti Mojang a o tom, zda je daný způsob výdělku s nimi v souladu, rozhoduje Mojang. Toto je krátké shrnutí. Přečti si úplné pokyny na minecraft.net/usage-guidelines, protože se čas od času mění.",
      },
      { type: "heading", text: "Můžeš prodávat" },
      {
        type: "list",
        items: [
          "Přístup na server, za stejnou cenu pro všechny a se stejným přístupem pro každého, kdo zaplatí.",
          "Kosmetiku, jako jsou čepice, mazlíčci, částice, barvy chatu nebo odznaky u jména. Ne pláště ani nic, co vypadá jako plášť z Minecraftu.",
          "Doplňky, které ovlivňují hru, pokud nekazí hru ostatním hráčům a nedávají výhodu v soutěžení.",
          "Herní měnu, pokud ji nelze vyplatit, přenést na jiné servery ani vyměnit za skutečné peníze a nevypadá jako Minecoins.",
          "Dary, pokud dárce nedostane nic, co může používat jen on. Odměny pro celý server po dosažení cíle sbírky jsou v pořádku.",
        ],
      },
      { type: "heading", text: "Nesmíš" },
      {
        type: "list",
        items: [
          "Prodávat výhody nad ostatními hráči, tedy takzvaný pay-to-win: například silnější zbraně, brnění nebo sady pro PvP či postup, kterého ostatní bez placení nedosáhnou.",
          "Prodávat pláště ani nic, co je má připomínat.",
          "Prodávat nic nevhodného pro všechny věkové skupiny. Pokyny uvádějí hazard jako nevhodný, takže si dobře rozmysli, než začneš prodávat placené náhodné odměny, jako jsou klíče od beden.",
          "Podmiňovat přístup na server vlastnictvím jiného produktu nebo služby.",
          "Dělat z obchodu dojem, že je oficiální nebo spojený s Mojangem či Microsoftem.",
        ],
      },
      { type: "heading", text: "Co musíš zobrazit" },
      {
        type: "list",
        items: [
          "Upozornění typu „NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT“ v obchodě, na webu a v oznámeních. Obchod quickshop ho ukazuje v patičce; přidej ho i na své stránky.",
          "Kdo server provozuje a prodává předměty a jak se s tebou spojit kvůli nákupům. Odkaz na chat nebo fórum nestačí, takže uveď e-mail.",
          "Veškerý obsah a ceny, než hráč vstoupí na server nebo se zaregistruje.",
          "Historii plateb a nákupů pro každého, kdo ti zaplatil. To zajišťují potvrzovací e-maily a tvá stránka „Objednávky“.",
          "Že odpovídáš za data a soukromí svých hráčů.",
        ],
      },
    ],
  },
  {
    section: "Příručka prodejce",
    slug: "taxes",
    title: "Daně a role prodávajícího",
    summary: "Prodávající jsi ty. Co to znamená, v obecném rámci.",
    blocks: [
      {
        type: "p",
        text: "quickshop ti dává obchod, platbu a doručování, ale prodávající jsi ty. Platby probíhají na tvém vlastním účtu Stripe, kupující nakupují od tebe a daně z tvého prodeje jsou na tvé straně. quickshop k tvým platbám žádnou daň nepřipočítává a nic za tebe nehlásí ani nevyúčtovává.",
      },
      { type: "heading", text: "Prodej jako soukromá osoba" },
      {
        type: "p",
        text: "Mnoho majitelů serverů začíná bez firmy a Stripe umožňuje zaregistrovat se jako soukromá osoba. V mnoha zemích je ale pravidelný prodej za účelem výdělku podnikáním, i když je malý. Může to znamenat registraci, vedení evidence, placení daně z příjmu z výdělků nebo účtování DPH či daně z prodeje. V některých zemích existují částky, pod kterými se část těchto povinností neuplatňuje, a u digitálních předmětů mohou pravidla záviset na tom, kde kupující bydlí.",
      },
      {
        type: "list",
        items: [
          "Zda tě pravidelný prodej činí podnikatelem tam, kde bydlíš, a zda se musíš registrovat.",
          "Jak jsou zdaněny tvé výdělky a jakou evidenci musíš vést. V tom pomáhají reporty Stripe a tvá stránka „Objednávky“.",
          "Zda musíš účtovat DPH, GST nebo daň z prodeje, od jaké částky a pro které kupující.",
          "Zda musí kupující dostat fakturu nebo účtenku v určité podobě. „FAKTURY PRO KUPUJÍCÍ“ na stránce „Peněženka“ způsobí, že faktury místo tebe vystavuje Stripe.",
          "Pokud je ti méně než 18 let, nejdřív si promluv s rodičem nebo zákonným zástupcem. To, zda můžeš mít účet Stripe nebo podnikat, závisí na podmínkách Stripe a místním právu.",
        ],
      },
      {
        type: "note",
        text: "Jde o obecné informace, ne o právní ani daňovou radu, a předpisy se v jednotlivých zemích liší. Než začneš prodávat, zeptej se na místním finančním úřadě nebo u účetního a uchovej si jejich odpověď písemně.",
      },
    ],
  },

  {
    section: "Účet",
    slug: "plans",
    title: "Plány: Free, Pro a Network",
    summary: "Začni zdarma a přejdi výš, když povyrosteš.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Cena za měsíc", "Zdarma, navždy", planPrices("PRO"), planPrices("NETWORK")],
          ["Provize platformy z prodeje", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Poplatky Stripe za zpracování", "Platíš Stripe", "Platíš Stripe", "Platíš Stripe"],
          ["Tvé obchody", ...planCount("shops", "Bez limitu")],
          ["Servery na obchod", ...planCount("serversPerShop", "Bez limitu")],
          ["Viditelné produkty na obchod", ...planCount("activeProductsPerShop", "Bez limitu")],
          ["Členové týmu na obchod", ...planSeats("Jen vlastník", "{n}, s rolemi")],
          ["Grafy prodejů", `${ANALYTICS_DAYS.BASIC} dní`, `${ANALYTICS_DAYS.PRO} dní`, `${ANALYTICS_DAYS.NETWORK} dní`],
          ["Produkty, platba, doručení pluginem, vouchery a slevové kódy", "Ano", "Ano", "Ano"],
          ["Varianty, balíčky a sklad", ...planHas("advancedProducts", "Ano", "Ne")],
          ["Plánované akce a zveřejnění", ...planHas("scheduledPromotions", "Ano", "Ne")],
          ["Pokročilé slevové kódy", ...planHas("advancedCoupons", "Ano", "Ne")],
          ["Prémiové motivy", ...planHas("premiumThemes", "Ano", "Ne")],
          ...(DOMAINS ? [["Vlastní doména", DOMAINS_ON_BASIC ? "Ano" : "Ne", "Ano", "Ano"]] : []),
          ["Widgety obchodu a pokročilý vzhled", ...planHas("advancedAppearance", "Ano", "Ne")],
          ["Skrytí „Powered by quickshop“", ...planHas("branding", "Ano", "Ne")],
          ["Pokročilé reporty, exporty CSV a záloha obchodu", ...planHas("exports", "Ano", "Ne")],
          ["Vlastní CSS", ...planHas("customCss", "Ano", "Ne")],
          ["Role v týmu", ...planHas("advancedRoles", "Ano", "Ne")],
          ["REST API jen pro čtení", ...planHas("apiAccess", "Ano", "Ne")],
          ["Přehled všech obchodů a serverů", ...planHas("networkManagement", "Ano", "Ne")],
          ["Prioritní podpora", ...planHas("prioritySupport", "Ano", "Ne")],
        ],
      },
      {
        type: "p",
        text: "Bez limitu znamená bez limitu plánu, v rámci férového používání. Viditelné produkty jsou ty, které nejsou skryté, server je jedna interní adresa v režimech serveru a do členů týmu se počítají i čekající pozvání. Poplatky Stripe za zpracování nejsou součástí žádného plánu: Stripe si je strhává z tvého vlastního zůstatku Stripe.",
      },
      { type: "heading", text: "Co který plán obsahuje" },
      {
        type: "p",
        text: `Free otevře ${FREE_LIMITS.shops} obchod s ${FREE_LIMITS.serversPerShop} serverem a až ${FREE_LIMITS.activeProductsPerShop} viditelnými produkty. Prodáváš hodnosti, kity a klíče, které doručí plugin, dáváš slevové kódy s procentní slevou, limitem použití a datem konce, používáš standardní motivy, oznamovací lištu a komunitní widget a vidíš grafy prodejů za ${ANALYTICS_DAYS.BASIC} dní. Každý plán má stránku „Servery“ a u každé objednávky časovou osu doručení, od platby po server, který ji provedl. Obchod spravuješ jen ty.`,
      },
      {
        type: "p",
        text: `Pro je pro rostoucí servery: až ${PRO_LIMITS.shops} obchodů, ${PRO_LIMITS.serversPerShop} serverů a ${PRO_LIMITS.activeProductsPerShop} viditelných produktů na obchod, ${PRO_LIMITS.teamMembers} členové týmu na obchod, grafy prodejů za ${ANALYTICS_DAYS.PRO} dní a provize platformy ${PRO_FEE}. Přidává:`,
      },
      {
        type: "list",
        items: [
          "Varianty a balíčky: VIP na 30, 90 a 365 dní jako možnosti jednoho produktu, produkty spojené do balíčků a prodej, který skončí u skladové zásoby, kterou nastavíš.",
          "Plánované akce a zveřejnění: akce nebo nový produkt začne a skončí v čase, který zvolíš.",
          "Pokročilé slevové kódy: sleva o pevnou částku, datum začátku, minimální košík, kódy jen na některé produkty nebo kategorie a limit na hráče.",
          DOMAINS
            ? "Prémiové motivy, vlastní doménu, widgety obchodu s cílem prodeje a posledními nákupy a pokročilé nastavení vzhledu."
            : "Prémiové motivy, widgety obchodu s cílem prodeje a posledními nákupy a pokročilé nastavení vzhledu.",
          "Pokročilé reporty, exporty objednávek a prodejů do CSV a zálohu celého obchodu.",
          "Nastavení značky, například skrytí „Powered by quickshop“ v obchodě.",
        ],
      },
      {
        type: "p",
        text: `Network je pro sítě s mnoha servery a týmem: bez provize platformy (${NETWORK_FEE}), bez limitu plánu na obchody, servery a produkty, ${NETWORK_LIMITS.teamMembers} členů týmu na obchod a grafy prodejů za ${ANALYTICS_DAYS.NETWORK} dní. Obsahuje vše z Pro a přidává:`,
      },
      {
        type: "list",
        items: [
          "Role v týmu, takže podpora vyřizuje objednávky a doručení, aniž by sahala na produkty nebo výplaty.",
          "REST API jen pro čtení pro tvé vlastní nástroje a přehledy.",
          "Vlastní CSS nad libovolným motivem.",
          "Jeden přehled všech tvých obchodů a serverů.",
          "Prioritní podporu.",
        ],
      },
      {
        type: "p",
        text: "Správce může účtu také udělit Pro nebo Network, s datem konce nebo bez. Stránka „Účet“ pak ukazuje plán jako udělený a do kdy; dostaneš vyšší z plánu, který platíš, a uděleného, a když udělení skončí, znovu platí plán, který platíš.",
      },
      {
        type: "p",
        text: "Za placený plán platíš v PLN, EUR nebo USD. Platba navrhne měnu podle jazyka prohlížeče a ty ji můžeš změnit; předplatné a jeho faktury zůstávají v této měně. Poplatky Stripe za zpracování platí v každém plánu a individuální provize dohodnutá s tebou nahrazuje sazbu plánu.",
      },
      {
        type: "p",
        text: "Platba, výplaty, plugin, režimy serveru, vouchery, MOTD a stránka Look fungují v každém plánu stejně. Žádný plán nemaže objednávky; historie grafů omezuje jen to, co grafy ukazují.",
      },
      { type: "heading", text: "Změna plánu" },
      {
        type: "p",
        text: "Otevři „Účet“, pak „Zobrazit plány“ nebo „Spravovat plán“. Z Free výběr Pro nebo Network otevře platbu Stripe, která žádá o fakturační adresu; název firmy a daňové číslo jsou nepovinné. Plán se změní po potvrzení platby a obnovuje se každý měsíc, dokud ho nezrušíš.",
      },
      {
        type: "p",
        text: "V placeném plánu „Přepnout na Pro“ nebo „Přepnout na Network“ otevře stránku Stripe, která před potvrzením ukáže částku úměrnou zbytku fakturačního období. Předplatné si ponechává svou měnu; chceš-li platit v jiné, zruš plán a začni nový, až ten starý skončí.",
      },
      { type: "p", text: "„Přepnout na Free“ otevře stránku fakturace Stripe, kde plán zrušíš. Plán funguje do konce zaplaceného období a stránka „Účet“ ukazuje, do kdy." },
      { type: "p", text: "Každá platba dostane fakturu, viditelnou v „Faktury“ na stránce „Účet“ s PDF. Viz [Faktury a potvrzení](#invoices)." },
      {
        type: "p",
        text: `Přechod na menší plán nic nemaže. Obchody, servery, produkty a členové týmu nad novými limity dál fungují; jen nepřidáš další, dokud jsi nad limitem. Po návratu na Free má nový prodej provizi ${FEE}, delší grafy prodejů se zamknou${DOMAINS && !DOMAINS_ON_BASIC ? ", vlastní domény přestanou obchod otevírat, ale zůstanou uložené" : ""}, obchody s prémiovým motivem přejdou na výchozí vzhled a vlastní CSS se přestane uplatňovat. Akce, které už máš naplánované, proběhnou normálně.`,
      },
      { type: "note", text: "quickshop a quickpay mají společný účet, takže jeden plán platí pro oba." },
    ],
  },
  {
    section: "Účet",
    slug: "api",
    title: "REST API",
    summary: "Čti objednávky, produkty a prodeje ze svých vlastních nástrojů.",
    blocks: [
      { type: "p", text: "Plán Network obsahuje REST API jen pro čtení pro obchody, které vlastníš. Použij ho pro Discord bota, tabulku nebo vlastní přehled. Nikdy ve tvých obchodech nic nezmění." },
      { type: "heading", text: "Klíče API" },
      { type: "p", text: `V panelu otevři „Účet“ a najdi „API pro Network“. Vyber „Všechny tvé obchody“ nebo jeden obchod a klikni na „Nový API klíč“. Klíč začíná qsa_ a celý se ukáže jen jednou, tak si ho hned zkopíruj. Můžeš mít až ${MAX_API_KEYS} klíčů API, vidět, kdy byl každý naposledy použit, a kterýkoli z nich zrušit.` },
      { type: "note", text: "Klíče API a klíče pluginu jsou oddělené. Klíč pluginu nikdy nefunguje v REST API a klíč API nikdy nefunguje v pluginu. Zacházej s klíči API jako s hesly." },
      { type: "p", text: "Klíč pro obchod může vytvořit jen jeho vlastník. Obchody, které jen pomáháš spravovat jako člen týmu, do API nepatří. Klíč při každém dotazu kontroluje tvůj plán: pokud tvůj plán už nezahrnuje přístup k API, dotazy se odmítnou s 403 a kódem plan_feature, dokud nebudeš zase na Network. Zrušit klíč jde v jakémkoli plánu." },
      { type: "heading", text: "Posílání dotazů" },
      { type: "p", text: "Klíč posílej v hlavičce Authorization jako Bearer token. Každá odpověď je JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Co vrací"],
        rows: [
          ["GET /api/v1/shops", "Obchody, které klíč může číst, od nejstarších: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Objednávky, od nejnovějších. limit (od 1 do ${ORDER_PAGE_MAX}, výchozí ${ORDER_PAGE_DEFAULT}), cursor (next_cursor z předchozí stránky) a since (datum ISO 8601 nebo unixové sekundy; objednávky vytvořené v ten okamžik nebo později).`],
          ["GET /api/v1/shops/{id}/products", `Všechny produkty včetně skrytých, ve stálém pořadí. limit (od 1 do ${ORDER_PAGE_MAX}, výchozí ${ORDER_PAGE_DEFAULT}) a cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Tržby a počet objednávek po dnech UTC za posledních days dní včetně dneška, bez vrácených objednávek. days od 1 do ${PLANS.NETWORK.analyticsDays}, výchozí 30.`],
        ],
      },
      { type: "p", text: "Objednávky a produkty chodí po stránkách jako { \"data\": [...], \"next_cursor\": \"...\" }. Pro další stránku pošli next_cursor zpět jako cursor; když je null, další stránky nejsou. Obchody chodí jako { \"data\": [...] } a prodeje jako jeden objekt { \"data\": {...} }. Časy jsou unixové sekundy, dny prodejů jsou data YYYY-MM-DD a částky jsou obyčejná čísla." },
      {
        type: "list",
        items: [
          "Objednávka má id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed a created_at. E-mailové adresy kupujících nejsou nikdy součástí API.",
          "Produkt má id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at a updated_at.",
          "Prodeje mají currency, days, revenue, orders a series, s jednou položkou { day, revenue, orders } za každý den.",
        ],
      },
      { type: "heading", text: "Chyby a limity" },
      { type: "p", text: "Chyba je JSON s error: true a message a většina chyb nese i code." },
      {
        type: "table",
        columns: ["Stav", "Význam"],
        rows: [
          ["400", "Parametr není platný (code bad_request), například hodnota cursor, since nebo days. Zpráva řekne který."],
          ["401", "Klíč chybí, je špatný, zrušený nebo to není klíč API (code unauthorized)."],
          ["403", "Tvůj plán nezahrnuje přístup k API (code plan_feature)."],
          ["404", "Pro tento klíč neexistuje obchod s tímto id (code not_found): není tvůj, nebo je klíč pro jiný obchod."],
          ["429", `Příliš mnoho dotazů. Každý klíč smí poslat ${API_REQUESTS_PER_MINUTE} dotazů za minutu; počkej tolik sekund, kolik uvádí Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Účet",
    slug: "account",
    title: "Tvůj účet",
    summary: "Přihlášení, klíče, export dat a smazání účtu.",
    blocks: [
      {
        type: "p",
        text: "Přihlašuješ se přes Discord; není tu heslo. Stránka „Účet“ obsahuje tvůj plán, faktury za plán, dokumenty s provizemi a opravné faktury v „Faktury“, klíče API v „API klíče“, „Vyžádat svá data“ a „Smazat účet“.",
      },
      { type: "heading", text: "Faktury" },
      {
        type: "p",
        text: "„Faktury“ vypisuje tvé nejnovější dokumenty, až 24 faktur a 24 opravných faktur: faktury za plán s číslem, datem, součtem a stavem („Zaplaceno“, „Splatné“, „Neplatná“ nebo „Nezaplaceno“), měsíční dokumenty v „POPLATKY PLATFORMY“ a pod nimi opravné faktury, každý s PDF. „Fakturační údaje“ otevře stránku fakturace Stripe, kde změníš jméno a příjmení nebo název, adresu, daňové číslo či e-mail na dalších dokumentech; název firmy a daňové číslo jsou nepovinné. Tlačítko se objeví, když už máš fakturační profil, tedy po první platbě za plán nebo prvním dokumentu s provizemi.",
      },
      { type: "heading", text: "Stáhni si svá data" },
      {
        type: "p",
        text: "„Poslat mi moje data e-mailem“ pošle na tvůj e-mail z Discordu soubor se vším, co je o tvém účtu v quickshop a quickpay uloženo - obchody, produkty, objednávky, servery, stránky, prodeje a nákupy. Můžeš o to požádat dvakrát za hodinu.",
      },
      { type: "heading", text: "Smazání účtu" },
      {
        type: "p",
        text: "quickshop a quickpay mají společný účet, takže smazání zavře oba a nelze ho vrátit zpět. Další stránka vypisuje vše, co je třeba nejdřív vyřídit, a žádá o opsání fráze pro potvrzení.",
      },
      {
        type: "list",
        items: [
          "Nejdřív smaž své obchody. To trvale smaže jejich objednávky, takže si předtím stáhni svá data.",
          "Zruš plán Pro nebo Network a počkej, až předplatné skončí.",
          "Záležitosti quickpay, jako výplaty ze serverů Discord, předplatná stránek, otevřené spory a čekající žádosti o výplatu, vyřídíš v quickpay.",
        ],
      },
      {
        type: "p",
        text: "Okamžitě se smažou: přihlášení přes Discord, všechny relace, klíče API pluginu, tvá členství v cizích obchodech, pozvání poslaná tobě a tvé jméno, e-mail, avatar a uživatelské jméno na Discordu. Bez tvého jména a e-mailu zůstanou: záznamy o prodeji quickpay, které vyžadují účetní předpisy a pravidla zpětných stržení plateb. Samotný účet Stripe se nemaže - spravuješ ho ve Stripe. Opětovné přihlášení později vytvoří nový, prázdný účet.",
      },
    ],
  },
  {
    section: "Účet",
    slug: "legal",
    title: "Podmínky, soukromí a cookies",
    summary: "Dokumenty a volby, které se týkají tebe a tvých kupujících.",
    blocks: [
      {
        type: "p",
        text: "Podmínky služby, Podmínky pro prodejce, Smlouva o zpracování osobních údajů, Zásady ochrany soukromí a Zásady cookies jsou zveřejněny v polštině a angličtině. Založení obchodu, připojení Stripe a koupě plánu žádají o přijetí aktuálních verzí, když se změnily.",
      },
      { type: "p", text: "Prodávající jsi ty: tvoji kupující nakupují od tebe a quickshop zajišťuje platbu na tvém účtu Stripe. Obchod to kupujícím říká u tlačítka platby." },
      {
        type: "p",
        text: "quickshop používá nezbytné soubory cookie, aby fungovalo přihlášení. Počítání návštěv přes Vercel Analytics se zapne až po kliknutí na „Povolit analytiku“; „Odmítnout analytiku“ ho nechá vypnuté. Volbu můžeš kdykoli změnit tlačítkem „Cookie settings“ na stránce Zásad cookies. Tyto zásady jsou anglicky a polsky.",
      },
      {
        type: "note",
        text: "quickshop není oficiální produkt Minecraftu a není schválen Mojangem ani Microsoftem ani s nimi spojen. Ujisti se, že to, co prodáváš, je v souladu s EULA Minecraftu a pokyny Mojangu k komerčnímu využití.",
      },
    ],
  },

  {
    section: "Nápověda",
    slug: "troubleshooting",
    title: "Řešení problémů",
    summary: "Časté problémy a co s nimi dělat.",
    blocks: [
      { type: "heading", text: "Objednávka stojí jako „Čeká“" },
      {
        type: "list",
        items: [
          "Běží server a „Nastavení“ obchodu ukazují „Plugin připojen“? Pokud ne, zkontroluj shopId a apiKey a napiš /quickshop test, na Velocity /quickshopv test.",
          "Otevři stránku „Servery“ obchodu: vypisuje každý server, jehož plugin se dotazuje, kdy se každý naposledy ozval, a objednávky, které na něj čekají. Vlastní stránka objednávky ukazuje historii doručení (odesláno, doručeno, zopakováno nebo označeno ručně), poslední chybu nahlášenou novějším pluginem a, pokud to jde, „Zopakovat doručení“.",
          "V síti: odpovídá SERVER objednávky přesně serverInternalIp některého backendu, se stejnou velikostí písmen a portem? Backend dostává jen objednávky pro svou adresu, takže nesoulad nechá objednávku jako „Čeká“ bez jakéhokoli řádku v logu. Změna adresy režimu přesune jeho čekající objednávky, takže nastav i serverInternalIp na novou adresu.",
          "Má deliverToOfflinePlayers hodnotu false a kupující je offline? Objednávka se doručí, až vstoupí na server.",
          "Je objednávka „Pozastaveno“? Platba ve sporu čeká na Stripe.",
          "Podívej se do logu serveru. Plugin jednou zapíše do logu přeskočení objednávky s neplatným herním jménem nebo příliš velké pro API (proveď její příkazy sám, pak „Označit jako doručené“). Objednávky pozdržené pro offline kupující se do logu dostanou jen s debug: true.",
          "Říká stránka objednávky „DORUČIT RUČNĚ“? Objednávka zahrnuje více serverů a byla zapsána dřív, než se objednávky začaly dělit. Proveď její příkazy na správných serverech, pak „Označit jako doručené“.",
        ],
      },
      { type: "heading", text: "Zprávy, které vidí hráči" },
      { type: "p", text: "Hráči vidí zprávy v jazyce obchodu. Níže jsou v české verzi." },
      {
        type: "table",
        columns: ["Zpráva", "Proč", "Co dělat"],
        rows: [
          ["Tento obchod ještě není otevřený", "Obchod ještě nemá motiv.", "Nainstaluj na něj motiv."],
          ["Tento obchod zatím nemůže přijímat platby", "Stripe není připojený nebo není připravený.", "Dokonči Stripe na stránce „Peněženka“."],
          ["Minimální hodnota objednávky je ...", "Součet po slevových kódech je nižší než minimum Stripe pro měnu.", "Přidej předměty. Předměty zdarma fungují přes kód 100 % nebo voucher."],
          [
            "Tato objednávka je nižší než nejmenší platba, kterou tento obchod může přijmout",
            "Po přepočtu na měnu výplat je součet nižší než minimum té měny.",
            "Přidej předměty nebo nastav ceny obchodu v měně výplat.",
          ],
          ["Tento obchod je zavřený", "Voucher obchodu, jehož majitel smazal účet nebo ho právě maže.", "Není co dělat; obchod už předměty nevydává."],
          ["Už není k dispozici, odebráno z košíku", "Produkt byl skryt nebo smazán po načtení stránky.", "Nic; zbytek lze stále koupit."],
          ["Zadej své herní jméno: 3 až 16 písmen, číslic nebo podtržítek", "Jméno není jménem z Java Edition.", "Použij přesné jméno z Minecraftu."],
          ["Tento kód není platný / Tento kód je už vyčerpaný", "Chybný kód nebo žádná zbývající použití.", "Zkontroluj ho na stránce „Slevové kódy“."],
          ["S tímto kódem už máš otevřenou platbu", "Použití se drží pro nedokončenou platbu.", "Dokonči ji nebo počkej asi 30 minut."],
          ["Tento kód voucheru není platný / Tento voucher už byl uplatněn", "Chybný kód nebo dříve použitý.", "Zkontroluj ho na stránce „Vouchery“."],
          ["Platbu se nepodařilo zahájit", "Stripe platbu odmítl.", "Zkus to znovu nebo zkontroluj svůj účet Stripe."],
          ["Too many requests (vždy anglicky)", "Příliš mnoho pokusů za minutu.", "Počkej minutu."],
        ],
      },
      { type: "heading", text: "Zprávy, které vidíš ty" },
      {
        type: "table",
        columns: ["Zpráva", "Co dělat"],
        rows: [
          [
            "„Couldn't connect. Check your shopId and apiKey.“ (ve hře)",
            "Zkopíruj obojí znovu ze „Nastavení“. Smazaný klíč nebo klíč obchodu použitý pro jiný obchod také nebude fungovat. Pokud jsou obě hodnoty správné, quickshop odpověděl chybou: zkus to znovu o něco později.",
          ],
          ["„quickshop is rate limiting this shop right now. Try again in ...“ (ve hře)", "Víc než 20 testů za minutu pro tento obchod. Počkej, jak dlouho je uvedeno."],
          ["„Žádný plugin se zatím nepřipojil“", "Žádný plugin se ještě s quickshop pro tento obchod nespojil. Zkontroluj konfiguraci, načti ji znovu a pak otestuj."],
          ["„... includes up to ... stores. ... raises the limit.“", "Limit obchodů tvého plánu. Tvé obchody dál fungují; smaž ten, který už nepotřebuješ, nebo přejdi na vyšší plán v „Účet“."],
          ["„Dnešní směnný kurz se nepodařilo načíst, takže se nic nezměnilo“", "Uložení nové měny vyžaduje kurz. Zkus to znovu za pár minut."],
          ["„... have an open Stripe dispute / are not delivered yet / are still open“", "Obchod zatím nejde smazat. Viz [Nastavení obchodu](#shop-settings)."],
          ["„Tento motiv je součástí plánů Pro a Network“", "Prémiové motivy vyžadují Pro nebo Network na účtu majitele obchodu."],
          ["„Motiv může změnit jen majitel obchodu“", "Požádej majitele, aby ho nainstaloval."],
          ["„You can keep at most 10 credentials“", "Smaž nepoužívaný klíč na stránce „Účet“."],
        ],
      },
      { type: "p", text: "Nic se nenačítá? Stránka stavu ukazuje, zda běží quickshop, jeho API a vlastní domény: https://status.kotelek.dev" },
      { type: "p", text: "Pořád to nefunguje? Zeptej se na Discordu quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
