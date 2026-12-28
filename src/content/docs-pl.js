// Polish documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-i18n.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Polish versions show them.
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

export const CURRENCY_NAMES_PL = Object.freeze({
  PLN: "złoty polski",
  EUR: "euro",
  USD: "dolar amerykański",
  GBP: "funt brytyjski",
  CAD: "dolar kanadyjski",
  AUD: "dolar australijski",
  CHF: "frank szwajcarski",
  SEK: "korona szwedzka",
  NOK: "korona norweska",
  DKK: "korona duńska",
  CZK: "korona czeska",
  BRL: "real brazylijski",
  JPY: "jen japoński",
});

export const LANGUAGE_NAMES_PL = Object.freeze({
  en: "angielski",
  pl: "polski",
  de: "niemiecki",
  fr: "francuski",
  es: "hiszpański",
  it: "włoski",
  pt: "portugalski (Brazylia)",
  nl: "niderlandzki",
  sv: "szwedzki",
  nb: "norweski",
  da: "duński",
  fi: "fiński",
  cs: "czeski",
  sk: "słowacki",
  hu: "węgierski",
  ro: "rumuński",
  tr: "turecki",
  uk: "ukraiński",
  ja: "japoński",
});

export const VARIABLE_DESCRIPTIONS_PL = Object.freeze({
  player: "Nick kupującego w Minecraft",
  product: "Nazwa tego produktu",
  price: "Cena jednej sztuki w twoim sklepie, przed kodami rabatowymi",
  currency: "Kod waluty twojego sklepu",
  shop: "Nazwa twojego sklepu",
  order_id: "ID zamówienia, przydatne w logach i przy pomocy kupującym",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Brak" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_PL[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_PL[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("pl-PL");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("pl-PL")} do ${max.toLocaleString("pl-PL")}`];
});

const CUSTOM_DOMAIN = {
  section: "Sprzedaż",
  slug: "custom-domain",
  title: "Własna domena",
  summary: "Otwórz sklep pod własną domeną, na przykład shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Twój sklep może działać pod domeną, którą posiadasz, na przykład shop.example.com, zamiast pod linkiem quickshop. Płatność, plugin i dostarczanie działają tak samo, po zapłacie w Stripe kupujący wracają na twoją domenę, a link quickshop dalej działa.",
    },
    { type: "heading", text: "Konfiguracja" },
    {
      type: "steps",
      items: [
        "Otwórz „Ustawienia” sklepu, znajdź „Własna domena”, wpisz domenę i kliknij „Dodaj domenę”. Panel pokaże, gdzie zarządzasz DNS tej domeny, na przykład w Cloudflare.",
        DOMAIN_CONNECT
          ? "Jeśli panel proponuje „Połącz z Cloudflare”, kliknij, w razie potrzeby zaloguj się do Cloudflare i zatwierdź zmianę. Cloudflare doda oba rekordy z ustawieniem „DNS only” i odeśle cię do „Ustawienia”, gdzie DNS sprawdzi się samo. W przeciwnym razie, albo jeśli wolisz, kliknij „Dodaj rekordy ręcznie”."
          : "Zaloguj się tam, gdzie zarządzasz DNS tej domeny (u rejestratora, w Cloudflare, OVH i tak dalej).",
        `${DOMAIN_CONNECT ? "Aby dodać rekordy ręcznie, utwórz" : "Utwórz"} każdy z nich dokładnie tak, jak w tabeli w panelu: typ, nazwa, wartość i, w Cloudflare, „Proxy status” ustawiony na „DNS only”.`,
        "Odczekaj kilka minut i kliknij „Sprawdź DNS”. Gdy oba testy przejdą, domena ma status „Live”.",
        "Otwórz domenę. Pierwsza wizyta może potrwać kilka sekund, bo wtedy wystawiany jest certyfikat HTTPS.",
      ],
    },
    { type: "heading", text: "Rekordy" },
    {
      type: "table",
      columns: ["Twoja domena", "Rekord", "Wartość", "Proxy"],
      rows: [
        ["Subdomena, np. shop.example.com", "CNAME o nazwie shop", PROXY_HOST, "DNS only"],
        ["Domena główna, np. example.com", "Rekord A o nazwie @", "Adres IP pokazany w panelu", "DNS only"],
        ["Każda", "TXT o nazwie _quickshop.shop (albo _quickshop dla domeny głównej)", "quickshop-verify= i kod pokazany w panelu", "Bez proxy"],
      ],
    },
    {
      type: "p",
      text: "Rekord TXT potwierdza, że domena należy do ciebie, i wiąże ją z tym sklepem, więc nikt inny nie może jej podłączyć. Nie usuwaj go. Nazwy podajesz względem swojej domeny, tak jak chce większość dostawców DNS: shop, @ albo _quickshop.shop. Jeśli twój dostawca wymaga pełnej nazwy, na przykład _quickshop.shop.example.com, użyj szarej nazwy pokazanej w panelu pod każdym rekordem.",
    },
    {
      type: "note",
      text: "W Cloudflare rekord CNAME lub A musi mieć „DNS only” (szara chmurka), nigdy „Proxied” (pomarańczowa chmurka). Pomarańczowa chmurka ukrywa adres quickshop, więc „Sprawdź DNS” nie przejdzie, a domena nie dostanie certyfikatu HTTPS. Panel pisze „DNS only” przy każdym rekordzie, który ma przełącznik proxy.",
    },
    {
      type: "note",
      text: `Subdomena jest najprostsza. U większości dostawców domena główna nie może mieć rekordu CNAME, więc używa rekordu A. ALIAS, ANAME albo spłaszczanie CNAME (CNAME flattening) w domenie głównej, wskazujące na ${PROXY_HOST}, też działają. Sklep może działać na Twojej domenie (example.com) albo na jednej jej subdomenie (shop.example.com), nie głębszej, jak a.shop.example.com.`,
    },
    { type: "heading", text: "Ile to trwa" },
    {
      type: "p",
      text: "Większość dostawców publikuje nowe rekordy w kilka minut, niektórzy w kilka godzin, a w rzadkich przypadkach trwa to do 48 godzin. „Sprawdź DNS” za każdym razem sprawdza rekordy od nowa, więc jeśli test jeszcze nie przechodzi, kliknij go później. Zmieniony rekord może zostać w pamięci podręcznej tak długo, jak wynosił jego stary TTL, dlatego na czas konfiguracji pomaga TTL 300 sekund.",
    },
    { type: "heading", text: "Plany i zespół" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Własna domena działa w każdym planie."
        : "Własna domena jest w planach Pro i Network. Jeśli właściciel sklepu wróci na Free, domena przestaje otwierać sklep, ale zostaje zapisana i znowu działa, gdy tylko właściciel ma Pro lub Network.",
    },
    { type: "p", text: "Tylko właściciel sklepu może dodać, podłączyć, sprawdzić lub usunąć domenę. Logowanie, panel i dokumenty prawne zawsze otwierają się na samym quickshop." },
    { type: "heading", text: "Usuwanie domeny" },
    { type: "p", text: "Kliknij „Usuń” w „Ustawienia”. Sklep od razu przestaje działać pod tą domeną; potem usuń rekordy u swojego dostawcy DNS." },
    { type: "heading", text: "Rozwiązywanie problemów" },
    {
      type: "table",
      columns: ["Co widzisz", "Rozwiązanie"],
      rows: [
        ["„Not pointing to quickshop yet: No CNAME record / No A record”", "Rekordu brakuje albo nie jest jeszcze opublikowany. Sprawdź jego nazwę i odczekaj kilka minut."],
        ["„Przez proxy Cloudflare”", "Rekord ma „Proxied” (pomarańczowa chmurka). W Cloudflare edytuj go i ustaw „Proxy status” na „DNS only” (szara chmurka)."],
        ["„Wskazuje gdzie indziej”", "Rekord CNAME lub A ma inną wartość. Zmień ją na wartość z panelu."],
        ["„Przeszkadza inny rekord”", "Dodatkowy rekord A albo rekord AAAA (IPv6) wskazuje gdzie indziej, więc część odwiedzających nie trafi do sklepu. Usuń rekord wskazany w komunikacie."],
        ["„Nie znaleziono jeszcze rekordu TXT własności”", "Utwórz rekord TXT z nazwą i wartością z panelu, potem odczekaj kilka minut."],
        ["„Rekord TXT własności ma inną wartość”", "Skopiuj wartość z panelu jeszcze raz, bez cudzysłowów i spacji."],
        [
          "„Ta domena jest połączona z innym sklepem quickshop”",
          "Ktoś dodał ją wcześniej. Jeśli domena jest twoja, dodaj pokazany rekord TXT, usuń każdy inny rekord TXT quickshop-verify= o tej samej nazwie, odczekaj kilka minut i dodaj domenę ponownie: przejdzie do twojego sklepu.",
        ],
        ["„Domeny główne nie są jeszcze dostępne”", "Użyj subdomeny, na przykład shop.example.com."],
        [
          "Ostrzeżenie o certyfikacie lub prywatności w przeglądarce",
          "Odczekaj minutę i odśwież stronę; certyfikat wystawia się przy pierwszej wizycie. Jeśli ostrzeżenie zostaje, kliknij „Sprawdź DNS”: domena musi mieć status „Live”.",
        ],
        ["Zwykła strona „Nie znaleziono” pod domeną", "Domena nie ma statusu „Live”: nie jest jeszcze zweryfikowana, sklep nie jest jeszcze otwarty albo właściciel nie ma Pro ani Network."],
      ],
    },
  ],
};

export const DOCS_PL = [
  {
    section: "Pierwsze kroki",
    slug: "introduction",
    title: "Wprowadzenie",
    summary: "Czym jest quickshop i jak działa sprzedaż.",
    blocks: [
      {
        type: "p",
        text: "quickshop pozwala sprzedawać przedmioty na twoim serwerze gry - rangi, klucze, kity i wszystko inne - i wydaje je automatycznie w chwili, gdy gracz zapłaci. Dziś obsługiwane są serwery Minecraft Java Edition na Spigot i Paper od 1.8.8, Folia od 1.20.1 oraz sieci BungeeCord, Waterfall i Velocity. Kolejne gry pojawią się później. Szczegóły w artykule [Obsługiwane platformy](#platforms).",
      },
      {
        type: "p",
        text: "Całość ma trzy części. W panelu zakładasz sklepy, produkty i płatności. Na stronie sklepu kupują gracze. Plugin quickshop na twoim serwerze odbiera opłacone zamówienia i wykonuje ich komendy w konsoli.",
      },
      {
        type: "p",
        text: "Pieniądze zostają u ciebie. Płatności powstają na twoim własnym koncie Stripe, quickshop nigdy nie trzyma twojego salda, a Stripe wypłaca środki na twoje konto bankowe według swojego zwykłego harmonogramu. Zacznij za darmo i przejdź na Pro albo Network, gdy przyda ci się niższa prowizja lub więcej sklepów.",
      },
      {
        type: "note",
        text: "Potrzebujesz konta Discord do logowania, konta Stripe, które może przyjmować płatności w twoim kraju, oraz serwera Minecraft, na którym możesz instalować pluginy. Panel jest też po polsku; nazwy przycisków podajemy tu w cudzysłowie.",
      },
      {
        type: "p",
        text: "Dopiero zaczynasz? Przeczytaj po kolei [Załóż sklep](#create-a-shop), [Połącz Stripe](#connect-stripe) i [Lista przed startem](#go-live). [Rozwiązywanie problemów](#troubleshooting) zbiera najczęstsze komunikaty i podpowiada, co z nimi zrobić.",
      },
    ],
  },
  {
    section: "Pierwsze kroki",
    slug: "create-a-shop",
    title: "Załóż sklep",
    summary: "Pierwszy sklep otworzysz w minutę.",
    blocks: [
      { type: "p", text: "Zaloguj się przez Discord, otwórz panel i kliknij „Nowy sklep”. Kreator zapyta o pięć rzeczy, a obok pokaże podgląd sklepu na żywo:" },
      {
        type: "table",
        columns: ["Krok", "Co wybrać"],
        rows: [
          ["„Name”", `Nazwa widoczna w nagłówku sklepu, do ${MAX_SHOP_NAME} znaków.`],
          ["„Gra”", "Minecraft. Kolejne gry pojawią się później."],
          ["„Waluta”", "Waluta, w której płacą gracze. W niej ustalasz ceny produktów i w niej pobiera Stripe. Zobacz [Waluty i języki](#currencies-languages)."],
          [
            "„Język”",
            "Język sklepu, koszyka, komunikatów i płatności Stripe. Na start to język twojej przeglądarki, a wybór waluty takiej jak PLN czy JPY podpowiada pasujący język, dopóki nie wybierzesz go samodzielnie.",
          ],
          ["„Podsumowanie”", "Sprawdź wszystko i kliknij „Utwórz sklep”. „Edytuj” wraca do dowolnego kroku."],
        ],
      },
      { type: "p", text: "Nazwę, walutę i język zmienisz później w „Ustawienia” sklepu." },
      { type: "heading", text: "Po założeniu" },
      {
        type: "p",
        text: "Trafiasz na stronę sklepu. Widać na niej łączny zarobek, wykres sprzedaży, przychód z ostatnich 24 godzin, 7 i 30 dni oraz siatkę „Zarządzaj”: „Produkty”, „Tryby serwera”, „Kody rabatowe”, „Vouchery”, „Zamówienia”, „Zespół”, „MOTD” i „Ustawienia”. „Edytuj” otwiera ustawienia, a „Zobacz” otwiera stronę sklepu w nowej karcie.",
      },
      {
        type: "note",
        text: "Nowy sklep nie jest jeszcze otwarty. Jego strona odpowiada „not found”, a płatność jest odrzucana, dopóki nie zainstalujesz motywu. Prowadzi tam baner „Wybierz motyw”. Zobacz [Lista przed startem](#go-live).",
      },
      { type: "heading", text: "Ile sklepów" },
      {
        type: "p",
        text: `Free obejmuje ${SHOP_LIMIT} twój sklep, Pro do ${PRO_LIMITS.shops} twoich sklepów, a Network nie ma limitu planu, w ramach uczciwego użytkowania. Sklepy, które inni ci udostępnili, się nie liczą. Zwykle zakłada się jeden sklep na serwer lub sieć. Sklepy, które już masz, działają dalej po przejściu na mniejszy plan; nie otworzysz tylko kolejnego.`,
      },
      {
        type: "p",
        text: "Jeśli quickshop poprosi o akceptację aktualnych dokumentów, przeczytaj wymienione dokumenty, zaznacz pole i kontynuuj. Przeglądanie, eksport danych i usunięcie konta nigdy tego nie wymagają.",
      },
    ],
  },
  {
    section: "Pierwsze kroki",
    slug: "connect-stripe",
    title: "Połącz Stripe",
    summary: "Ustaw płatności, zanim zaczniesz sprzedawać.",
    blocks: [
      {
        type: "p",
        text: "Otwórz „Portfel” w menu panelu i kliknij „Połącz Stripe”. Stripe na swoich stronach poprosi o dane firmy i konta bankowego, a potem odeśle cię z powrotem. Bez tego nic nie sprzedasz, bo płatności trafiają prosto na twoje konto.",
      },
      {
        type: "table",
        columns: ["Status", "Co oznacza"],
        rows: [
          ["„Nie połączono”", "Nie masz jeszcze konta Stripe. Kliknij „Połącz Stripe”."],
          ["„Konfiguracja niedokończona”", "Stripe potrzebuje jeszcze danych. Kliknij „Dokończ konfigurację Stripe”; strona pokazuje, na ile pozycji czeka Stripe."],
          [
            "„W weryfikacji”",
            "Dane są wysłane, a Stripe je sprawdza. Zwykle trwa to do jednego dnia i nie musisz nic robić. Konto w trybie testowym może tu zostać, dopóki nie przełączysz go na tryb produkcyjny.",
          ],
          ["„Połączono”", "Możesz sprzedawać. Strona pokazuje twój kraj i walutę wypłat."],
        ],
      },
      {
        type: "p",
        text: "Lista pod statusem śledzi „Dane firmy wysłane”, „Płatności kartą włączone” i „Wypłaty na konto bankowe włączone”. „Panel Stripe” otwiera twoje konto Stripe, gdzie widzisz płatności, zwroty, spory i wypłaty. Po połączeniu przełącznik „FAKTURY DLA KUPUJĄCYCH” poniżej włącza faktury Stripe dla twojej sprzedaży (zobacz [Faktury i potwierdzenia](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop nigdy nie widzi danych kart ani kluczy API Stripe. Jedno konto Stripe obsługuje wszystkie twoje sklepy. Sklepy, które tylko pomagasz prowadzić jako członek zespołu, przyjmują płatności na konto Stripe ich właściciela, nie twoje.",
      },
    ],
  },
  {
    section: "Pierwsze kroki",
    slug: "go-live",
    title: "Lista przed startem",
    summary: "Wszystko, czego sklep potrzebuje, zanim gracze zaczną kupować.",
    blocks: [
      {
        type: "steps",
        items: [
          "Strona „Portfel” pokazuje Stripe jako „Połączono”.",
          "Sklep ma motyw. Otwórz „Motywy”, wybierz motyw i zainstaluj go na sklepie - to właśnie otwiera sklep.",
          "Jest co najmniej jeden produkt z komendami i włączonym „Pokaż w sklepie”.",
          "Plugin jest zainstalowany, ID sklepu i klucz API są w jego konfiguracji, a /quickshop test odpowiada „Connected to the API successfully.”",
          "„Ustawienia” sklepu pokazują „Plugin połączony” w sekcji „PODŁĄCZANIE SERWERA”.",
          "Zrób próbne dostarczenie: wygeneruj jeden voucher, zrealizuj go na stronie sklepu ze swoim nickiem i patrz, jak wykonują się komendy. Nic to nie kosztuje, a w „Zamówienia” pojawi się jako darmowe zamówienie.",
        ],
      },
      {
        type: "p",
        text: "Potem udostępnij link z przycisku „Zobacz” na stronie sklepu: https://quickshop.kotelek.dev/shop/<ID twojego sklepu>. Podglądy linków na Discordzie i w innych miejscach pokazują twoje logo i nazwę sklepu.",
      },
    ],
  },

  {
    section: "Twój sklep",
    slug: "shop-settings",
    title: "Ustawienia sklepu",
    summary: "Każda opcja na stronie „Ustawienia”.",
    blocks: [
      {
        type: "p",
        text: "Otwórz sklep i kliknij „Ustawienia” (albo „Edytuj”). Zmiany zbierają się na pasku na dole ekranu: „Zapisz zmiany” (albo Ctrl+S / Cmd+S) je zapisuje, „Odrzuć” je odrzuca, a przy wychodzeniu ze strony z niezapisanymi zmianami pojawi się pytanie.",
      },
      {
        type: "table",
        columns: ["Opcja", "Co robi", "Limity"],
        rows: [
          ["„Nazwa sklepu”", "Widoczna w nagłówku sklepu i w podglądach linków.", `Do ${MAX_SHOP_NAME} znaków.`],
          ["„Logo”", "Widoczne w nagłówku sklepu i w podglądach linków.", "PNG, JPG, WEBP lub GIF, do 2 MB."],
          ["„Waluta”", "Waluta, w której płacą gracze. Zapisanie nowej przelicza ceny wszystkich produktów, szczegóły niżej.", `Jedna z ${CURRENCIES.length} obsługiwanych walut.`],
          [
            "„Język sklepu”",
            "W tym języku gracze widzą sklep, koszyk i płatność Stripe. Nazwy i opisy produktów zostają takie, jak je napiszesz.",
            `Jeden z ${LOCALES.length} obsługiwanych języków.`,
          ],
          [
            "„Adres sieci”",
            "Publiczny adres, na który wchodzą gracze, na przykład play.example.net. Sklep pokazuje wtedy liczbę graczy na żywo i przycisk „Kopiuj IP”. Zostaw puste, żeby ukryć jedno i drugie.",
            `Do ${MAX_NETWORK_ADDRESS} znaków.`,
          ],
        ],
      },
      { type: "heading", text: "Zmiana waluty" },
      {
        type: "p",
        text: "Zapisanie nowej waluty wymaga potwierdzenia, a potem przelicza ceny wszystkich produktów i ceny pierwotne (przekreślone) po dzisiejszym kursie, z zaokrągleniem do groszy (do pełnych jenów dla JPY). Gracze od razu widzą nowe ceny. Dawne zamówienia zachowują swoją walutę. Procentowe kody rabatowe nie wymagają zmian. Przeliczone zostaną też ceny opcji, stałe ceny promocyjne, kody na stałą kwotę, minimalne wartości koszyka i cel miesięczny.",
      },
      {
        type: "note",
        text: "Jeśli nie da się pobrać dzisiejszego kursu, nic nie zostanie zapisane, a panel pokaże „Today's exchange rate could not be loaded, so nothing was changed.” Spróbuj ponownie za kilka minut.",
      },
      { type: "heading", text: "Motyw" },
      {
        type: "p",
        text: "Panel „MOTYW” pokazuje zainstalowany motyw. Jeśli motyw ma więcej niż jedną paletę kolorów, właściciel może tu przełączać palety, a sklep od razu używa nowych kolorów. „Zmień motyw” otwiera sklep z motywami, a „Dostosuj wygląd” otwiera stronę Look sklepu. Zobacz [Motywy](#themes) i [Look](#look).",
      },
      { type: "heading", text: "Podłączanie serwera" },
      {
        type: "p",
        text: "Ta sekcja prowadzi przez konfigurację pluginu: „Utwórz klucz dla tego sklepu”, „Kopiuj ID”, wklejenie obu wartości do konfiguracji pluginu i komenda /quickshop test. Status pod spodem zmienia się, gdy plugin połączy się z quickshop. Zobacz [Instalacja pluginu](#install-plugin).",
      },
      { type: "heading", text: "Usuwanie sklepu" },
      {
        type: "p",
        text: "Tylko właściciel widzi „STREFA ZAGROŻENIA”. „Usuń sklep” trwale usuwa sklep razem z produktami, trybami serwerów, kodami rabatowymi, voucherami, zamówieniami i wgranymi obrazami. Jeśli chcesz zachować historię zamówień, najpierw użyj „Pobierz swoje dane” na stronie „Konto”. Usunięcie jest odrzucane, gdy:",
      },
      {
        type: "list",
        items: [
          "zamówienie ma otwarty spór w Stripe - poczekaj, aż Stripe go zamknie;",
          "zamówienie z ostatnich 120 dni, płatne lub darmowe, nie jest ani dostarczone, ani zwrócone - najpierw je dostarcz, oznacz jako dostarczone albo zwróć pieniądze;",
          "płatność Stripe w tym sklepie jest jeszcze otwarta albo czeka na płatność odroczoną, na przykład przelew bankowy - poczekaj, aż zostanie opłacona lub wygaśnie (płatności wygasają po około 30 minutach).",
        ],
      },
    ],
  },
  {
    section: "Twój sklep",
    slug: "currencies-languages",
    title: "Waluty i języki",
    summary: "W czym płacą gracze i w jakim języku czytają.",
    blocks: [
      { type: "heading", text: "Waluty" },
      {
        type: "p",
        text: `Sklep ma jedną walutę: ${CURRENCY_LIST}. Gracze zawsze płacą w niej - w sklepie nie ma przełącznika walut. Jeśli różni się od waluty twoich wypłat, Stripe ją przewalutuje.`,
      },
      {
        type: "p",
        text: "Każde płatne zamówienie po kodach rabatowych musi wynosić co najmniej minimum Stripe dla danej waluty. Koszyk pokazuje minimum, dopóki suma jest niższa, a płatność odpowiada „Minimalna wartość zamówienia to ...” z kwotą. Darmowe zamówienie (kod 100% albo voucher) nie ma minimum. Cena jednego produktu mieści się w zakresach z tabeli.",
      },
      {
        type: "table",
        columns: ["Waluta", "Najmniejsze płatne zamówienie", "Cena jednego produktu"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY nie ma części ułamkowych: ceny są w pełnych jenach.",
          "Jeśli wypłaty Stripe dostajesz w innej walucie, Stripe przelicza sumę i musi ona też spełniać minimum tej waluty (na przykład 2.00 PLN albo 15.00 CZK). Za mała suma dostaje komunikat „To zamówienie jest mniejsze niż najmniejsza płatność, jaką ten sklep może przyjąć. Dodaj więcej przedmiotów.” Ceny w walucie wypłat pozwalają tego uniknąć.",
        ],
      },
      { type: "heading", text: "Języki" },
      { type: "p", text: `Sklep mówi w języku ustawionym w „Ustawienia”: ${LANGUAGE_LIST}. Gracze nie mogą go zmienić.` },
      {
        type: "p",
        text: "Tłumaczone są: przyciski, koszyk, komunikaty i błędy oraz strona płatności Stripe (dla ukraińskiego Stripe sam dobiera język). Nie są tłumaczone: wszystko, co wpisujesz samodzielnie (nazwa sklepu, produkty, tryby serwerów, MOTD), e-maile z potwierdzeniem i podglądy linków. Dokumenty prawne istnieją po angielsku i po polsku; pozostałe języki linkują do wersji angielskiej.",
      },
    ],
  },
  {
    section: "Twój sklep",
    slug: "team",
    title: "Zaproś ludzi do sklepu",
    summary: "Pozwól ekipie zarządzać sklepem bez dzielenia się logowaniem.",
    blocks: [
      {
        type: "p",
        text: `Otwórz sklep i kliknij „Zespół” (w menu sklepu lub w siatce „Zarządzaj”), żeby zaprosić kogoś do pomocy. Zapraszasz po adresie e-mail albo po nazwie użytkownika Discord - tej z @, którą się loguje, a nie wyświetlanej nazwie. Miejsca w zespole zależą od planu właściciela sklepu: brak w Free, do ${PRO_LIMITS.teamMembers} osób na sklep w Pro i ${NETWORK_LIMITS.teamMembers} w Network, łącznie z oczekującymi zaproszeniami. Osoby, które już są w zespole, zostają po przejściu na mniejszy plan.`,
      },
      {
        type: "steps",
        items: [
          "Otwórz sklep, potem „Zespół”.",
          "Wpisz adres e-mail lub nazwę użytkownika Discord i kliknij „Zaproś”.",
          "Zaproszona osoba dostaje e-mail z linkiem. Jeśli nie ma adresu, na który można wysłać e-mail, link trafia do twojego schowka i wysyłasz go samodzielnie. „Oczekujące zaproszenia” pokazuje każdy link z przyciskiem kopiowania.",
          "Osoba loguje się przez Discord i akceptuje zaproszenie. Sklep pojawia się wtedy w jej panelu z oznaczeniem „Udostępniony tobie”.",
        ],
      },
      {
        type: "p",
        text: "Zaproszenie działa tylko dla osoby, którą wskazuje: zaproszenie e-mailowe dla konta Discord z tym adresem e-mail, zaproszenie po nazwie dla konta z tą nazwą użytkownika Discord. Jest ważne 7 dni, do użycia albo do wycofania. Możesz wysłać do 20 zaproszeń na godzinę.",
      },
      {
        type: "p",
        text: "W Pro każdy w zespole zarządza całym sklepem: produktami, trybami serwerów, kodami rabatowymi, voucherami, MOTD, zamówieniami i zwrotami. W Network każdej osobie nadajesz rolę, która decyduje, co może robić, na przykład obsługa, która zajmuje się zamówieniami i wydawaniem, ale nie produktami. Klucz API utworzony przez członka zespołu też działa dla tego sklepu, więc może on uruchomić plugin na własnym serwerze.",
      },
      {
        type: "note",
        text: "Tylko ty, właściciel, możesz usunąć sklep, zmienić jego motyw, paletę lub Look, ręcznie oznaczać zamówienia jako dostarczone oraz zapraszać i usuwać ludzi - twój plan, twoje pozostałe sklepy i twoje wypłaty Stripe zostają twoje. Gdy usuniesz kogoś na stronie „Zespół”, jego dostęp, łącznie z jego kluczami API do tego sklepu, kończy się od razu. Członek zespołu może też sam opuścić sklep.",
      },
      { type: "heading", text: "Gdy zaproszenie zostanie odrzucone" },
      {
        type: "table",
        columns: ["Komunikat", "Co zrobić"],
        rows: [
          ["„This invitation was sent to ...”", "Osoba jest zalogowana na inne konto Discord. Niech zaloguje się na zaproszone."],
          ["„Sign out and sign in with Discord again ...”", "quickshop nie mógł odczytać jej aktualnej nazwy użytkownika Discord. Ponowne logowanie ją odświeża."],
          ["„Do tej nazwy użytkownika Discord pasuje więcej niż jedno konto”", "Zaproś tę osobę po adresie e-mail."],
          ["„To zaproszenie jest już nieważne”", "Zaproszenie wygasło, zostało użyte albo wycofane. Wyślij nowe."],
        ],
      },
    ],
  },
  {
    section: "Twój sklep",
    slug: "motd",
    title: "Wiadomość dnia (MOTD)",
    summary: "Nowości i linki na górze sklepu.",
    blocks: [
      {
        type: "p",
        text: "Otwórz sklep i kliknij „MOTD”. Włącz „Pokaż w moim sklepie”, wypełnij potrzebne pola i zapisz (Ctrl+S / Cmd+S). Podgląd pokazuje wiadomość na komputerze i telefonie. Nic się nie wyświetla, gdy przełącznik jest wyłączony albo wszystkie pola są puste.",
      },
      {
        type: "table",
        columns: ["Pole", "Co to jest", "Limit"],
        rows: [
          ["„Wyróżnienie”", "Krótka linia na banerze z tonem: „Info”, „Sukces”, „Ostrzeżenie” albo „Zagrożenie”.", `${MOTD_LIMITS.highlight} znaków`],
          ["„Tytuł”", "Nagłówek w jednej linii.", `${MOTD_LIMITS.title} znaków`],
          [
            "„WIADOMOŚĆ”",
            "Główny tekst. Obsługuje **pogrubienie**, *kursywę*, [etykieta](https://example.com) i podziały linii; cała reszta wyświetla się jako zwykły tekst.",
            `${MOTD_LIMITS.body} znaków`,
          ],
          ["„NOTKA”", "Mniejsza notka, na przykład godziny przerwy technicznej. Obsługuje pogrubienie, kursywę i linki.", `${MOTD_LIMITS.notice} znaków`],
          ["„Linki”", "Przyciski, na przykład Discord albo Regulamin.", `Do ${MOTD_LIMITS.links}, etykiety do ${MOTD_LIMITS.linkLabel} znaków`],
        ],
      },
      { type: "note", text: "Akceptowane są tylko linki https://, bez nazwy użytkownika i hasła w adresie. To, gdzie MOTD pojawi się na stronie, zależy od motywu." },
    ],
  },

  {
    section: "Sprzedaż",
    slug: "add-products",
    title: "Dodaj produkty",
    summary: "Utwórz przedmioty, które gracze mogą kupić.",
    blocks: [
      { type: "p", text: `W sklepie otwórz „Produkty” i kliknij „Dodaj produkt”. Produkt potrzebuje nazwy, ceny i zwykle komend, które go wydają. Free pokazuje w sklepie do ${FREE_LIMITS.activeProductsPerShop} produktów, a Pro do ${PRO_LIMITS.activeProductsPerShop}; Network nie ma limitu planu. Ukryte produkty się nie liczą.` },
      {
        type: "table",
        columns: ["Pole", "Co robi", "Limity"],
        rows: [
          ["„Name”", "To widzi gracz, np. „Ranga VIP”.", `Wymagane, do ${PRODUCT_LIMITS.name} znaków.`],
          ["„Opis”", "Widoczny pod nazwą w sklepie. Podziały linii zostają.", `Opcjonalny, do ${PRODUCT_LIMITS.description} znaków.`],
          ["„Obraz produktu”", "Widoczny obok produktu na stronie sklepu.", "Opcjonalny. PNG, JPG, WEBP lub GIF, do 2 MB."],
          [
            "„Tryb serwera”",
            "Pojawia się, gdy sklep ma tryby serwerów. Zamówienia trafiają na serwer tego trybu. Domyślnie „Bez trybu, widoczny we „Wszystkich””.",
            "Zobacz [Tryby serwerów i sieci](#server-modes).",
          ],
          ["„Komendy”", "Komendy konsoli, które wydają zakup. Zobacz [Komendy i zmienne](#commands).", `Do ${PRODUCT_LIMITS.commands} komend, łącznie ${PRODUCT_LIMITS.action} znaków.`],
          [
            "„Cena”",
            "Cena jednej sztuki w walucie sklepu. Grosze oddzielaj kropką, np. 9.99; JPY przyjmuje pełne jeny. Formularz ostrzega, gdy jedna sztuka kosztuje mniej niż najmniejsze płatne zamówienie.",
            "Od najmniejszej jednostki do około 100 000 dolarów amerykańskich w twojej walucie, zobacz [Waluty i języki](#currencies-languages).",
          ],
          ["„Cena pierwotna”", "Widoczna obok ceny jako przekreślona, przy promocji.", "Opcjonalna, musi być wyższa od ceny."],
          [
            "„Limit na zamówienie”",
            "Najwięcej sztuk tego produktu w jednym zamówieniu. Wpisz 1 dla rang, których gracz potrzebuje tylko raz.",
            `Opcjonalny, od 1 do ${PRODUCT_LIMITS.maxPerOrder}. Puste pole pozwala na 64.`,
          ],
          ["„Pokaż w sklepie”", "Wyłączone ukrywa produkt: gracze nie mogą go zobaczyć ani kupić, ale jego vouchery dalej działają.", "Domyślnie włączone."],
        ],
      },
      { type: "p", text: "Produkt bez komend można sprzedać, ale jego dostarczenie nic nie zrobi na serwerze - używaj tego tylko dla rzeczy, które wydajesz samodzielnie." },
      { type: "heading", text: "Zarządzanie produktami" },
      {
        type: "list",
        items: [
          "Strona „Produkty” pokazuje każdy produkt z ceną, ceną promocyjną, pierwszą komendą i oznaczeniami „Ukryty” i „Max” (limit na zamówienie). Wyszukiwarka znajduje produkty po nazwie lub komendzie.",
          "„Edytuj” otwiera formularz. „Duplikuj” na górze formularza otwiera kopię z wypełnionymi polami i dopiskiem „ (kopia)” w nazwie; kopia powstaje dopiero po zapisaniu.",
          "Zmiana ceny od razu trafia do sklepu. Gracz, który ma już przedmiot w koszyku, zapłaci nową cenę na stronie Stripe.",
          "Ukrycie lub usunięcie produktu od razu wycofuje go ze sprzedaży. Gracz, który ma go w koszyku, zobaczy „Już niedostępne, usunięto z koszyka” i może opłacić resztę.",
          "Usunięcie produktu usuwa też jego vouchery. Złożone zamówienia zostają, a niedostarczone nadal zostaną dostarczone z komendami, z którymi je kupiono.",
        ],
      },
    ],
  },
  {
    section: "Sprzedaż",
    slug: "import",
    title: "Import z Tebex lub CraftingStore",
    summary: "Przenieś kategorie i pakiety w kilka minut.",
    blocks: [
      {
        type: "p",
        text: "Przenosisz się z Tebex albo CraftingStore? Otwórz „Produkty” w sklepie i kliknij „Importuj”. quickshop odczyta twój katalog za pomocą twojego klucza, pokaże, co znalazł, i skopiuje wybrane pakiety do sklepu jako ukryte produkty.",
      },
      {
        type: "steps",
        items: [
          "Wybierz Tebex albo CraftingStore i wklej klucz. W Tebex to „Public token” w panelu twórcy, w „Developers”, „API keys”. W CraftingStore to token jednego z twoich serwerów, w „Servers” w jego panelu.",
          "Kliknij „Wczytaj pakiety”. Lista pokazuje nazwę, cenę, opis i obraz każdego pakietu, pogrupowane według kategorii, razem z tym, czego quickshop nie może skopiować.",
          "Zaznacz pakiety, które chcesz, i kliknij „Importuj”. Pakiety o tej samej nazwie co produkt, który już jest w sklepie, są na start odznaczone.",
          "Następna strona pokazuje, czego każdy produkt jeszcze potrzebuje. Otwórz każdy z nich, dodaj komendy, sprawdź cenę i włącz „Pokaż w sklepie”.",
        ],
      },
      { type: "heading", text: "Co jest kopiowane" },
      {
        type: "table",
        columns: ["W starym sklepie", "W quickshop"],
        rows: [
          ["Nazwa pakietu", `Nazwa produktu, do ${PRODUCT_LIMITS.name} znaków.`],
          ["Cena", "Ta sama liczba. Nie jest przeliczana, gdy stary sklep używał innej waluty, więc ją sprawdź."],
          ["Opis", `Zwykły tekst bez formatowania (podziały linii i wypunktowania zostają), do ${PRODUCT_LIMITS.description} znaków.`],
          ["Obraz", "Kopiowany do quickshop, gdy Tebex lub CraftingStore hostują go u siebie i jest to PNG, JPG, WEBP lub GIF do 2 MB."],
          [
            "Kategoria",
            "Tryb serwera o tej samej nazwie (do 40 znaków) i bez adresu wewnętrznego, więc dostarczyć go może każdy serwer. Podkategoria staje się trybem „Kategoria / Podkategoria”, a istniejący tryb o tej samej nazwie jest używany ponownie. Sklep może mieć do 30 trybów; produkty ponad ten limit trafiają bez trybu. Wyłącz tę opcję, żeby importować bez trybów.",
          ],
          ["Wyłączona ilość (Tebex)", "Limit na zamówienie równy 1."],
        ],
      },
      { type: "heading", text: "Co uzupełniasz ręcznie" },
      {
        type: "list",
        items: [
          "Komendy. Ani Tebex, ani CraftingStore nie udostępniają komend pakietów innym aplikacjom, więc każdy produkt przychodzi bez nich. Zobacz [Komendy i zmienne](#commands); nick kupującego to {player}.",
          "Subskrypcje. quickshop sprzedaje jednorazowe zakupy, więc pakiety Tebex dostępne tylko w subskrypcji nie są importowane; pakiety sprzedawane na oba sposoby przychodzą jako zakupy jednorazowe.",
          "Darmowe pakiety, pakiety bez ceny i ceny spoza zakresu twojego sklepu nie są importowane. Darmowe przedmioty rozdawaj voucherem albo kodem rabatowym 100%.",
          "Opcje, zmienne, limity na gracza, promocje i rabaty nie są kopiowane.",
          "Obrazy hostowane gdzie indziej nie są kopiowane. Wgraj je w formularzu produktu.",
          "Pakiety z dynamicznych kategorii Tebex, których Tebex nie pokazuje innym aplikacjom.",
        ],
      },
      {
        type: "note",
        text: `Klucz służy tylko do tego importu. quickshop go nie zapisuje ani nie loguje i niczego nie zmienia w twoim starym sklepie. Zaimportowane produkty są ukryte, dopóki nie włączysz „Pokaż w sklepie”, więc gracze nigdy nie zobaczą produktu bez komend. Do ${MAX_IMPORT_PACKAGES} pakietów na jeden import.`,
      },
    ],
  },
  {
    section: "Sprzedaż",
    slug: "commands",
    title: "Komendy i zmienne",
    summary: "Co wykonuje się na serwerze, gdy zamówienie jest dostarczane.",
    blocks: [
      {
        type: "p",
        text: `Produkt ma do ${PRODUCT_LIMITS.commands} komend konsoli. Wykonują się od góry do dołu w konsoli serwera, raz na każdą kupioną sztukę: koszyk z 3 kluczami do skrzynek wykona komendę klucza 3 razy. Pomiń ukośnik na początku - edytor go oznaczy i zaproponuje usunięcie.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Zmienne" },
      { type: "p", text: "Wpisz { w komendzie albo otwórz „Zmienne”, żeby wstawić zmienną. Pod każdą komendą edytor pokazuje, jak wykona się z przykładowymi wartościami." },
      {
        type: "table",
        columns: ["Zmienna", "Zamienia się na", "Przykład"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_PL[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} uzupełnia plugin na twoim serwerze; działają też {{player}} i %player%. Pozostałe uzupełnia quickshop przy składaniu zamówienia, więc działają z każdą wersją pluginu. {price} ma dwa miejsca po przecinku (dla JPY żadnego). Wszystko inne w nawiasach klamrowych jest wysyłane dokładnie tak, jak je wpiszesz, a edytor o tym ostrzega.",
      },
      { type: "heading", text: "Szablony" },
      {
        type: "p",
        text: "Szablony („Gotowe komendy”) wstawiają gotową komendę z zaznaczoną częścią, którą zwykle zmieniasz, więc wystarczy zacząć pisać. Wymagają pluginu podanego obok nich na twoim serwerze. Nazwy są takie jak w panelu.",
      },
      {
        type: "table",
        columns: ["Szablon", "Plugin", "Komenda"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Skróty w edytorze" },
      {
        type: "list",
        items: [
          "Enter dodaje nową komendę poniżej i dzieli linię w miejscu kursora. Backspace w pustej komendzie ją usuwa.",
          "Alt+strzałka w górę i Alt+strzałka w dół przesuwają komendę; przyciski ze strzałkami robią to samo.",
          "Wklejenie kilku linii tworzy jedną komendę na linię.",
          "Ctrl+Enter albo Cmd+Enter zapisuje produkt.",
          "Tabulatory i inne znaki sterujące są odrzucane.",
        ],
      },
      { type: "note", text: "Komendy są kopiowane do każdego zamówienia w chwili jego złożenia. Późniejsza edycja produktu nie zmienia zamówień, które już czekają na dostarczenie." },
    ],
  },
  {
    section: "Sprzedaż",
    slug: "promo-codes",
    title: "Kody rabatowe",
    summary: "Dawaj zniżki za pomocą kodów.",
    blocks: [
      { type: "p", text: "Otwórz „Kody rabatowe” w sklepie. Wypełnij „Kod”, „Rabat %” i, jeśli chcesz, „Maks. użyć”, a potem utwórz kod. Od razu działa w sklepie." },
      {
        type: "table",
        columns: ["Pole", "Zasady"],
        rows: [
          ["„Kod”", `Do ${MAX_CODE_LENGTH} znaków, bez spacji, unikalny w sklepie. Zapisywany wielkimi literami; gracze mogą go wpisać dowolną wielkością liter.`],
          ["„Rabat %”", "Liczba całkowita od 1 do 100."],
          ["„Maks. użyć”", `Puste oznacza bez limitu, w przeciwnym razie od 1 do ${MAX_USES}. Użycie liczy się, gdy rusza płatność z kodem, i wraca, jeśli ta płatność wygaśnie nieopłacona.`],
        ],
      },
      {
        type: "p",
        text: "Każdy kod ma status „Aktywny” albo „Wykorzystany” i pasek wykorzystania. „Edytuj” zmienia zniżkę i limit użyć; usunięcie od razu wyłącza kod. Kod może mieć datę końca; jeśli jej nie ma, usuń go, gdy promocja się skończy.",
      },
      { type: "heading", text: "Przy płatności" },
      {
        type: "list",
        items: [
          "Gracze wpisują kod w polu „Kod rabatowy (opcjonalnie)” w koszyku. Zniżka pojawia się na stronie płatności Stripe.",
          "Procent schodzi z każdego produktu w koszyku, zaokrąglony na sztukę. W Pro i Network kod może też odejmować stałą kwotę albo obejmować tylko wybrane produkty lub kategorie.",
          "Kod 100% sprawia, że zamówienie jest darmowe: pomija Stripe, nie ma minimum i od razu trafia do dostarczenia.",
          "W pozostałych przypadkach suma po zniżce nadal musi osiągnąć najmniejsze płatne zamówienie dla twojej waluty.",
        ],
      },
      { type: "heading", text: "Kody z limitem użyć" },
      {
        type: "p",
        text: "Gdy gracz rozpoczyna płatność z kodem, jedno użycie jest dla niego trzymane przez około 30 minut, więc kod nigdy nie zostanie użyty częściej, niż pozwala limit. Porzucona płatność oddaje użycie, gdy Stripe ją wygasi. Przy kodzie z limitem jeden kupujący, rozpoznawany po adresie sieciowym, może rozpocząć jedną płatność z tym kodem na pół godziny (dwie przy kodach z co najmniej 20 użyciami), opłaconą lub nie; kolejna próba zobaczy „Masz już otwartą płatność z tym kodem. Dokończ ją albo spróbuj później.” Płatności z kodem z limitem oferują tylko metody potwierdzane od razu, bez przelewów czy bonów, które rozliczają się kilka dni.",
      },
      { type: "note", text: "Dlatego kod na 1 użycie może przez maksymalnie pół godziny wyglądać na wykorzystany, gdy ktoś siedzi na stronie Stripe i nie płaci." },
    ],
  },
  {
    section: "Sprzedaż",
    slug: "vouchers",
    title: "Vouchery",
    summary: "Jednorazowe kody, które dają produkt za darmo.",
    blocks: [
      { type: "p", text: "Voucher to kod jednorazowy, który daje jedną sztukę produktu za darmo. Przydaje się w konkursach, na eventach i przy pomocy graczom." },
      {
        type: "steps",
        items: [
          "Otwórz „Vouchery” w sklepie. Sklep musi mieć co najmniej jeden produkt.",
          "Wybierz „Produkt” i „Ile”, do 50 naraz, i kliknij „Generuj”.",
          "Skopiuj kod albo wszystkie nowe kody naraz i rozdaj je. Kody wyglądają tak: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Gracze realizują je na stronie twojego sklepu: „Zrealizuj voucher”, potem kod i nick z gry. Płatność nie jest potrzebna. quickshop zapisuje darmowe zamówienie, a plugin dostarcza je jak każde inne, wykonując komendy produktu raz.",
      },
      {
        type: "list",
        items: [
          "Każdy kod działa raz. Lista pokazuje „Gotowy” albo „Zrealizowane” i przez kogo; filtruj według „Wszystkie”, „Niezrealizowane” lub „Zrealizowane”.",
          "Vouchery działają też dla ukrytych produktów, więc nagrody mogą zostać poza sklepem.",
          "Usunięcie vouchera od razu go wyłącza. Usunięcie produktu usuwa jego vouchery.",
          "Sklep musi być otwarty (potrzebuje motywu), żeby dało się realizować vouchery.",
        ],
      },
    ],
  },
  {
    section: "Sprzedaż",
    slug: "storefront",
    title: "Strona twojego sklepu",
    summary: "Co gracze widzą i robią w sklepie.",
    blocks: [
      {
        type: "p",
        text: `Twój sklep działa pod adresem /shop/<ID twojego sklepu>${DOMAINS ? " i może też działać pod twoją własną domeną (zobacz [Własna domena](#custom-domain))" : ""}. Układ zależy od motywu. Sekcje to hasło, adres serwera z liczbą graczy, MOTD, produkty (z nawigacją po trybach serwerów, jeśli ich używasz) i najlepsi kupujący.`,
      },
      { type: "heading", text: "Kupowanie" },
      {
        type: "steps",
        items: [
          "Gracz dodaje produkty do koszyka. Przycisk + zatrzymuje się na limicie na zamówienie danego produktu.",
          "W koszyku wpisuje nick z gry i, jeśli ma, kod rabatowy, a potem klika „Do kasy”.",
          "Płaci na stronie płatności Stripe, w języku i walucie twojego sklepu, [metodami płatności](#payment-methods), które Stripe mu zaproponuje.",
          "Po powrocie do sklepu widzi „Zamówienie złożone. Przedmioty trafią do gry po potwierdzeniu płatności.” Zamówienie zapisuje się, gdy Stripe potwierdzi płatność, nawet jeśli gracz zamknie kartę, a quickshop wysyła kupującemu e-mail z potwierdzeniem i linkiem do potwierdzenia Stripe (oraz do faktury, gdy włączone jest „FAKTURY DLA KUPUJĄCYCH”).",
          "Plugin dostarcza zakup na twoim serwerze, zwykle w kilka sekund. Zobacz [Jak działa dostarczanie](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Nick musi mieć od 3 do 16 liter, cyfr lub podkreśleń - tak jak nazwy Java Edition. Sklep sprawdza to przed płatnością lub realizacją vouchera, w języku sklepu; nazwy Bedrock ze spacjami lub kropką na początku są odrzucane.",
          "Dopóki suma koszyka jest niższa niż najmniejsze płatne zamówienie dla twojej waluty, okno płatności o tym informuje.",
          "Jedno zamówienie może zawierać do 20 różnych produktów i do 64 sztuk każdego.",
          "Koszyk zapisuje się w przeglądarce gracza, więc odświeżenie strony go nie opróżnia.",
          "Gdy używasz trybów serwerów, jeden koszyk może zawierać produkty z trybów o różnych adresach serwerów. Zamówienie dzieli się wtedy na części, po jednej na serwer, a plugin każdego serwera wydaje tylko swoją część, więc ustaw serverInternalIp na każdym backendzie.",
          "Płatności, które potwierdzają się kilka dni, na przykład polecenia zapłaty, są dostarczane, gdy Stripe je potwierdzi.",
        ],
      },
      { type: "heading", text: "Najlepsi kupujący" },
      {
        type: "p",
        text: "Sekcja „Najlepsi kupujący” pokazuje pięciu graczy, którzy wydali w sklepie najwięcej, z ich skinami i sumami w walucie sklepu. Zwrócone zamówienia i zamówienia opłacone w walucie, której sklep już nie używa, się nie liczą. To, czy sekcja jest widoczna, zależy od motywu.",
      },
      { type: "heading", text: "Drobny druk" },
      {
        type: "p",
        text: "Stopka każdego sklepu zawiera zdanie „quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” (po angielsku, w brzmieniu wymaganym przez Mojang) i linki do regulaminu, polityki prywatności i polityki cookies. Obok przycisku płatności gracz dowiaduje się, że kupuje od ciebie, właściciela sklepu, a quickshop obsługuje płatność.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Sprzedaż",
    slug: "themes",
    title: "Motywy",
    summary: "Zmień wygląd swojego sklepu.",
    blocks: [
      {
        type: "p",
        text: "Otwórz „Motywy” w menu panelu, żeby przeglądać sklep z motywami. Szukaj po nazwie, autorze, opisie lub tagu, filtruj według „Wszystkie”, „Darmowe”, „Premium”, „W użyciu” lub tagu i sortuj według „Polecane”, „Nazwa od A do Z” lub „Najnowsza wersja”.",
      },
      {
        type: "p",
        text: "Otwórz motyw, żeby zobaczyć zrzuty ekranu, podgląd na żywo i porównanie obok siebie („Porównaj obok siebie”). W „ZAINSTALUJ W SKLEPIE” wybierz sklep i, jeśli motyw je ma, paletę kolorów, a potem potwierdź. Sklep zmienia się od razu; produkty, zamówienia i ustawienia zostają bez zmian.",
      },
      {
        type: "list",
        items: [
          "Instalacja pierwszego motywu otwiera nowy sklep dla graczy.",
          "Tylko właściciel sklepu może zainstalować motyw lub zmienić paletę. Członkowie zespołu mogą oglądać podgląd, ale nie instalować.",
          `Paleta to inny zestaw kolorów dla tego samego układu. Motyw ma paletę domyślną i do ${MAX_PALETTES} dodatkowych. Palety przełączasz w dowolnej chwili w „Ustawienia” sklepu.`,
          "Motyw oznaczony „Wycofany” dalej działa tam, gdzie jest zainstalowany, ale po zmianie na inny nie da się do niego wrócić.",
        ],
      },
      { type: "heading", text: "Motywy premium" },
      {
        type: "p",
        text: "Motywy oznaczone w sklepie z motywami jako „Premium”, dziś Forge, Nebula, Obsidian, Prism i Realm, są w planach Pro i Network na koncie właściciela sklepu, opłaconych lub przyznanych.",
      },
      {
        type: "list",
        items: [
          "Konta Free mogą je otworzyć, obejrzeć podgląd na żywo i porównać, ale nie mogą ich zainstalować.",
          "Żaden plan nie pozwala użyć motywu premium jako punktu wyjścia w „Zaprojektuj własny”, a szkicu zaczętego od takiego motywu nie da się zgłosić.",
          "Look działa na motywach premium tak samo jak na każdym innym.",
          "Gdy opłacony plan właściciela się kończy, jego sklepy zachowują motyw premium, ale pokazują domyślny wygląd, dopóki właściciel znowu nie ma Pro lub Network.",
          "Tak samo jest, gdy kończy się przyznany Pro lub Network.",
        ],
      },
      { type: "note", text: "Sklep, którego motyw autor usunął, też działa dalej z domyślnym wyglądem. Inny motyw zainstalujesz w dowolnej chwili." },
    ],
  },
  {
    section: "Sprzedaż",
    slug: "look",
    title: "Wygląd (Look)",
    summary: "Dopasuj sklep do siebie na dowolnym motywie.",
    blocks: [
      {
        type: "p",
        text: "Otwórz „Wygląd” w menu sklepu albo „Dostosuj wygląd” w „Ustawienia” sklepu. Look zmienia ten jeden sklep na wierzchu motywu, bez budowania własnego motywu, i działa z każdym motywem, także premium, w każdym planie. Zmieniać go może tylko właściciel sklepu; członkowie zespołu widzą go tylko do odczytu.",
      },
      {
        type: "list",
        items: [
          "„Kolory”: palety motywu oraz twoje własne kolory akcentu i wyróżnienia. Przy akcencie widać, jak czytelny jest na tle strony.",
          "„Typografia”: czcionki tekstu i nagłówków.",
          "„Nagłówek”: styl nagłówka, przyklejony nagłówek i styl sekcji powitalnej.",
          "„Produkty”: układ, liczba kolumn, styl kart, karta produktu i plakietka z ceną.",
          "„Nawigacja i przyciski”: nawigacja po kategoriach, styl i kształt przycisków.",
          "„Sekcje”: kolejność sekcji sklepu.",
          "„Stopka i animacje”: styl stopki i animacje wejścia.",
        ],
      },
      {
        type: "p",
        text: "Podgląd obok ustawień to twój prawdziwy sklep z twoimi produktami, na komputerze albo telefonie. Zmiany widać tam od razu, a gracze zobaczą je dopiero po kliknięciu „Zapisz” (Ctrl+S). „Domyślne motywu” przy ustawieniu przywraca wartość z motywu; „Przywróć wszystko” czyści wszystkie zmiany. Przy wychodzeniu z niezapisanymi zmianami pojawi się pytanie.",
      },
      { type: "note", text: "Twój Look zostaje po zmianie palety i po aktualizacji motywu. Dotyczy motywu, którego akurat używa sklep, więc po zmianie motywu zajrzyj do Look jeszcze raz." },
    ],
  },
  {
    section: "Sprzedaż",
    slug: "theme-editor",
    title: "Zaprojektuj własny motyw",
    summary: "Zbuduj motyw i zgłoś go do sklepu z motywami.",
    blocks: [
      {
        type: "p",
        text: "Kliknij „Zaprojektuj własny” w sklepie z motywami. Szkice widzisz tylko ty i nigdy nie zmieniają działającego sklepu; możesz mieć ich do 20. Zacznij od „Pusty” albo od darmowego motywu. Motywy premium nie mogą być punktem wyjścia w żadnym planie, a szkicu zaczętego od takiego motywu nie da się zgłosić.",
      },
      {
        type: "p",
        text: "Edytor grupuje wszystkie opcje: „Szczegóły” (nazwa, slug, opis, wersja, tagi), „Kolory”, „Palety”, „Typografia”, „Układ” (nagłówek, sekcja powitalna, układ i kolumny produktów, kolejność sekcji), „Komponenty” (przyciski, pola, karty, zaokrąglenia, ruch), „Responsywność” i „Własny CSS”. Podgląd obok używa przykładowych produktów w szerokościach komputera, tabletu i telefonu. Zmiany zapisują się same, Ctrl+S / Cmd+S zapisuje od razu, a „Przywróć bazę” wraca do motywu, od którego zaczął się szkic.",
      },
      { type: "heading", text: "Zasady własnego CSS" },
      {
        type: "list",
        items: [
          "Każdy selektor zaczyna się od .qs-store i używa klas samego sklepu. Bez id, bez * i bez !important.",
          "Niedozwolone: url(), @import, @font-face, position fixed lub sticky, content w cudzysłowie i wszystko inne, co ładuje pliki.",
          "@media to jedyna reguła @, z maksymalnie 4 zapytaniami w jednej regule. Reguł @ nie można zagnieżdżać.",
          "Do 64 KB CSS. Błędy są wypisane pod edytorem razem z tym, co poprawić.",
        ],
      },
      { type: "heading", text: "Jak trafić do sklepu z motywami" },
      {
        type: "p",
        text: "Szkicu nie da się zainstalować bezpośrednio na sklepie. Połącz GitHub („Połącz GitHuba”), potem „Zgłoś do recenzji”: quickshop otworzy pull request do publicznego repozytorium quickshop-themes pod twoją nazwą na GitHubie. Motyw przechodzi przez „Zgłoszony”, „W weryfikacji”, „Zatwierdzony” i „Opublikowany”; odrzucenie przychodzi z notatką i odblokowuje szkic do zmian. Po publikacji to darmowy motyw w sklepie, który każdy, także ty, może zainstalować. „Odśwież status” w „Moje zgłoszenia” sprawdza pull request; zamknięcie go na GitHubie wycofuje zgłoszenie.",
      },
      {
        type: "p",
        text: "Aby zdjąć motyw, usuń go ze szkiców albo użyj „Poproś o usunięcie” w „Moje zgłoszenia”. Opublikowany motyw od razu znika ze sklepu z motywami i jest usuwany po potwierdzeniu przez administratora; sklepy, które go używają, przechodzą na domyślny wygląd.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Obsługiwane platformy",
    summary: "Na jakich serwerach, proxy i wersjach działa plugin.",
    blocks: [
      {
        type: "p",
        text: "Jeden plik JAR pluginu obsługuje wszystkie wspierane platformy. Jest zbudowany pod Javę 8, więc ładuje się zarówno na starych, jak i nowych serwerach; tylko część dla Velocity wymaga Javy 17. Obsługiwany jest wyłącznie Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Platforma", "Wersje", "Gdzie go zainstalować"],
        rows: [
          ["Spigot i Paper oraz ich forki", "Minecraft 1.8.8 i nowsze", "Na każdym serwerze, który dostarcza zamówienia."],
          ["Folia", "1.20.1 i nowsze", "Na każdym serwerze, który dostarcza zamówienia. Plugin sam wykrywa Folię i używa jej schedulerów."],
          ["Velocity", "Zbudowany pod API Velocity 3.4, Java 17", "Opcjonalnie, na proxy, dla produktów, których komendy są komendami proxy. Serwery backend nadal potrzebują pluginu."],
          ["BungeeCord i Waterfall", "Brak pluginu na proxy", "Nie na proxy. Zainstaluj go na każdym serwerze backend."],
        ],
      },
      {
        type: "p",
        text: "Sklep przyjmuje wyłącznie nicki z Java Edition: od 3 do 16 liter, cyfr lub podkreśleń. Nazwy ze spacjami lub z kropką na początku, jakie często mają gracze Bedrock, są odrzucane.",
      },
      { type: "heading", text: "Sieci BungeeCord i Waterfall" },
      {
        type: "steps",
        items: [
          "Proxy zostaw bez zmian. Nie ma wersji pluginu dla BungeeCord ani Waterfall.",
          "Wrzuć ten sam plik JAR do folderu plugins każdego serwera backend, który ma dostarczać zamówienia, z tym samym shopId i kluczem API na każdym z nich.",
          "W sklepie dodaj tryb serwera dla każdego backendu z jego adresem wewnętrznym i ustaw na każdym backendzie serverInternalIp na ten adres.",
          "Przypisz każdemu produktowi tryb, żeby każde zamówienie wykonało się na swoim backendzie. Zobacz [Tryby serwerów i sieci](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Komendy zawsze wykonują się w konsoli serwera backend. Nagroda na wszystkie serwery sieci wymaga komendy, która działa z backendu, na przykład komendy LuckPerms, gdy LuckPerms współdzieli dane między twoimi backendami.",
      },
      { type: "heading", text: "Sieci Velocity" },
      {
        type: "p",
        text: "Zainstaluj plugin na każdym backendzie, jak wyżej. Ten sam plik JAR możesz też wrzucić na proxy Velocity dla produktów, których komendy są komendami proxy, i dać proxy własny tryb. Zobacz [Instalacja pluginu](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Instalacja pluginu",
    summary: "Połącz serwer z quickshop.",
    blocks: [
      {
        type: "p",
        text: "Plugin działa na twoim serwerze, regularnie pyta quickshop o opłacone zamówienia i wykonuje ich komendy. Jeden plik JAR działa na Spigot, Paper i ich forkach od Minecraft 1.8.8, na Folii od 1.20.1 oraz na proxy Velocity (zbudowany pod API Velocity 3.4, Java 17). Przy BungeeCord i Waterfall instaluj go na serwerach backend, nie na proxy (zobacz [Obsługiwane platformy](#platforms)). Pobierzesz go przyciskiem „Pobierz” na stronie sklepu albo z wydań pluginu na GitHubie.",
      },
      {
        type: "steps",
        items: [
          "Wrzuć plik JAR do folderu plugins serwera i uruchom serwer raz, żeby utworzył plugins/quickshop/config.yml.",
          "Utwórz klucz API: „Utwórz klucz dla tego sklepu” na stronie „Ustawienia” sklepu (działa tylko dla tego sklepu) albo „Nowy klucz” na stronie „Konto” (działa dla każdego sklepu, który masz lub pomagasz prowadzić). Skopiuj go od razu - jest pokazywany tylko raz.",
          "Skopiuj ID sklepu przyciskiem „Kopiuj ID” na tej samej stronie „Ustawienia”.",
          "Wklej oba do config.yml jako shopId i apiKey.",
          "Wpisz /quickshop reload albo zrestartuj serwer.",
          "Wpisz /quickshop test. Odpowiedź „Connected to the API successfully.” oznacza, że gotowe.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<skopiowany klucz>'" },
      {
        type: "p",
        text: "/quickshop test wymaga uprawnienia quickshop.test, które operatorzy mają domyślnie, i działa też z konsoli. „Couldn't connect. Check your shopId and apiKey.” oznacza, że quickshop odrzucił tę parę: klucz jest błędny lub usunięty, ID sklepu ma literówkę albo klucz należy do innego sklepu. Ten sam komunikat pojawia się, gdy quickshop odpowie błędem, więc jeśli oba są poprawne, spróbuj ponownie trochę później. Ponad 20 testów na minutę dla jednego sklepu daje „quickshop is rate limiting this shop right now.” z informacją, ile odczekać.",
      },
      {
        type: "p",
        text: "„Ustawienia” i strona „Konto” pokazują, kiedy plugin ostatnio połączył się z quickshop: „Plugin connected, last seen ...”, „Last contact ...” (ponad dzień temu, więc serwer jest pewnie wyłączony) albo „Żaden plugin jeszcze się nie połączył”. Klucz z napisem „Nigdy nieużyty” nigdy nie dotarł do quickshop.",
      },
      {
        type: "note",
        text: "Trzymaj klucz API w tajemnicy. quickshop przechowuje tylko jego odcisk, dlatego pełny klucz widać tylko raz. Jeśli go zgubisz, usuń go na stronie „Konto” i utwórz nowy.",
      },
      { type: "heading", text: "Na proxy Velocity" },
      {
        type: "p",
        text: "Ten sam plik JAR działa też na proxy, dla produktów, których komendy są komendami proxy, na przykład lpv user {player} parent add vip dla LuckPerms na Velocity. Serwery backend nadal dostarczają swoje zamówienia z plikiem JAR we własnym folderze plugins.",
      },
      {
        type: "steps",
        items: [
          "Wrzuć plik JAR do folderu plugins proxy i uruchom proxy raz, żeby utworzyło plugins/quickshop/config.yml.",
          "Uzupełnij shopId i apiKey tak samo. Proxy może używać tego samego klucza co backendy.",
          "Wpisz /quickshopv reload, potem /quickshopv test.",
        ],
      },
      { type: "p", text: "Proxy wykonuje każdą komendę we własnej konsoli. Gdy zamówienia dostarczają też backendy, daj proxy własny tryb serwera, zobacz [Tryby serwerów i sieci](#server-modes)." },
      {
        type: "note",
        text: "Na Folii nie trzeba niczego dodatkowo ustawiać: plugin sam wykrywa Folię i używa jej schedulerów regionów. Folia wykonuje każdą komendę konsoli w regionie globalnym, więc komenda produktu, która zmienia coś u gracza, musi sama obsługiwać Folię.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Konfiguracja pluginu",
    summary: "Każda opcja config.yml i każda komenda.",
    blocks: [
      {
        type: "p",
        text: "Konfiguracja jest w plugins/quickshop/config.yml. Brakujące lub błędnie wpisane klucze wracają do wartości domyślnych przy starcie i po /quickshop reload, które od razu stosuje też nowy odstęp sprawdzania. Na Velocity plugin nigdy nie nadpisuje config.yml, więc twoje komentarze zostają: brakujący lub błędny klucz jest zapisywany w logu przy starcie i po /quickshopv reload, a plugin używa wartości domyślnej.",
      },
      {
        type: "table",
        columns: ["Klucz", "Co robi", "Domyślnie"],
        rows: [
          ["shopId", "Sklep, dla którego ten serwer dostarcza zamówienia. Skopiuj go z „Ustawienia” sklepu.", "puste"],
          ["apiKey", "Klucz API tego sklepu. Dopóki któreś z nich jest puste, plugin o nic nie pyta.", "puste"],
          [
            "serverInternalIp",
            "Tylko w sieciach: adres wewnętrzny trybu tego serwera, dokładnie taki jak w trybie, np. 10.0.0.5:25565, albo proxy na proxy Velocity, które dostarcza zamówienia. Na pojedynczym serwerze zostaw puste.",
            "puste",
          ],
          ["checkIntervalSeconds", "Jak często pytać o nowe zamówienia, w sekundach.", "5, minimum 3"],
          [
            "deliverToOfflinePlayers",
            "true dostarcza także wtedy, gdy kupujący jest offline; false trzyma zamówienie, dopóki kupujący nie będzie online: na Spigot, Paper i Folii na tym serwerze, na Velocity na dowolnym serwerze sieci. Zobacz [Jak działa dostarczanie](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true ogłasza zakup wszystkim, na Velocity każdemu graczowi w sieci; false informuje tylko kupującego, a gdy jest offline, nikogo.", "true"],
          ["boughtMessage", "Linie wysyłane przy zakupie. %player% to kupujący, a %item% to produkt. Pusta lista nic nie wysyła.", "wiadomość w 4 liniach"],
          ["debug", "Więcej szczegółów w logu serwera.", "false"],
          ["update-check.enabled", "Szuka nowszego wydania pluginu na GitHubie. Wyniki trafiają tylko do konsoli.", "true"],
          ["update-check.interval-hours", "Godziny między sprawdzeniami; 0 sprawdza tylko przy starcie.", "24, w zakresie od 1 do 720"],
          ["update-check.download", "Dodatkowo pobiera i sprawdza nowszy plik JAR do plugins/quickshop/updates/. Podmieniasz go ręcznie.", "false"],
        ],
      },
      { type: "heading", text: "Komendy" },
      {
        type: "table",
        columns: ["Komenda", "Co robi", "Uprawnienie"],
        rows: [
          ["/quickshop help", "Wypisuje komendy. /qs to krótszy alias /quickshop.", "brak"],
          ["/quickshop test", "Sprawdza, czy shopId i apiKey tworzą poprawną parę.", "quickshop.test (operatorzy)"],
          ["/quickshop reload", "Wczytuje config.yml ponownie.", "quickshop.reload (operatorzy)"],
          ["/quickshopv help, test, reload", "Te same komendy na proxy Velocity, żeby nigdy nie zasłaniały /quickshop na backendach. /qsv to krótszy alias.", "te same uprawnienia"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin daje oba uprawnienia. Velocity nie ma operatorów, więc nadaj je tam pluginem do uprawnień, na przykład LuckPerms; konsola proxy zawsze może wykonać te komendy. Plugin zawsze łączy się z https://quickshop.kotelek.dev; nie ma adresu do ustawienia. Stary klucz apiBaseUrl jest ignorowany, a Spigot, Paper i Folia dodatkowo usuwają go z konfiguracji.",
      },
      { type: "heading", text: "Aktualizacje" },
      {
        type: "p",
        text: "Gdy update-check.enabled jest włączone, plugin pyta GitHub o najnowsze wydanie pluginu quickshop, pomijając wydania testowe, i tylko pisze w konsoli, gdy jest nowsze. Nic nie zmienia się samo.",
      },
      {
        type: "p",
        text: "Z update-check.download: true plugin dodatkowo pobiera nowy plik JAR do plugins/quickshop/updates/ i go sprawdza: SHA-256 z sumą kontrolną, którą GitHub publikuje dla wydania (pomijane, gdy wydanie jej nie ma), rozmiar i to, czy to prawdziwy plik pluginu. Nigdy nie podmienia działającego pliku JAR. Aby zaktualizować, zatrzymaj serwer, podmień plik JAR w folderze plugins i uruchom serwer ponownie.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Jak działa dostarczanie",
    summary: "Co dzieje się po zakupie.",
    blocks: [
      {
        type: "p",
        text: "Gdy Stripe potwierdzi płatność, quickshop zapisuje zamówienie razem z jego komendami. Co kilka sekund (checkIntervalSeconds) plugin pyta o niedostarczone zamówienia, przejmuje każde z nich (quickshop od razu oznacza je jako dostarczone, więc żaden inny serwer go nie weźmie), a potem wykonuje jego komendy w konsoli. Opłacone zamówienie zwykle trafia do gry w kilka sekund.",
      },
      {
        type: "list",
        items: [
          "Serwer wyłączony w chwili zakupu: zamówienie czeka w quickshop i zostanie dostarczone, gdy plugin następnym razem zapyta.",
          "Kupujący offline: domyślnie zamówienie i tak jest dostarczane. Zobacz niżej „Gdy kupujący jest offline”.",
          "Każda komenda każdego produktu wykonuje się raz na kupioną sztukę, po kolei, najwyżej 50 komend na tick serwera. Komenda, która się nie powiedzie, trafia do logu, a reszta i tak się wykonuje.",
          "Po zakupie plugin wysyła boughtMessage do wszystkich albo tylko do kupującego.",
          "Na proxy Velocity zamówienia wykonują się jedno po drugim w konsoli proxy, a komenda, która trwa dłużej niż 30 sekund, jest zapisywana w logu, zanim ruszy następna.",
          "Zamówienie, którego nick nie jest poprawną nazwą Minecraft, nigdy się nie wykonuje i zostaje niedostarczone; trafia do logu raz.",
          "Zwrócone zamówienia nigdy nie są dostarczane. Zamówienie z otwartym sporem jest wstrzymane, dopóki Stripe nie zamknie sporu.",
        ],
      },
      { type: "heading", text: "Gdy kupujący jest offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, ustawienie domyślne, wykonuje komendy nawet wtedy, gdy kupującego nie ma online. Komenda, która wymaga gracza w grze, na przykład give, nie zadziała, gdy jest offline, więc używaj komend działających dla graczy offline, na przykład komend LuckPerms.",
          "Przy false plugin sprawdza to przed przejęciem: zamówienie kupującego offline zostaje w quickshop jako „Oczekuje” i jest sprawdzane przy kolejnych zapytaniach, a dostarczone, gdy plugin trafi na nie, kiedy kupujący jest online.",
          "Na Spigot, Paper i Folii online oznacza na tym serwerze, więc w sieci kupujący musi być na backendzie, który dostarcza zamówienie. Na proxy Velocity oznacza na dowolnym serwerze sieci.",
          "To ustawienie jest osobne dla każdego serwera, w jego config.yml, i obejmuje każde zamówienie, które ten serwer dostarcza. Nie da się go ustawić dla pojedynczego produktu.",
          "Jeśli kupujący wyjdzie między przejęciem a wykonaniem komend, zamówienie czeka w dzienniku dostarczeń pluginu, choć panel pokazuje już „Wydane”, i wykona się, gdy wróci. Gdy 256 takich zamówień zapełni dziennik, najstarsze są i tak dostarczane, z ostrzeżeniem w konsoli.",
        ],
      },
      { type: "heading", text: "Przejmowane raz" },
      {
        type: "p",
        text: "Każde przejęcie ma token, który plugin zapisuje w plugins/quickshop/delivery-journal.json, zanim zapyta. Jeśli odpowiedź na przejęcie zgubi się po drodze, plugin przejmuje zamówienie ponownie z tym samym tokenem. Jeśli serwer padnie w trakcie zamówienia, plugin kontynuuje od ostatniej zapisanej komendy, a komendy wykonywanej w chwili awarii nie uruchamia ponownie: podaje ją log serwera, więc możesz ją sprawdzić i wykonać ręcznie. Zamówienie, którego dziennik zginie po przejęciu, zostaje oznaczone jako dostarczone, ale się nie wykona, dlatego trzymaj plugins/quickshop na dysku, który przetrwa restart. Inny serwer albo przejęcie bez tokenu dostaje odpowiedź, że zamówienie już dostarczono. Nie edytuj dziennika, gdy serwer działa.",
      },
      {
        type: "note",
        text: "Plugin czyta zamówienia stronami po najwyżej 50 sztuk i najwyżej 512 KiB. Zamówienie zbyt duże na jedną stronę jest wypisywane bez komend i nigdy nie jest przejmowane: wykonaj jego komendy samodzielnie, a potem użyj „Oznacz jako wydane” w zamówieniu. Zamówienia za nim są dostarczane normalnie.",
      },
      { type: "p", text: "Strona zamówienia w panelu pokazuje „Wydane” z godziną albo „Niewydane”, serwer, na który zamówienie jest kierowane, i dokładne komendy, które zawiera." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Tryby serwerów i sieci",
    summary: "Kierowanie zamówień w sieci BungeeCord, Waterfall lub Velocity.",
    blocks: [
      {
        type: "p",
        text: "Masz sieć z kilkoma serwerami backend - SkyBlock, BedWars i tak dalej - za BungeeCord, Waterfall lub Velocity? Otwórz „Tryby serwera” w sklepie i dodaj tryb dla każdego z nich: logo, „Nazwa trybu” i „Adres wewnętrzny” tego serwera backend.",
      },
      {
        type: "steps",
        items: [
          "Dodaj jeden tryb na serwer backend, każdy z jego adresem wewnętrznym, na przykład 10.0.0.5:25565.",
          "Zainstaluj plugin na każdym serwerze backend, z tym samym shopId.",
          "W konfiguracji każdego serwera ustaw serverInternalIp na adres tego serwera. Musi dokładnie pasować do trybu - ten sam tekst, ta sama wielkość liter, ten sam port.",
          "Przypisz każdemu produktowi „Tryb serwera”.",
        ],
      },
      {
        type: "p",
        text: "Każde zamówienie jest kierowane na adres trybu jego produktów, a backend wykonuje tylko zamówienia skierowane do niego. W sklepie gracze wybierają tryb i widzą jego produkty; tryby bez produktów nie są pokazywane. Jeden koszyk może zawierać produkty z kilku trybów; zamówienie dzieli się wtedy na części, po jednej na serwer.",
      },
      {
        type: "p",
        text: "Jeśli tryb zmieni się w trakcie płatności, opłacone zamówienie może zawierać produkty dla kilku serwerów. quickshop dzieli je wtedy: każdy serwer dostaje tylko komendy swoich produktów, jako osobne dostarczenie, a zamówienie ma status „Wydane”, gdy dostarczono każdą część. Strona zamówienia wypisuje części w „DOSTAWY”. Działa to z każdą wersją pluginu.",
      },
      { type: "heading", text: "Dostarczanie na proxy Velocity" },
      {
        type: "p",
        text: "Na Velocity plugin może też działać na samym proxy, dla produktów, których komendy są komendami proxy, na przykład lpv user {player} parent add vip. Dodaj tryb dla proxy z adresem wewnętrznym, na przykład proxy, ustaw serverInternalIp: 'proxy' w config.yml proxy i przypisz tryb każdemu produktowi. Bez tego proxy może przejąć zamówienie przeznaczone dla backendu, a komendy takiej jak give nie ma w konsoli proxy.",
      },
      {
        type: "p",
        text: "Proxy wykonuje tylko zamówienia swojego trybu i zamówienia bez trybu, a kupującego uznaje za online, gdy jest na dowolnym serwerze sieci. Backendy zachowują swoje tryby jak wyżej.",
      },
      { type: "heading", text: "Zasady, które warto znać" },
      {
        type: "list",
        items: [
          "Produkt bez trybu („Bez trybu, widoczny we „Wszystkich””) nie ma adresu. Jego zamówienia trafiają do backendu, który przejmie je pierwszy. W sieci przypisz tryb każdemu produktowi, chyba że może go dostarczyć dowolny serwer.",
          "Backend z pustym serverInternalIp wykonuje każde zamówienie, także te skierowane do innych serwerów. W sieci ustaw je na każdym backendzie.",
          "Tryb bez adresu wewnętrznego działa jak brak trybu: jego zamówienia dostarcza dowolny serwer. Użyj tego, żeby pogrupować produkty w sklepie bez kierowania zamówień.",
          "Zmiana adresu trybu przenosi jego czekające zamówienia na nowy adres, a panel podaje, ile ich było. Zamówienia, które plugin już przejął, zostają tam, gdzie się wykonały. Ustaw też serverInternalIp na serwerze na nowy adres. Jeśli inny tryb nadal używa starego adresu, przenoszą się tylko zamówienia złożone wyłącznie z produktów tego trybu.",
          "Usunięcie trybu przenosi jego produkty do „Wszystkie”, bez trybu.",
          "Do 30 trybów na sklep, nazwy do 40 znaków, adresy do 100.",
        ],
      },
      { type: "note", text: "Pojedynczy serwer nic z tego nie potrzebuje - zostaw „Tryby serwera” puste i serverInternalIp puste, a każde zamówienie zostanie dostarczone na tym jednym serwerze." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Licznik graczy na żywo",
    summary: "Pokaż, ilu graczy jest online.",
    blocks: [
      {
        type: "p",
        text: "W „Ustawienia” sklepu ustaw „Adres sieci” - publiczny adres, na który wchodzą gracze (w sieci twoje proxy, na przykład play.twojserwer.pl). Strona sklepu pokaże wtedy, ilu graczy jest online, i przycisk „Kopiuj IP”. Zostaw puste, żeby ukryć jedno i drugie.",
      },
      {
        type: "p",
        text: "Liczba pochodzi z publicznej usługi statusu serwerów Minecraft, jest zapamiętywana na około minutę i odświeża się sama, gdy strona jest otwarta. Gdy serwer jest nieosiągalny, liczba się chowa i widać tylko adres.",
      },
      { type: "note", text: "To adres publiczny, a nie adres wewnętrzny trybu serwera." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Klucze API",
    summary: "Co może klucz i jakie API stoi za pluginem.",
    blocks: [
      {
        type: "table",
        columns: ["Klucz", "Gdzie", "Działa dla"],
        rows: [
          ["Klucz sklepu", "„Ustawienia” sklepu, „Utwórz klucz dla tego sklepu”", "Tylko tego sklepu."],
          ["Klucz konta", "„Konto”, „Klucze API”, „Nowy klucz”", "Każdego sklepu, który masz lub pomagasz prowadzić, teraz i w przyszłości."],
        ],
      },
      {
        type: "list",
        items: [
          "Możesz mieć do 10 kluczy i tworzyć do 10 na godzinę. Klucz ma 64 znaki; quickshop przechowuje tylko jego odcisk i 8 pierwszych znaków, dlatego w całości widać go tylko raz.",
          "Strona „Konto” wypisuje każdy klucz z zakresem („Wszystkie twoje sklepy” albo „Tylko” i nazwa sklepu) i datą ostatniego użycia. Usunięty tam klucz od razu przestaje działać.",
          "Klucz może tylko wypisywać niedostarczone zamówienia, przejmować je, zgłaszać nieudaną komendę i testować połączenie. Nie zmieni produktów, nie zrobi zwrotu i nie zobaczy wypłat.",
          "Dostęp jest sprawdzany przy każdym zapytaniu: klucz przestaje działać dla sklepu, który opuścisz. Klucze są usuwane razem z kontem, a klucze sklepu razem ze sklepem.",
        ],
      },
      { type: "heading", text: "Dla własnych narzędzi" },
      { type: "p", text: "Plugin używa czterech endpointów i ty też możesz je wywoływać. Wysyłaj klucz w nagłówku x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Co robi"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Sprawdza klucz i ID sklepu. Odpowiada nazwą sklepu."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Niedostarczone, niezwrócone zamówienia bez sporu, od najstarszych: id, product, nickname, server i actions (komendy). Opcjonalnie limit (od 1 do 50), ip (tylko zamówienia dla tego adresu albo bez adresu oraz część tego serwera w zamówieniach na kilka serwerów) i cursor (next_cursor z poprzedniej strony).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Przejmuje zamówienie: JSON { shop_id, order_id, claim_token }. Odpowiada claimed: true, 409 already_delivered, refunded, disputed lub oversized, 404 Order not found albo 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Zamówienie, którego produkty trafiają na kilka serwerów, jest wypisywane jako jeden wpis na serwer, z ID <order id>~<part>; każdy przejmujesz jak zwykłe zamówienie. Przejęcie samego ID zamówienia jest odrzucane kodem 409.",
      },
      {
        type: "p",
        text: "Błędy: 400 dla brakującego lub błędnego shop_id, order_id albo claim_token, 401 Missing API key lub Invalid API key, 404 No shop with that id for this key oraz 429 z nagłówkiem Retry-After (w sekundach), gdy sklep pyta za często: 20 testów, 180 list zamówień i 300 przejęć na minutę, wspólnie dla wszystkich serwerów sklepu. Ostatnie użycie i ostatni kontakt zmieniają się tylko dla zapytań, które przejdą sprawdzenie klucza i limitu.",
      },
      { type: "heading", text: "Raporty z nowszych pluginów" },
      {
        type: "p",
        text: "Nowsze wydania pluginu mogą przekazywać quickshop trochę więcej informacji. Wszystko to jest opcjonalne: wersje pluginu starsze niż 1.10.0 niczego z tego nie wysyłają i działają bez zmian. Zapytanie o zamówienia może zawierać poniższe parametry. quickshop zapisuje je najwyżej raz na minutę dla każdego serwera i pokazuje na stronie „Serwery” sklepu. Wartość, której nie da się odczytać, jest pomijana, a zapytanie i tak dostaje zwykłą odpowiedź.",
      },
      {
        type: "table",
        columns: ["Parametr", "Wartość"],
        rows: [
          ["players", "Gracze online, liczba całkowita do 100 000."],
          ["max_players", "Liczba slotów, liczba całkowita do 100 000. Gdy players jest większe, players jest pomijane."],
          ["platform", "Silnik serwera, na przykład Paper 1.21.4: do 40 liter, cyfr, spacji oraz . _ ( ) + / -"],
          ["version", "Wersja pluginu: do 32 liter, cyfr oraz . _ + -"],
        ],
      },
      {
        type: "p",
        text: "POST /api/plugin/orders/fail zgłasza, że wykonanie zamówienia się nie udało: JSON { shop_id, order_id, claim_token, error }, gdzie order_id może być wpisem <order id>~<part>. Z tokenem przejęcia zamówienia lub jego części zamówienie wraca z błędem do niedostarczonych i nie jest wykonywane ponownie, dopóki sprzedawca nie ponowi dostawy albo nie oznaczy go jako dostarczone. Bez tokenu nieprzejęte zamówienie dalej czeka, więc plugin spróbuje ponownie przy kolejnym zapytaniu. Sprzedawca widzi błąd na stronie zamówienia jako „OSTATNI BŁĄD” i w jego historii. Ten sam błąd zgłoszony ponownie zapisuje się raz. Odpowiedź to recorded: true lub false, 409 already_delivered, refunded lub disputed albo 404 Order not found; sklep może wysłać 120 zgłoszeń na minutę.",
      },
    ],
  },

  {
    section: "Zamówienia i pieniądze",
    slug: "orders",
    title: "Zamówienia",
    summary: "Śledź każdą sprzedaż od płatności do dostarczenia.",
    blocks: [
      {
        type: "p",
        text: "Otwórz „Zamówienia” w sklepie, żeby zobaczyć jego zamówienia od najnowszych, albo „Ostatnie zamówienia” na stronie głównej panelu dla wszystkich twoich sklepów. Wczytuje się 100 naraz; „Wczytaj starsze zamówienia” na końcu listy pobiera kolejne 100. Szukaj po produkcie, graczu lub ID zamówienia i filtruj po stanie, w obrębie wczytanych zamówień. Kafelki liczą zamówienia z listy, a „Przychód bez zwrotów na tej liście” sumuje te niezwrócone, osobno dla każdej waluty.",
      },
      {
        type: "table",
        columns: ["Stan", "Znaczenie"],
        rows: [
          ["„Oczekuje”", "Opłacone, czeka na dostarczenie przez plugin."],
          ["„Wydane”", "Plugin przejął zamówienie i wykonuje jego komendy w grze."],
          ["„Błąd”", "Komenda nie powiodła się na serwerze. Usuń przyczynę, a potem użyj „Ponów dostawę” albo oznacz zamówienie jako dostarczone."],
          ["„Wstrzymane”", "Wstrzymane, bo płatność jest w sporze. Plugin go nie dostarczy, dopóki Stripe nie zamknie sporu."],
          ["„Zwrócone”", "Pieniądze wróciły do kupującego. Nie wlicza się do sum i nigdy nie zostanie dostarczone."],
        ],
      },
      {
        type: "p",
        text: "Strona zamówienia pokazuje nick z gry, e-mail kupującego ze Stripe, sumę, czas zamówienia i dostarczenia, serwer, na który zamówienie jest kierowane, ID zamówienia i komendy dostarczenia. Darmowe zamówienia z kodu 100% lub vouchera mają sumę 0 i nie mają e-maila.",
      },
      { type: "heading", text: "Oznacz jako dostarczone" },
      {
        type: "p",
        text: "Właściciel sklepu może ręcznie rozliczyć czekające zamówienie: gdy sam wydał przedmioty albo plugin nie może go dostarczyć (za duże dla pluginu albo zamówienie na kilka serwerów sprzed dzielenia zamówień). „Oznacz jako wydane” prosi o potwierdzenie, a potem zapisuje zamówienie jako „Wydane ręcznie”, z datą i osobą. Plugin nigdy go potem nie wykona, nawet jeśli miał je już w kolejce, i zamówienie przestaje blokować usunięcie sklepu. Nie da się tego cofnąć, a zwróconych zamówień i zamówień z otwartym sporem nie można tak oznaczyć.",
      },
      { type: "note", text: "Zamówieniu, które utknęło jako „Oczekuje”, poświęcona jest sekcja w [Rozwiązywanie problemów](#troubleshooting)." },
    ],
  },
  {
    section: "Zamówienia i pieniądze",
    slug: "refunds-disputes",
    title: "Zwroty i spory",
    summary: "Oddawaj pieniądze i obsługuj obciążenia zwrotne.",
    blocks: [
      {
        type: "p",
        text: "Na stronie zamówienia „Zwróć zamówienie” zwraca kupującemu całą kwotę z twojego konta Stripe, a quickshop oddaje ci swoją prowizję od tej kwoty. Nie da się tego cofnąć. Niedostarczone zamówienie nie zostanie już nigdy dostarczone; przedmiotów wydanych w grze nie zabiera się automatycznie, więc w razie potrzeby usuń je samodzielnie.",
      },
      {
        type: "list",
        items: [
          "Pełny zwrot zrobiony w panelu Stripe też oznacza tu zamówienie jako zwrócone, ale nie oddaje prowizji platformy; zwróć pieniądze z quickshop, żeby odzyskać prowizję. Częściowy zwrot zrobiony w Stripe zostawia zamówienie bez zmian.",
          "Po pełnym zwrocie kupujący dostaje e-mail, że pieniądze do niego wracają. Gdy płatność ma fakturę, każdy zwrot dostaje fakturę korygującą, także częściowy i zrobiony w panelu Stripe, a e-mail do niej linkuje.",
          "Darmowe zamówienia nie mają płatności, więc nie ma czego zwracać.",
          "Jeśli Stripe odmówi, nic nie zostaje zwrócone, a komunikat podaje powód, na przykład spór o płatność albo za niskie saldo Stripe.",
          "Członkowie zespołu mogą zwracać zamówienia sklepów, które pomagają prowadzić.",
        ],
      },
      { type: "heading", text: "Spory" },
      {
        type: "p",
        text: "Gdy kupujący kwestionuje płatność w swoim banku, zamówienie ma status „W sporze” i, jeśli nie było jeszcze dostarczone, jest wstrzymane, żeby nic nie zostało wydane, dopóki pieniądze są w sporze. Odpowiedz w panelu Stripe przed terminem Stripe. Wygrana albo zamknięcie jako zapytanie zwalnia wstrzymane zamówienie i je dostarcza; przegrana sprawia, że zamówienie liczy się jako zwrócone. Dostarczone zamówienie w obu przypadkach zostaje dostarczone.",
      },
      { type: "note", text: "To ty jesteś sprzedawcą wszystkiego, co sprzedaje twój sklep, więc zwroty i obciążenia zwrotne obsługujesz samodzielnie, na własnym koncie Stripe." },
    ],
  },
  {
    section: "Zamówienia i pieniądze",
    slug: "fees-and-payouts",
    title: "Prowizje i wypłaty",
    summary: "Ile płacisz i jak dostajesz pieniądze.",
    blocks: [
      {
        type: "p",
        text: `Otwarcie sklepu jest darmowe. quickshop pobiera od każdej sprzedaży prowizję platformy zależną od planu właściciela sklepu: ${FEE} w Free, ${PRO_FEE} w Pro i ${PLANS.NETWORK.feePercent === 0 ? "żadnej" : NETWORK_FEE} w Network. Stripe dolicza swoją opłatę za przetwarzanie, pobieraną z twojego salda Stripe. Strona „Portfel” pokazuje prowizję, która cię obowiązuje, także indywidualną stawkę, jeśli taką z tobą uzgodniono.`,
      },
      {
        type: "p",
        text: "Stripe pobiera prowizję platformy w chwili sprzedaży, więc później nie ma nic do zapłacenia. Zwrot zamówienia z quickshop oddaje ci prowizję. Darmowe zamówienia nie mają opłat. Co miesiąc dostajesz jeden dokument z prowizjami zapłaconymi w poprzednim miesiącu; zobacz [Faktury i potwierdzenia](#invoices).",
      },
      {
        type: "p",
        text: "Stripe automatycznie wypłaca saldo na twoje konto bankowe według swojego zwykłego harmonogramu. Nie ma wniosków o wypłatę ani czekania na quickshop. „Portfel” pokazuje twój zarobek w każdej walucie po zwrotach i twoje ostatnie 30 dni.",
      },
      { type: "note", text: "To ty jesteś sprzedawcą wszystkiego, co sprzedaje twój sklep, więc podatki, zwroty i obciążenia zwrotne załatwiasz po swojej stronie i w swoim panelu Stripe." },
    ],
  },
  {
    section: "Zamówienia i pieniądze",
    slug: "invoices",
    title: "Faktury i potwierdzenia",
    summary: "Jakie dokumenty dostajesz ty i twoi kupujący.",
    blocks: [
      {
        type: "p",
        text: "Dokumenty dostają trzy rodzaje płatności: to, co gracze płacą twoim sklepom, gdzie sprzedawcą jesteś ty, oraz to, co płacisz za plan i prowizje pobierane od twojej sprzedaży, gdzie sprzedawcą jest quickshop.",
      },
      { type: "heading", text: "Potwierdzenia dla kupujących" },
      {
        type: "list",
        items: [
          "Każde opłacone zamówienie dostaje od quickshop e-mail z potwierdzeniem na adres, który kupujący podał w Stripe: przedmioty, suma, ID zamówienia i link do potwierdzenia Stripe, które pokazuje nazwę twojej firmy i publiczne dane z twojego konta Stripe.",
          "Stripe może też wysyłać własne potwierdzenie. W panelu Stripe włącz „Successful payments” i „Refunds” w „Settings”, „Customer emails” oraz ustaw branding i publiczne dane firmy; to właśnie widzą kupujący.",
          "Darmowe zamówienia nie mają płatności, więc nie mają potwierdzenia.",
        ],
      },
      { type: "heading", text: "Faktury dla kupujących" },
      { type: "p", text: "Domyślnie wyłączone. Włącz „FAKTURY DLA KUPUJĄCYCH” na stronie „Portfel”, a Stripe wystawi z twojego konta Stripe opłaconą fakturę do każdej płatności." },
      {
        type: "list",
        items: [
          "Płatność prosi wtedy o adres rozliczeniowy i pozwala kupić jako firma, z nazwą firmy i numerem VAT, które trafiają na fakturę.",
          "Faktura korzysta z twoich ustawień faktur w Stripe: numeracji i prefiksu, stopki, brandingu i twojego numeru podatkowego. Ustaw je w panelu Stripe w „Settings”, „Billing”, „Invoices”, zanim to włączysz.",
          "E-mail z potwierdzeniem linkuje PDF faktury. Stripe wysyła fakturę także sam, gdy włączone jest „Successful payments”.",
          "Stripe pobiera opłatę za każdą tak wystawioną fakturę, z twojego salda Stripe.",
          "To ustawienie należy do twojego konta Stripe, więc obejmuje też sprzedaż w quickpay, i działa dla płatności rozpoczętych minutę po zmianie.",
          "Gdy jest wyłączone, kupujący, który potrzebuje faktury, prosi o nią ciebie, a ty wystawiasz ją w swoim programie księgowym albo w panelu Stripe. Zamówienie pokazuje jego e-mail.",
        ],
      },
      { type: "heading", text: "Zwroty i faktury korygujące" },
      {
        type: "p",
        text: "Pełny zwrot wysyła kupującemu e-mail, że pieniądze do niego wracają, z potwierdzeniem Stripe. Gdy płatność ma fakturę, quickshop wystawia na twoim koncie Stripe fakturę korygującą do każdego zwrotu, także zwrotów zrobionych w panelu Stripe, a e-mail o zwrocie do niej linkuje. Częściowe zwroty dostają fakturę korygującą na zwróconą kwotę, bez e-maila. Faktura korygująca, której nie udało się wystawić, trafia do logu i można ją wystawić z faktury w panelu Stripe.",
      },
      { type: "heading", text: "Faktury za twój plan" },
      {
        type: "list",
        items: [
          "Każda płatność za Pro lub Network dostaje fakturę w walucie wybranej przy płatności: PLN, EUR lub USD. „Konto”, „Faktury” wypisuje je z PDF i linkiem do strony faktury Stripe, a do tego fakturę korygującą dla każdej zwróconej kwoty, także częściowej.",
          "Przejście między Pro a Network Stripe rozlicza proporcjonalnie, a faktura to pokazuje.",
          "Płatność prosi o imię i nazwisko oraz adres rozliczeniowy. Nazwa firmy i numer podatkowy są opcjonalne: jako osoba prywatna zostawiasz je puste, a dokumenty pokazują tylko twoje imię, nazwisko i adres. „Dane rozliczeniowe” otwiera stronę rozliczeń Stripe, gdzie zmienisz je dla kolejnych dokumentów.",
        ],
      },
      { type: "heading", text: "Dokumenty z prowizjami platformy" },
      {
        type: "list",
        items: [
          "Drugiego dnia każdego miesiąca każdy sprzedawca, który w poprzednim miesiącu zapłacił prowizje, dostaje dokument, który je wypisuje osobno dla każdej aplikacji, quickshop i quickpay, oraz każdej waluty.",
          "Prowizje zostały już pobrane z każdej sprzedaży, więc dokument jest wystawiany jako opłacony. Nie ma nic do zapłacenia.",
          "Dokument Stripe obejmuje jedną walutę, więc przy sprzedaży w kilku walutach dostajesz jeden dokument na każdą.",
          "Widać je w „Faktury” na stronie „Konto”, pod fakturami za plan, z PDF.",
        ],
      },
      {
        type: "p",
        text: "Faktury za plan, dokumenty z prowizjami i faktury korygujące do nich zawierają nazwę i adres wystawcy oraz informację, że wystawca jest zwolniony z VAT na podstawie art. 113 ust. 1 ustawy o VAT, więc nie wykazują VAT i nie jest on naliczany.",
      },
      {
        type: "note",
        text: "To ty jesteś sprzedawcą w swoich sklepach, więc VAT i inne podatki od twojej sprzedaży są po twojej stronie, a quickshop nie dolicza podatku do twoich płatności. Prowizja platformy jest widoczna przy każdej płatności w panelu Stripe jako opłata aplikacji (application fee).",
      },
    ],
  },
  {
    section: "Zamówienia i pieniądze",
    slug: "analytics",
    title: "Sprzedaż i statystyki",
    summary: "Jak czytać wykresy sprzedaży.",
    blocks: [
      {
        type: "p",
        text: "Strona sklepu pokazuje wykres sprzedaży z ostatnich 7, 30, 90 lub 365 dni, z przychodem, liczbą zamówień (łącznie z darmowymi) i zmianą obu w porównaniu z taką samą liczbą dni wcześniej. Zwrócone zamówienia są wszędzie pomijane.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Wykresy sprzedaży", `${ANALYTICS_DAYS.BASIC} dni`, `${ANALYTICS_DAYS.PRO} dni`, `${ANALYTICS_DAYS.NETWORK} dni`],
          ["Zakresy", "7d i 30d", "7d, 30d i 90d", "7d, 30d, 90d i 365d"],
          ["Porównanie z poprzednim okresem", "7d", "7d i 30d", "7d, 30d i 90d"],
        ],
      },
      {
        type: "p",
        text: "Kafelki pod wykresem - ostatnie 24 godziny, 7 dni, 30 dni i łączny zarobek - nie zależą od planu. Strona główna panelu sumuje sklepy, których jesteś właścicielem, bez udostępnionych ci: liczbę sklepów, sprzedane produkty (zamówienia, które nie zostały zwrócone), zarobek i twoje ostatnie 30 dni. Historia ogranicza tylko wykresy; żaden plan nie usuwa zamówień.",
      },
    ],
  },
  {
    section: "Zamówienia i pieniądze",
    slug: "payment-methods",
    title: "Metody płatności",
    summary: "Jakie metody płatności widzą kupujący i jak dodać kolejne.",
    blocks: [
      {
        type: "p",
        text: "Płatność działa na twoim własnym koncie Stripe, a Stripe wybiera metody, które pokaże każdemu kupującemu: te włączone na twoim koncie, które pasują do kraju kupującego, waluty sklepu i kwoty. Karty, Apple Pay i Google Pay działają prawie wszędzie. Metody lokalne, takie jak BLIK, Przelewy24, iDEAL, Bancontact i EPS, pojawiają się tam, gdzie pasują.",
      },
      {
        type: "p",
        text: "Strona „Portfel” wypisuje metody aktywne na twoim koncie oraz te włączone, ale wciąż czekające na Stripe. „Włącz więcej w Stripe” otwiera panel Stripe w „Settings”, „Payment methods”. Niektóre metody wymagają od ciebie dodatkowych danych, zanim Stripe je aktywuje.",
      },
      {
        type: "table",
        columns: ["Metoda", "Waluta sklepu", "Dobrze wiedzieć"],
        rows: [
          ["Karty, Apple Pay, Google Pay, Link", "Dowolna", "Apple Pay i Google Pay pojawiają się na urządzeniach i w przeglądarkach, w których kupujący je skonfigurował."],
          ["BLIK", "PLN", "Kupujący w Polsce potwierdzają płatność kodem z aplikacji banku."],
          ["Przelewy24", "PLN lub EUR", "Szybkie przelewy online w Polsce."],
          ["iDEAL", "EUR", "Płatności bankowe online w Holandii."],
          ["Bancontact", "EUR", "Płatności kartą i w aplikacji w Belgii."],
          ["EPS", "EUR", "Płatności bankowe online w Austrii."],
          [
            "Polecenie zapłaty SEPA i inne polecenia zapłaty",
            "Zależy od metody",
            "Płatność rozlicza się kilka dni. Zamówienie zapisuje się i jest dostarczane dopiero wtedy. Płatność ukrywa te metody, gdy użyto kodu rabatowego z limitem użyć.",
          ],
        ],
      },
      { type: "heading", text: "Niedostępne" },
      {
        type: "list",
        items: [
          "PayPal. Przez Stripe PayPal jest dostępny tylko dla marketplace'ów, które same przyjmują płatności. Stripe nie oferuje go platformom takim jak quickshop, gdzie każdy sprzedawca przyjmuje płatności bezpośrednio na własne konto.",
          "paysafecard. Stripe nie obsługuje paysafecard. Wymagałoby to osobnej umowy z paysafecard i ścieżki płatności poza Stripe, której quickshop nie ma.",
        ],
      },
      { type: "heading", text: "Zwroty" },
      {
        type: "p",
        text: "Zwrot wraca na metodę, którą zapłacił kupujący. Przy metodach innych niż karty Stripe potrzebuje wystarczającego dostępnego salda na twoim koncie, inaczej zwrot się nie uda, zamiast czekać. BLIK, Przelewy24, iDEAL, Bancontact i EPS potwierdzają płatność od razu, więc dostarczenie jest tak samo szybkie jak przy karcie.",
      },
    ],
  },
  {
    section: "Poradnik sprzedawcy",
    slug: "healthy-stripe-account",
    title: "Zadbaj o konto Stripe",
    summary: "Drobne ustawienia, dzięki którym wypłaty płyną, a sporów jest mało.",
    blocks: [
      {
        type: "p",
        text: "Stripe uważnie obserwuje konta, które sprzedają przedmioty cyfrowe. Większość kłopotów zaczyna się od kupującego, który nie rozpoznaje płatności albo nie może się z tobą skontaktować. Te ustawienia zajmują kilka minut w panelu Stripe i zapobiegają większości z nich.",
      },
      {
        type: "list",
        items: [
          "Opis na wyciągu. W „Settings”, „Business details” ustaw nazwę, którą znają twoi gracze, na przykład nazwę serwera. Kupujący widzą ją na wyciągu z banku, a nazwa, której nikt nie rozpoznaje, to częsty powód sporów.",
          "E-mail do kontaktu i strona. Dodaj do publicznych danych e-mail do kontaktu, numer telefonu, jeśli go masz, i link do sklepu. Stripe pokazuje je na potwierdzeniach. Wytyczne Mojang wymagają też, żeby kupujący mogli się z tobą skontaktować inaczej niż przez czat czy link do forum.",
          "Jasne produkty. Napisz dokładnie, co daje pakiet, na którym serwerze i na jak długo. „VIP na 30 dni na Survivalu: /hat i złoty nick” jest lepsze niż „VIP”.",
          "Zasady zwrotów. Umieść je w sklepie i w regulaminie serwera i się ich trzymaj. Zobacz [Niepełnoletni i zwroty](#minors-and-refunds).",
          "Zapis dostarczeń. Każde zamówienie przechowuje nick gracza, e-mail kupującego, czas dostarczenia i wykonane komendy. Zachowuj też logi serwera. To twoje dowody, gdy płatność trafi do sporu.",
          "Odpowiadaj Stripe. Gdy Stripe prosi o dokumenty lub dane, odpowiadaj szybko. Strona „Portfel” pokazuje, kiedy Stripe na coś czeka.",
          "Niech spory będą rzadkie. Organizacje kartowe obejmują firmy z dużą liczbą sporów programami monitorowania. Zwróć pieniądze za uczciwą pomyłkę, zanim kupujący pójdzie do banku.",
        ],
      },
      { type: "note", text: "Konto Stripe jest twoje i bezpośrednio obowiązuje je regulamin Stripe. quickshop nie może zdjąć ograniczenia, które Stripe na nie nałoży." },
    ],
  },
  {
    section: "Poradnik sprzedawcy",
    slug: "disputes",
    title: "Spory i obciążenia zwrotne",
    summary: "Co się dzieje, gdy kupujący idzie do banku, i jak odpowiedzieć.",
    blocks: [
      {
        type: "p",
        text: "Spór, czyli obciążenie zwrotne (chargeback), zaczyna się, gdy kupujący prosi bank o cofnięcie płatności kartą. Stripe od razu pobiera z twojego salda kwotę sporu i ewentualną opłatę za spór, a potem cię o tym informuje. Wtedy akceptujesz spór albo wysyłasz dowody przed terminem, zwykle od 7 do 21 dni zależnie od organizacji kartowej. Decyduje bank kupującego.",
      },
      {
        type: "p",
        text: "Kupujący zwykle mogą zgłosić spór do około 120 dni po zapłacie. quickshop oznacza zamówienie jako „W sporze” i, jeśli nie było jeszcze dostarczone, wstrzymuje je, dopóki Stripe nie zamknie sporu.",
      },
      { type: "heading", text: "Jak odpowiedzieć na spór" },
      {
        type: "steps",
        items: [
          "Otwórz spór w panelu Stripe i zanotuj jego powód i termin.",
          "Otwórz zamówienie w quickshop. Zanotuj nick gracza, e-mail kupującego, czas zamówienia i dostarczenia oraz wykonane komendy.",
          "Dodaj dowody, że gracz dostał zakup: logi serwera z komendami, wejście gracza na serwer po zakupie i używanie tego, co kupił.",
          "Dodaj swoje zasady zwrotów i wiadomości wymienione z kupującym.",
          "Napisz krótkie, rzeczowe podsumowanie i wyślij. Stripe przyjmuje tylko jedną odpowiedź, więc dołącz wszystko naraz.",
        ],
      },
      {
        type: "table",
        columns: ["Powód", "Co pomaga"],
        rows: [
          [
            "Oszustwo (Fraudulent)",
            "Dowód, że kupił gracz właściciela karty: ten sam gracz wchodził na serwer przed i po zakupie, używał przedmiotów albo kupował już wcześniej bez problemów. Jeśli płatność potwierdzono przez 3D Secure, Stripe dołączy to za ciebie.",
          ],
          ["Produkt nie dotarł (Product not received)", "Czas dostarczenia i komendy ze strony zamówienia oraz logi serwera, w których widać, że przedmioty dotarły."],
          ["Produkt nie do przyjęcia (Product unacceptable)", "Opis produktu z chwili zakupu i to, co gracz dostał."],
          ["Nierozpoznana płatność (Unrecognized)", "Twój opis na wyciągu, e-mail z potwierdzeniem i dane zamówienia. Często kupujący po prostu nie rozpoznał nazwy."],
          ["Duplikat (Duplicate)", "Dowód, że każda płatność była osobnym zamówieniem, albo zwrot duplikatu."],
          ["Nieprzetworzony zwrot (Credit not processed)", "Twoje zasady zwrotów i powód, dla którego to zamówienie się nie kwalifikowało, albo dowód zwrotu."],
        ],
      },
      { type: "heading", text: "Zapytania" },
      {
        type: "p",
        text: "Niektóre spory zaczynają się od zapytania, czyli prośby o informacje przed obciążeniem zwrotnym. Zawsze na nie odpowiadaj. Zignorowane zapytanie zwykle zamienia się w obciążenie zwrotne, którego nie da się wygrać.",
      },
      { type: "heading", text: "Kiedy zaakceptować" },
      {
        type: "p",
        text: "Jeśli kupujący ma rację albo kwota nie jest warta twojego czasu, zaakceptuj spór. Przegrany spór liczy się tu jako zwrot, a wstrzymane zamówienie nigdy nie zostanie wtedy dostarczone. Zwrot zrobiony, zanim kupujący zgłosi spór, pozwala całkiem uniknąć opłaty za spór.",
      },
    ],
  },
  {
    section: "Poradnik sprzedawcy",
    slug: "minors-and-refunds",
    title: "Niepełnoletni i zwroty",
    summary: "Wielu graczy ma mniej niż 18 lat. Przygotuj się na to.",
    blocks: [
      {
        type: "p",
        text: "Wielu graczy Minecraft to dzieci lub nastolatki, a niektórzy płacą kartą rodzica bez pytania. Gdy rodzic zobaczy obciążenie, często dzwoni do banku, a ty dostajesz spór o oszustwo, który trudno wygrać. Jasne zasady i szybki zwrot kosztują mniej niż przegrany spór.",
      },
      {
        type: "list",
        items: [
          "Spisz zasady zwrotów i pokaż je w sklepie oraz w regulaminie serwera. Napisz, kiedy zwracasz pieniądze, na przykład za płatność bez zgody właściciela karty, za zamówienie, które nigdy nie dotarło, albo za duplikat.",
          "Napisz, że gracze poniżej 18 lat przed zakupem potrzebują zgody rodzica lub opiekuna.",
          "Gdy rodzic powie ci o zakupie, na który się nie zgodził, zwróć pieniądze za zamówienie, a potem usuń przedmioty w grze. Szybki zwrot zwykle zatrzymuje spór.",
          "Na prośby o zwrot odpowiadaj szybko, e-mailem. Wytyczne Mojang wymagają też, żeby kupujący mieli dostęp do historii swoich płatności i zakupów; strona „Zamówienia” znajduje każde zamówienie gracza po nicku.",
          "W niektórych krajach konsumenci mają prawo odstąpić od zakupu online, ze szczególnymi zasadami dla treści cyfrowych dostarczanych od razu. Co obowiązuje, zależy od tego, gdzie jesteś ty i twoi kupujący, więc sprawdź lokalne przepisy konsumenckie.",
        ],
      },
      {
        type: "note",
        text: "„Zwróć zamówienie” na stronie zamówienia zwraca kupującemu całą kwotę, a quickshop oddaje ci swoją prowizję. Nie da się tego cofnąć, a przedmioty już dostarczone zostają w grze, chyba że je usuniesz.",
      },
    ],
  },
  {
    section: "Poradnik sprzedawcy",
    slug: "fraud",
    title: "Oszustwa, Radar i 3D Secure",
    summary: "Trzymaj kradzione karty z dala od sklepu.",
    blocks: [
      {
        type: "p",
        text: "Przedmioty cyfrowe dostarczane w kilka sekund przyciągają kradzione karty. Spór o oszustwo kosztuje cię płatność, przedmioty i opłatę, więc warto zatrzymać oszustwo wcześnie.",
      },
      { type: "heading", text: "Co robi Stripe" },
      {
        type: "list",
        items: [
          "Radar, system Stripe do wykrywania oszustw, sprawdza płatności kartą i blokuje najbardziej ryzykowne. Płatności w quickshop odbywają się bezpośrednio na twoim koncie, więc obowiązują twoje własne ustawienia i reguły Radar.",
          "3D Secure prosi kupującego o potwierdzenie płatności w banku, zwykle w aplikacji bankowej. Płatność używa go, gdy wymaga tego bank albo przepisy, takie jak europejskie silne uwierzytelnianie klienta (SCA), oraz gdy prosi o to Radar.",
          "Gdy płatność potwierdzona przez 3D Secure trafi później do sporu jako oszustwo, strata zwykle przechodzi na bank karty. Stripe nie gwarantuje tego dla żadnej pojedynczej płatności.",
          "Z Radar for Fraud Teams, płatnym dodatkiem Stripe, możesz pisać własne reguły, na przykład wymagać 3D Secure powyżej jakiejś kwoty albo blokować kraje, do których nigdy nie sprzedajesz.",
        ],
      },
      { type: "heading", text: "Oznaki kradzionej karty" },
      {
        type: "list",
        items: [
          "Kilka zamówień z rzędu dla jednego gracza, każde z inną kartą lub innym e-mailem.",
          "Zupełnie nowy gracz, który od razu kupuje najdroższe pakiety.",
          "Wiele drobnych płatności, co może oznaczać, że ktoś testuje karty.",
          "E-mail, który nie ma nic wspólnego z graczem, albo adres jednorazowy.",
        ],
      },
      { type: "heading", text: "Co robić" },
      {
        type: "list",
        items: [
          "Zwróć pieniądze za płatność, którą uważasz za oszustwo, zanim trafi do sporu, i usuń przedmioty. Zwrot kosztuje mniej niż spór.",
          "Przeglądaj płatności oznaczone przez Radar w panelu Stripe.",
          "Banuj graczy, którzy próbują dalej. Zamówienie w sporze, które nie było jeszcze dostarczone, zostaje wstrzymane, dopóki Stripe nie zamknie sporu.",
        ],
      },
    ],
  },
  {
    section: "Poradnik sprzedawcy",
    slug: "minecraft-rules",
    title: "Co mogą sprzedawać serwery Minecraft",
    summary: "Wytyczne Mojang prostymi słowami.",
    blocks: [
      {
        type: "p",
        text: "Jeśli sprzedajesz cokolwiek na serwerze Minecraft, obowiązują cię Minecraft Usage Guidelines firmy Mojang, a to Mojang decyduje, czy dany sposób zarabiania jest z nimi zgodny. To krótkie podsumowanie. Przeczytaj pełne wytyczne na minecraft.net/usage-guidelines, bo co jakiś czas się zmieniają.",
      },
      { type: "heading", text: "Możesz sprzedawać" },
      {
        type: "list",
        items: [
          "Dostęp do serwera, w tej samej cenie dla wszystkich i z takim samym dostępem dla każdego, kto zapłaci.",
          "Kosmetyki, takie jak czapki, zwierzaki, cząsteczki, kolory czatu czy plakietki z nickiem. Nie peleryny ani nic, co wygląda jak peleryna z Minecraft.",
          "Dodatki, które wpływają na rozgrywkę, o ile nie psują gry innym graczom i nie dają przewagi w rywalizacji.",
          "Walutę w grze, jeśli nie da się jej wypłacić, przenieść na inne serwery ani wymienić na prawdziwe pieniądze i nie wygląda jak Minecoins.",
          "Darowizny, o ile darczyńca nie dostaje niczego, czego może używać tylko on. Nagrody dla całego serwera po osiągnięciu celu zbiórki są w porządku.",
        ],
      },
      { type: "heading", text: "Nie możesz" },
      {
        type: "list",
        items: [
          "Sprzedawać przewagi nad innymi graczami, czyli tak zwanego pay-to-win: na przykład mocniejszej broni, zbroi czy zestawów do PvP albo postępu, którego inni nie osiągną bez płacenia.",
          "Sprzedawać peleryn ani niczego, co ma je przypominać.",
          "Sprzedawać niczego nieodpowiedniego dla wszystkich grup wiekowych. Wytyczne wymieniają hazard jako nieodpowiedni, więc dobrze się zastanów, zanim zaczniesz sprzedawać płatne losowe nagrody, takie jak klucze do skrzynek.",
          "Uzależniać dostępu do serwera od posiadania innego produktu lub usługi.",
          "Sprawiać, żeby sklep wyglądał na oficjalny albo powiązany z Mojang lub Microsoft.",
        ],
      },
      { type: "heading", text: "Co musisz pokazać" },
      {
        type: "list",
        items: [
          "Informację w rodzaju „NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” w sklepie, na stronie i w ogłoszeniach. Sklep quickshop pokazuje ją w stopce; dodaj ją też na swoich stronach.",
          "Kto prowadzi serwer i sprzedaje przedmioty oraz jak się z tobą skontaktować w sprawie zakupów. Link do czatu czy forum nie wystarczy, więc podaj e-mail.",
          "Wszystkie treści i ceny, zanim gracz wejdzie na serwer lub się zarejestruje.",
          "Historię płatności i zakupów dla każdego, kto ci zapłacił. Zapewniają to e-maile z potwierdzeniem i twoja strona „Zamówienia”.",
          "Że odpowiadasz za dane i prywatność swoich graczy.",
        ],
      },
    ],
  },
  {
    section: "Poradnik sprzedawcy",
    slug: "taxes",
    title: "Podatki i rola sprzedawcy",
    summary: "To ty jesteś sprzedawcą. Co to oznacza, w ogólnym zarysie.",
    blocks: [
      {
        type: "p",
        text: "quickshop daje ci sklep, płatność i dostarczanie, ale sprzedawcą jesteś ty. Płatności odbywają się na twoim własnym koncie Stripe, kupujący kupują od ciebie, a podatki od twojej sprzedaży są po twojej stronie. quickshop nie dolicza podatku do twoich płatności i niczego za ciebie nie zgłasza ani nie rozlicza.",
      },
      { type: "heading", text: "Sprzedaż jako osoba prywatna" },
      {
        type: "p",
        text: "Wielu właścicieli serwerów zaczyna bez firmy, a Stripe pozwala zarejestrować się jako osoba prywatna. W wielu krajach regularna sprzedaż w celu zarobku jest jednak działalnością gospodarczą, nawet gdy jest niewielka. Może to oznaczać rejestrację, prowadzenie ewidencji, płacenie podatku dochodowego od zarobków albo naliczanie VAT lub podatku od sprzedaży. W niektórych krajach są kwoty, poniżej których część tych obowiązków nie obowiązuje, a przy przedmiotach cyfrowych zasady mogą zależeć od tego, gdzie mieszka kupujący.",
      },
      {
        type: "list",
        items: [
          "Czy regularna sprzedaż czyni cię przedsiębiorcą tam, gdzie mieszkasz, i czy musisz się zarejestrować.",
          "Jak opodatkowane są twoje zarobki i jaką ewidencję musisz prowadzić. Pomagają w tym raporty Stripe i twoja strona „Zamówienia”.",
          "Czy musisz naliczać VAT, GST lub podatek od sprzedaży, od jakiej kwoty i dla których kupujących.",
          "Czy kupujący muszą dostać fakturę lub paragon w określonej formie. „FAKTURY DLA KUPUJĄCYCH” na stronie „Portfel” sprawia, że faktury wystawia za ciebie Stripe.",
          "Jeśli masz mniej niż 18 lat, najpierw porozmawiaj z rodzicem lub opiekunem. To, czy możesz mieć konto Stripe lub prowadzić działalność, zależy od regulaminu Stripe i lokalnego prawa.",
        ],
      },
      {
        type: "note",
        text: "To ogólne informacje, a nie porada prawna ani podatkowa, a przepisy różnią się w zależności od kraju. Zanim zaczniesz sprzedawać, zapytaj w lokalnym urzędzie skarbowym albo u księgowego i zachowaj ich odpowiedź na piśmie.",
      },
    ],
  },

  {
    section: "Konto",
    slug: "plans",
    title: "Plany: Free, Pro i Network",
    summary: "Zacznij za darmo i przejdź wyżej, gdy urośniesz.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Cena miesięcznie", "Za darmo, na zawsze", planPrices("PRO"), planPrices("NETWORK")],
          ["Prowizja platformy od sprzedaży", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Opłaty Stripe za płatności", "Płacisz Stripe", "Płacisz Stripe", "Płacisz Stripe"],
          ["Twoje sklepy", ...planCount("shops", "Bez limitu")],
          ["Serwery na sklep", ...planCount("serversPerShop", "Bez limitu")],
          ["Widoczne produkty na sklep", ...planCount("activeProductsPerShop", "Bez limitu")],
          ["Członkowie zespołu na sklep", ...planSeats("Tylko właściciel", "{n}, z rolami")],
          ["Wykresy sprzedaży", `${ANALYTICS_DAYS.BASIC} dni`, `${ANALYTICS_DAYS.PRO} dni`, `${ANALYTICS_DAYS.NETWORK} dni`],
          ["Produkty, płatność, wydawanie przez plugin, vouchery i kody rabatowe", "Tak", "Tak", "Tak"],
          ["Warianty, pakiety i stany magazynowe", ...planHas("advancedProducts", "Tak", "Nie")],
          ["Planowane promocje i publikacja", ...planHas("scheduledPromotions", "Tak", "Nie")],
          ["Zaawansowane kody rabatowe", ...planHas("advancedCoupons", "Tak", "Nie")],
          ["Motywy premium", ...planHas("premiumThemes", "Tak", "Nie")],
          ...(DOMAINS ? [["Własna domena", DOMAINS_ON_BASIC ? "Tak" : "Nie", "Tak", "Tak"]] : []),
          ["Widżety sklepu i zaawansowany wygląd", ...planHas("advancedAppearance", "Tak", "Nie")],
          ["Ukrycie „Powered by quickshop”", ...planHas("branding", "Tak", "Nie")],
          ["Zaawansowane raporty, eksport CSV i kopia sklepu", ...planHas("exports", "Tak", "Nie")],
          ["Własny CSS", ...planHas("customCss", "Tak", "Nie")],
          ["Role w zespole", ...planHas("advancedRoles", "Tak", "Nie")],
          ["REST API tylko do odczytu", ...planHas("apiAccess", "Tak", "Nie")],
          ["Przegląd wszystkich sklepów i serwerów", ...planHas("networkManagement", "Tak", "Nie")],
          ["Priorytetowe wsparcie", ...planHas("prioritySupport", "Tak", "Nie")],
        ],
      },
      {
        type: "p",
        text: "Bez limitu znaczy bez limitu planu, w ramach uczciwego użytkowania. Widoczne produkty to te, które nie są ukryte, serwer to jeden adres wewnętrzny w trybach serwerów, a do członków zespołu liczą się też oczekujące zaproszenia. Opłaty Stripe za obsługę płatności nie są częścią żadnego planu: Stripe pobiera je z twojego własnego salda Stripe.",
      },
      { type: "heading", text: "Co obejmuje każdy plan" },
      {
        type: "p",
        text: `Free otwiera ${FREE_LIMITS.shops} sklep z ${FREE_LIMITS.serversPerShop} serwerem i do ${FREE_LIMITS.activeProductsPerShop} widocznych produktów. Sprzedajesz rangi, kity i klucze, które wydaje plugin, dajesz kody rabatowe z procentem zniżki, limitem użyć i datą końca, korzystasz ze standardowych motywów, paska ogłoszeń i widżetu społeczności oraz widzisz wykresy sprzedaży z ${ANALYTICS_DAYS.BASIC} dni. Każdy plan ma stronę serwerów i oś czasu wydania przy każdym zamówieniu, od płatności po serwer, który je wykonał. Sklepem zarządzasz tylko ty.`,
      },
      {
        type: "p",
        text: `Pro jest dla rosnących serwerów: do ${PRO_LIMITS.shops} sklepów, ${PRO_LIMITS.serversPerShop} serwerów i ${PRO_LIMITS.activeProductsPerShop} widocznych produktów na sklep, ${PRO_LIMITS.teamMembers} członków zespołu na sklep, wykresy z ${ANALYTICS_DAYS.PRO} dni i prowizja platformy ${PRO_FEE}. Dodaje:`,
      },
      {
        type: "list",
        items: [
          "Warianty i pakiety: VIP na 30, 90 i 365 dni jako opcje jednego produktu, produkty łączone w pakiety i sprzedaż, która kończy się na ustawionym stanie magazynowym.",
          "Planowane promocje i publikację: promocja albo nowy produkt zaczyna się i kończy o wybranej przez ciebie porze.",
          "Zaawansowane kody rabatowe: zniżka o stałą kwotę, data startu, minimalny koszyk, kody tylko na wybrane produkty lub kategorie i limit na gracza.",
          DOMAINS
            ? "Motywy premium, własną domenę, widżety sklepu z celem sprzedaży i ostatnimi zakupami oraz zaawansowane ustawienia wyglądu."
            : "Motywy premium, widżety sklepu z celem sprzedaży i ostatnimi zakupami oraz zaawansowane ustawienia wyglądu.",
          "Zaawansowane raporty, eksport zamówień i sprzedaży do CSV oraz kopię zapasową całego sklepu.",
          "Ustawienia marki, na przykład ukrycie „Powered by quickshop” w sklepie.",
        ],
      },
      {
        type: "p",
        text: `Network jest dla sieci z wieloma serwerami i ekipą: bez prowizji platformy (${NETWORK_FEE}), bez limitu planu na sklepy, serwery i produkty, ${NETWORK_LIMITS.teamMembers} członków zespołu na sklep i wykresy z ${ANALYTICS_DAYS.NETWORK} dni. Obejmuje wszystko z Pro i dodaje:`,
      },
      {
        type: "list",
        items: [
          "Role w zespole, dzięki którym obsługa zajmuje się zamówieniami i wydawaniem bez dostępu do produktów i wypłat.",
          "REST API tylko do odczytu dla twoich własnych narzędzi i paneli.",
          "Własny CSS na dowolnym motywie.",
          "Jeden przegląd wszystkich twoich sklepów i serwerów.",
          "Priorytetowe wsparcie.",
        ],
      },
      {
        type: "p",
        text: "Administrator może też przyznać kontu Pro lub Network, z datą końca albo bez. Strona „Konto” pokazuje wtedy plan jako przyznany i do kiedy; dostajesz wyższy z planu, za który płacisz, i przyznanego, a gdy przyznanie się kończy, znowu obowiązuje plan, za który płacisz.",
      },
      {
        type: "p",
        text: "Za płatny plan płacisz w PLN, EUR lub USD. Płatność podpowiada walutę na podstawie języka przeglądarki, a ty możesz ją zmienić; subskrypcja i jej faktury zostają w tej walucie. Opłaty Stripe za przetwarzanie obowiązują w każdym planie, a uzgodniona z tobą indywidualna prowizja zastępuje stawkę planu.",
      },
      {
        type: "p",
        text: "Płatność, wypłaty, plugin, tryby serwerów, vouchery, MOTD i strona Look działają tak samo w każdym planie. Żaden plan nie usuwa zamówień; historia wykresów ogranicza tylko to, co pokazują wykresy.",
      },
      { type: "heading", text: "Zmiana planu" },
      {
        type: "p",
        text: "Otwórz „Konto”, potem „Zobacz plany” albo „Zarządzaj planem”. Z Free wybór Pro lub Network otwiera płatność Stripe, która prosi o adres rozliczeniowy; nazwa firmy i numer podatkowy są opcjonalne. Plan zmienia się po potwierdzeniu płatności i odnawia co miesiąc, dopóki go nie anulujesz.",
      },
      {
        type: "p",
        text: "Na płatnym planie „Przejdź na Pro” albo „Przejdź na Network” otwiera stronę Stripe, która przed potwierdzeniem pokazuje kwotę proporcjonalną do reszty okresu rozliczeniowego. Subskrypcja zachowuje swoją walutę; żeby płacić w innej, anuluj plan i zacznij nowy, gdy stary się skończy.",
      },
      { type: "p", text: "„Przejdź na Free” otwiera stronę rozliczeń Stripe, gdzie anulujesz plan. Plan działa do końca opłaconego okresu, a strona „Konto” pokazuje, do kiedy." },
      { type: "p", text: "Każda płatność dostaje fakturę, widoczną w „Faktury” na stronie „Konto” z PDF. Zobacz [Faktury i potwierdzenia](#invoices)." },
      {
        type: "p",
        text: `Przejście na mniejszy plan niczego nie usuwa. Sklepy, serwery, produkty i członkowie zespołu ponad nowe limity działają dalej; nie dodasz tylko kolejnych, dopóki jesteś ponad limitem. Po powrocie na Free nowa sprzedaż ma prowizję ${FEE}, dłuższe wykresy sprzedaży się blokują${DOMAINS && !DOMAINS_ON_BASIC ? ", własne domeny przestają otwierać sklep, ale zostają zapisane" : ""}, sklepy z motywem premium przechodzą na domyślny wygląd, a własny CSS przestaje działać. Promocje, które już zaplanowałeś, odbędą się normalnie.`,
      },
      { type: "note", text: "quickshop i quickpay mają wspólne konto, więc jeden plan obejmuje oba." },
    ],
  },
  {
    section: "Konto",
    slug: "api",
    title: "API REST",
    summary: "Czytaj zamówienia, produkty i sprzedaż we własnych narzędziach.",
    blocks: [
      { type: "p", text: "Plan Network zawiera REST API tylko do odczytu dla sklepów, których jesteś właścicielem. Możesz nim zasilić bota na Discordzie, arkusz kalkulacyjny albo własny panel. API nigdy niczego w sklepach nie zmienia." },
      { type: "heading", text: "Klucze API" },
      { type: "p", text: `Otwórz „Konto” w panelu i znajdź „API Network”. Wybierz „Wszystkie twoje sklepy” albo jeden sklep, a potem kliknij „Nowy klucz API”. Klucz zaczyna się od qsa_ i w całości widać go tylko raz, więc od razu go skopiuj. Możesz mieć do ${MAX_API_KEYS} kluczy API, widzisz, kiedy każdy był ostatnio użyty, i możesz unieważnić każdy z nich.` },
      { type: "note", text: "Klucze API i klucze pluginu to osobne rzeczy. Klucz pluginu nigdy nie działa w REST API, a klucz API nigdy nie działa w pluginie. Traktuj klucze API jak hasła." },
      { type: "p", text: "Klucz do sklepu może utworzyć tylko jego właściciel. Sklepy, które tylko pomagasz prowadzić jako członek zespołu, nie są dostępne przez API. Klucz sprawdza twój plan przy każdym zapytaniu: jeśli plan nie obejmuje już dostępu do API, zapytania są odrzucane kodem 403 z code plan_feature, dopóki nie wrócisz na Network. Unieważnić klucz możesz w każdym planie." },
      { type: "heading", text: "Wysyłanie zapytań" },
      { type: "p", text: "Wysyłaj klucz w nagłówku Authorization jako token Bearer. Każda odpowiedź to JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Co zwraca"],
        rows: [
          ["GET /api/v1/shops", "Sklepy, które klucz może czytać, od najstarszych: id, name, currency, created_at."],
          [
            "GET /api/v1/shops/{id}/orders",
            `Zamówienia, od najnowszych. limit (od 1 do ${ORDER_PAGE_MAX}, domyślnie ${ORDER_PAGE_DEFAULT}), cursor (next_cursor z poprzedniej strony) i since (data w formacie ISO 8601 albo sekundy uniksowe; zamówienia utworzone w tej chwili lub później).`,
          ],
          ["GET /api/v1/shops/{id}/products", `Wszystkie produkty, także ukryte, w stałej kolejności. limit (od 1 do ${ORDER_PAGE_MAX}, domyślnie ${ORDER_PAGE_DEFAULT}) i cursor.`],
          [
            "GET /api/v1/shops/{id}/sales",
            `Przychód i liczba zamówień na każdy dzień UTC z ostatnich days dni, łącznie z dzisiejszym, bez zwróconych zamówień. days od 1 do ${PLANS.NETWORK.analyticsDays}, domyślnie 30.`,
          ],
        ],
      },
      { type: "p", text: "Zamówienia i produkty przychodzą stronami jako { \"data\": [...], \"next_cursor\": \"...\" }. Odeślij next_cursor jako cursor, aby dostać następną stronę; gdy jest null, więcej stron nie ma. Sklepy przychodzą jako { \"data\": [...] }, a sprzedaż jako jeden obiekt { \"data\": {...} }. Czasy są w sekundach uniksowych, dni sprzedaży to daty RRRR-MM-DD, a kwoty to zwykłe liczby." },
      {
        type: "list",
        items: [
          "Zamówienie ma pola id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed i created_at. Adresy e-mail kupujących nigdy nie trafiają do API.",
          "Produkt ma pola id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at i updated_at.",
          "Sprzedaż ma pola currency, days, revenue, orders i series, z jednym wpisem { day, revenue, orders } na każdy dzień.",
        ],
      },
      { type: "heading", text: "Błędy i limity" },
      { type: "p", text: "Błąd to JSON z error: true i komunikatem message, a większość błędów ma też pole code." },
      {
        type: "table",
        columns: ["Status", "Znaczenie"],
        rows: [
          ["400", "Parametr jest niepoprawny (code bad_request), na przykład wartość cursor, since albo days. Komunikat mówi który."],
          ["401", "Brak klucza, klucz jest błędny, unieważniony albo nie jest kluczem API (code unauthorized)."],
          ["403", "Twój plan nie obejmuje dostępu do API (code plan_feature)."],
          ["404", "Brak sklepu o tym id dla tego klucza (code not_found): nie jest twój albo klucz dotyczy innego sklepu."],
          ["429", `Za dużo zapytań. Każdy klucz może wysłać ${API_REQUESTS_PER_MINUTE} zapytań na minutę; odczekaj tyle sekund, ile podaje Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Konto",
    slug: "account",
    title: "Twoje konto",
    summary: "Logowanie, klucze, eksport danych i usunięcie konta.",
    blocks: [
      {
        type: "p",
        text: "Logujesz się przez Discord; nie ma hasła. Strona „Konto” zawiera twój plan, faktury za plan, dokumenty z prowizjami i faktury korygujące w „Faktury”, klucze API w „Klucze API”, „Pobierz swoje dane” i „Usuń konto”.",
      },
      { type: "heading", text: "Faktury" },
      {
        type: "p",
        text: "„Faktury” wypisuje twoje najnowsze dokumenty, do 24 faktur i 24 faktur korygujących: faktury za plan z numerem, datą, sumą i statusem („Opłacona”, „Do zapłaty”, „Anulowana” lub „Nieopłacona”), comiesięczne dokumenty w „PROWIZJE PLATFORMY” i pod nimi faktury korygujące, każdy z PDF. „Dane rozliczeniowe” otwiera stronę rozliczeń Stripe, gdzie zmienisz imię i nazwisko lub nazwę, adres, numer podatkowy albo e-mail na kolejnych dokumentach; nazwa firmy i numer podatkowy są opcjonalne. Przycisk pojawia się, gdy masz już profil rozliczeniowy, czyli po pierwszej płatności za plan albo pierwszym dokumencie z prowizjami.",
      },
      { type: "heading", text: "Pobierz swoje dane" },
      {
        type: "p",
        text: "„Wyślij mi moje dane” wysyła na twój e-mail z Discorda plik ze wszystkim, co jest zapisane o twoim koncie w quickshop i quickpay - sklepy, produkty, zamówienia, serwery, strony, sprzedaż i zakupy. Możesz o to poprosić dwa razy na godzinę.",
      },
      { type: "heading", text: "Usunięcie konta" },
      {
        type: "p",
        text: "quickshop i quickpay mają wspólne konto, więc usunięcie zamyka oba i nie da się go cofnąć. Następna strona wypisuje wszystko, co trzeba najpierw rozliczyć, i prosi o wpisanie frazy dla potwierdzenia.",
      },
      {
        type: "list",
        items: [
          "Najpierw usuń swoje sklepy. To trwale usuwa ich zamówienia, więc wcześniej pobierz swoje dane.",
          "Anuluj plan Pro lub Network i poczekaj, aż subskrypcja się skończy.",
          "Sprawy quickpay, takie jak wypłaty z serwerów Discord, subskrypcje stron, otwarte spory i oczekujące wnioski o wypłatę, rozliczasz w quickpay.",
        ],
      },
      {
        type: "p",
        text: "Od razu usuwane są: logowanie przez Discord, wszystkie sesje, klucze API pluginu, twoje członkostwa w sklepach innych osób, zaproszenia wysłane do ciebie oraz twoje imię, e-mail, awatar i nazwa użytkownika Discord. Bez twojego imienia i e-maila zostają: zapisy sprzedaży quickpay, których wymagają przepisy księgowe i zasady obciążeń zwrotnych. Samo konto Stripe nie jest usuwane - zarządzasz nim w Stripe. Ponowne logowanie później tworzy nowe, puste konto.",
      },
    ],
  },
  {
    section: "Konto",
    slug: "legal",
    title: "Regulamin, prywatność i cookies",
    summary: "Dokumenty i wybory, które dotyczą ciebie i twoich kupujących.",
    blocks: [
      {
        type: "p",
        text: "Regulamin, Warunki dla sprzedawców, Umowa powierzenia przetwarzania danych osobowych, Polityka prywatności i Polityka cookies są opublikowane po polsku i po angielsku. Założenie sklepu, połączenie Stripe i zakup planu proszą o akceptację aktualnych wersji, gdy się zmieniły.",
      },
      { type: "p", text: "To ty jesteś sprzedawcą: twoi kupujący kupują od ciebie, a quickshop obsługuje płatność na twoim koncie Stripe. Sklep mówi o tym kupującym obok przycisku płatności." },
      {
        type: "p",
        text: "quickshop używa niezbędnych plików cookie, żeby logowanie działało. Liczenie odwiedzin przez Vercel Analytics włącza się dopiero po kliknięciu „Zgadzam się na analitykę”; „Odrzuć analitykę” zostawia je wyłączone. Wybór zmienisz w każdej chwili przyciskiem „Ustawienia cookies” na stronie Polityki cookies.",
      },
      {
        type: "note",
        text: "quickshop nie jest oficjalnym produktem Minecraft i nie jest zatwierdzony przez Mojang ani Microsoft ani z nimi powiązany. Upewnij się, że to, co sprzedajesz, jest zgodne z EULA Minecraft i wytycznymi Mojang dotyczącymi komercyjnego użycia.",
      },
    ],
  },

  {
    section: "Pomoc",
    slug: "troubleshooting",
    title: "Rozwiązywanie problemów",
    summary: "Częste problemy i co z nimi zrobić.",
    blocks: [
      { type: "heading", text: "Zamówienie stoi jako „Oczekuje”" },
      {
        type: "list",
        items: [
          "Czy serwer działa, a „Ustawienia” sklepu pokazują „Plugin połączony”? Jeśli nie, sprawdź shopId i apiKey i wpisz /quickshop test, a na Velocity /quickshopv test.",
          "Otwórz stronę „Serwery” sklepu: widać na niej każdy serwer, którego plugin odpytuje quickshop, kiedy ostatnio się zgłosił i jakie zamówienia na niego czekają. Strona samego zamówienia pokazuje historię dostawy (wysłane, dostarczone, ponowione lub oznaczone ręcznie), ostatni błąd zgłoszony przez nowszy plugin i, gdy to możliwe, „Ponów dostawę”.",
          "W sieci: czy SERVER zamówienia dokładnie pasuje do serverInternalIp któregoś backendu, z tą samą wielkością liter i portem? Backend dostaje tylko zamówienia dla swojego adresu, więc niezgodność zostawia zamówienie jako „Oczekuje” bez żadnej linii w logu. Zmiana adresu trybu przenosi jego czekające zamówienia, więc ustaw też serverInternalIp na nowy adres.",
          "Czy deliverToOfflinePlayers ma wartość false, a kupujący jest offline? Zamówienie zostanie dostarczone, gdy wejdzie na serwer.",
          "Czy zamówienie jest „Wstrzymane”? Płatność w sporze czeka na Stripe.",
          "Zajrzyj do logu serwera. Plugin raz zapisuje w logu pominięcie zamówienia z niepoprawnym nickiem albo zbyt dużego dla API (wykonaj jego komendy samodzielnie, potem „Oznacz jako wydane”). Zamówienia wstrzymane dla kupujących offline trafiają do logu tylko z debug: true.",
          "Czy strona zamówienia mówi „WYDAJ RĘCZNIE”? Zamówienie obejmuje kilka serwerów i zapisano je, zanim zamówienia zaczęły być dzielone. Wykonaj jego komendy na właściwych serwerach, potem „Oznacz jako wydane”.",
        ],
      },
      { type: "heading", text: "Komunikaty, które widzą gracze" },
      { type: "p", text: "Gracze widzą komunikaty w języku sklepu. Poniżej są w wersji polskiej." },
      {
        type: "table",
        columns: ["Komunikat", "Dlaczego", "Co zrobić"],
        rows: [
          ["Ten sklep nie jest jeszcze otwarty", "Sklep nie ma jeszcze motywu.", "Zainstaluj na nim motyw."],
          ["Ten sklep nie może jeszcze przyjmować płatności", "Stripe nie jest połączony albo nie jest gotowy.", "Dokończ Stripe na stronie „Portfel”."],
          ["Minimalna wartość zamówienia to ...", "Suma po kodach rabatowych jest niższa niż minimum Stripe dla waluty.", "Dodaj przedmioty. Darmowe przedmioty działają przez kod 100% albo voucher."],
          [
            "To zamówienie jest mniejsze niż najmniejsza płatność, jaką ten sklep może przyjąć",
            "Po przeliczeniu na walutę wypłat suma jest niższa niż minimum tej waluty.",
            "Dodaj przedmioty albo ustal ceny sklepu w walucie wypłat.",
          ],
          ["Ten sklep jest zamknięty", "Voucher sklepu, którego właściciel usunął konto albo właśnie je usuwa.", "Nic do zrobienia; sklep nie wydaje już przedmiotów."],
          ["Już niedostępne, usunięto z koszyka", "Produkt został ukryty lub usunięty po wczytaniu strony.", "Nic; resztę można nadal kupić."],
          ["Wpisz nick z gry: od 3 do 16 liter, cyfr lub podkreśleń", "Nick nie jest nazwą z Java Edition.", "Użyj dokładnego nicku z Minecraft."],
          ["Ten kod jest nieprawidłowy / Ten kod został już wykorzystany", "Błędny kod albo brak pozostałych użyć.", "Sprawdź go na stronie „Kody rabatowe”."],
          ["Masz już otwartą płatność z tym kodem", "Użycie jest trzymane dla niedokończonej płatności.", "Dokończ ją albo odczekaj około 30 minut."],
          ["Ten kod vouchera jest nieprawidłowy / Ten voucher został już zrealizowany", "Błędny kod albo użyty wcześniej.", "Sprawdź go na stronie „Vouchery”."],
          ["Nie udało się rozpocząć płatności", "Stripe odrzucił płatność.", "Spróbuj ponownie albo sprawdź swoje konto Stripe."],
          ["Too many requests (zawsze po angielsku)", "Za dużo prób w ciągu minuty.", "Odczekaj minutę."],
        ],
      },
      { type: "heading", text: "Komunikaty, które widzisz ty" },
      {
        type: "table",
        columns: ["Komunikat", "Co zrobić"],
        rows: [
          [
            "„Couldn't connect. Check your shopId and apiKey.” (w grze)",
            "Skopiuj oba jeszcze raz z „Ustawienia”. Usunięty klucz albo klucz sklepu użyty dla innego sklepu też nie zadziała. Jeśli oba są poprawne, quickshop odpowiedział błędem: spróbuj ponownie trochę później.",
          ],
          ["„quickshop is rate limiting this shop right now. Try again in ...” (w grze)", "Ponad 20 testów na minutę dla tego sklepu. Odczekaj tyle, ile podano."],
          ["„Żaden plugin jeszcze się nie połączył”", "Żaden plugin jeszcze nie połączył się z quickshop dla tego sklepu. Sprawdź konfigurację, przeładuj, potem przetestuj."],
          ["„... includes up to ... stores. ... raises the limit.”", "Limit sklepów twojego planu. Twoje sklepy działają dalej; usuń ten, którego już nie potrzebujesz, albo przejdź na większy plan w „Konto”."],
          ["„Nie udało się pobrać dzisiejszego kursu, więc nic nie zostało zmienione”", "Zapisanie nowej waluty wymaga kursu. Spróbuj ponownie za kilka minut."],
          ["„... have an open Stripe dispute / are not delivered yet / are still open”", "Sklepu nie da się jeszcze usunąć. Zobacz [Ustawienia sklepu](#shop-settings)."],
          ["„Ten motyw jest dostępny w planach Pro i Network”", "Motywy premium wymagają Pro lub Network na koncie właściciela sklepu."],
          ["„Tylko właściciel sklepu może zmienić motyw”", "Poproś właściciela, żeby go zainstalował."],
          ["„You can keep at most 10 credentials”", "Usuń nieużywany klucz na stronie „Konto”."],
        ],
      },
      { type: "p", text: "Nic się nie wczytuje? Strona statusu pokazuje, czy działają quickshop, jego API i własne domeny: https://status.kotelek.dev" },
      { type: "p", text: "Dalej nie działa? Zapytaj na Discordzie quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
