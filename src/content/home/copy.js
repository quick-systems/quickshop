// Homepage copy. English and Polish live here; the 17 other store languages live in
// copy-<code>.js next to this file (export default { ... } with exactly the key
// structure of `en`: the same nested keys, the same array lengths, the same
// {placeholders}) and load on their own, the first time a page needs them. A key
// a translation lacks reads in English. The storefront itself speaks the store's
// language (src/lib/storefront-i18n.js); dashboard previews stay in English, as
// the dashboard does. One headline and one short line per block: the visuals
// carry the rest. Every claim here must match the product, and each one is made
// once: the hero names the four basics, the checkout section alone explains
// where the money goes.

// Mojang's required notice, word for word, in every language.
export const MOJANG = "quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.";

// The source every translation follows, key for key.
export const en = {
  nav: {
    themes: "Themes",
    checkout: "Checkout",
    plugin: "Plugin",
    pricing: "Pricing",
    docs: "Docs",
    login: "Log in",
    loginDiscord: "Log in with Discord",
    start: "Start for free",
    dashboard: "Dashboard",
    account: "Your account",
    logout: "Log out",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    mobileNav: "Mobile",
    main: "Main",
    language: "Language",
  },
  hero: {
    title: ["Your server deserves", "a real store."],
    sub: "A webstore for your Minecraft server. Players buy ranks, keys and items, Stripe pays you directly and one plugin delivers in game.",
    primary: "Start for free",
    secondary: "Try the store",
  },
  stage: {
    label: "Live demo store",
    theme: "Theme",
    palette: "Palette",
    device: "Device",
    desktop: "Desktop",
    phone: "Phone",
    language: "Store language",
    pro: "Premium",
    allThemes: "All {count} themes",
    loading: "Loading the store",
    hint: "Scroll through the store, click anything",
    caption: "A real quickshop storefront with a demo catalog. Checkout is off in previews.",
    open: "Open the store",
    close: "Close the store",
    newTab: "Open in a new tab",
  },
  setup: {
    eyebrow: "How it works",
    title: "Four steps to your first sale.",
    steps: [
      { title: "Create a shop", text: "A name, a language and a currency." },
      { title: "Pick a theme", text: "Every theme has its own palettes." },
      { title: "Add products", text: "Art, a price and the command to run." },
      { title: "Go live", text: "Connect Stripe and install the plugin." },
    ],
  },
  themes: {
    eyebrow: "Themes",
    title: "{count} {themes}. All of them live.",
    nouns: ["theme", "themes", "themes"],
    sub: "Open any theme on a working store before you pick it.",
    by: "by {author}",
    pro: "Premium",
    tryLive: "Try it live",
    palettes: ["palette", "palettes", "palettes"],
    showAll: "Show all {count} themes",
    showLess: "Show fewer themes",
  },
  studio: {
    title: "Make it yours.",
    sub: "Every control redraws the real store.",
    label: "Store editor demo",
    tabs: { store: "Your store", editor: "Look" },
    name: "Store name",
    logo: "Logo",
    upload: "Upload",
    announcement: "Announcement",
    address: "Server address",
    theme: "Theme",
    palette: "Palette",
    domain: "Your own domain",
    domainNote: "Pro and Network",
    accent: "Accent colour",
    cards: "Cards",
    buttons: "Buttons",
    header: "Hero",
    columns: "Columns",
    reset: "Reset",
    local: "Nothing is saved.",
    device: "Preview device",
    desktop: "Desktop",
    phone: "Phone",
    editorNote: "Every shop can change these on its Look page. The theme editor adds fonts, corners, components and custom CSS.",
    editorLink: "How Look works",
    options: {
      solid: "Solid",
      glass: "Glass",
      outline: "Outline",
      flat: "Flat",
      rounded: "Rounded",
      pill: "Pill",
      square: "Square",
      gradient: "Glow",
      banner: "Banner",
      minimal: "Minimal",
      poster: "Poster",
    },
    defaults: { name: "Blockhaven Network", announcement: "Summer season is live", address: "play.example.net" },
  },
  checkout: {
    eyebrow: "Checkout",
    title: "What your players see.",
    sub: "Fill a cart and pay. Nothing is charged.",
    products: "Demo products",
    add: "Add {product} to the cart, {price}",
    limitReached: "{product}: order limit reached",
    sale: "Sale",
    limit: "Up to {n} per order",
    runs: "runs after payment",
    remove: "Remove",
    importNote: "Moving from another platform? Import your catalog; products arrive hidden until you check them.",
    simBadge: "Simulation",
    simulated: "A simulation: nothing is charged and no card details are asked for.",
    steps: ["Cart", "Stripe Checkout", "Delivered"],
    server: "On your server",
    username: "Minecraft username",
    usernameHelp: "3 to 16 letters, digits or _",
    promo: "Promo code",
    optional: "optional",
    promoHint: "This demo knows one code: {code}",
    continue: "Continue to payment",
    back: "Back",
    email: "Email",
    method: "Payment method",
    card: "Card",
    cardShown: "Visa ending 4242",
    pay: "Pay {amount}",
    paying: "Processing…",
    paid: "Payment complete",
    total: "Total",
    stripeNote: "Players see the methods your Stripe account offers for their country and currency.",
    chat: "{player} just bought {product}",
    console: "Server console",
    again: "Run it again",
    empty: "Your cart is empty.",
    addSample: "Add {product}",
  },
  money: {
    title: "From checkout to payout.",
    steps: [
      { title: "Stripe Checkout", text: "The player pays on Stripe." },
      { title: "Your Stripe account", text: "A direct charge: you are the merchant of record. quickshop never holds your money." },
      { title: "Your server", text: "The plugin claims each paid order and runs its commands on the server it belongs to." },
      { title: "Your bank", text: "Stripe pays out on the schedule you set." },
    ],
    fee: "Platform fee by plan: {fees}. Stripe's processing fees are separate.",
  },
  plugin: {
    eyebrow: "Plugin",
    title: "One plugin. Your whole network.",
    sub: "One JAR for Spigot and Paper 1.8.8 and newer, Folia 1.20.1 and newer, and Velocity.",
    shop: "quickshop",
    orders: "Paid orders",
    proxy: "Proxy",
    proxies: "Velocity · BungeeCord · Waterfall",
    backends: ["Lobby", "SkyBlock", "BedWars"],
    jar: "quickshop.jar",
    order: "MVP rank · Steve",
    facts: [
      "On BungeeCord and Waterfall it runs on the backend servers.",
      "On Velocity it can also run on the proxy, for proxy commands.",
      "Server modes send each order to its backend.",
    ],
  },
  pricing: {
    eyebrow: "Pricing",
    title: "Start free. Grow into more.",
    sub: "One plan covers quickshop and quickpay. Every plan sells, delivers and pays out the same way.",
    currency: "Currency",
    perMonth: "/ month",
    noCard: "No card needed",
    billed: "Billed monthly",
    fee: "platform fee per sale",
    growing: "For growing servers",
    tagline: {
      BASIC: "Everything you need to open your first store.",
      PRO: "More stores, a lower fee and the tools to run sales.",
      NETWORK: "No platform fee, for networks with many servers and staff.",
    },
    limits: {
      stores: ["{n} store", "{n} stores", "{n} stores"],
      servers: ["{n} server per store", "{n} servers per store", "{n} servers per store"],
      products: ["{n} visible product per store", "{n} visible products per store", "{n} visible products per store"],
      members: ["{n} team member per store", "{n} team members per store", "{n} team members per store"],
      ownerOnly: "Just you, no team seats",
      unlimited: "Unlimited stores, servers and products",
      charts: "{n} days of sales charts",
    },
    unlocksTitle: { BASIC: "Includes", PRO: "Everything in Free, plus", NETWORK: "Everything in Pro, plus" },
    unlocks: {
      BASIC: [
        "Ranks, kits and keys delivered by the plugin",
        "Discount codes with a usage limit and an end date",
        "Standard themes, an announcement bar and a community widget",
      ],
      PRO: [
        "Sell VIP in 30, 90 and 365-day options with variants",
        "Run a weekend sale that starts and ends on its own",
        "Premium themes, your own domain and live store widgets",
        "Reports, CSV exports and a full store backup",
      ],
      NETWORK: [
        "Hand support duty to staff with roles",
        "See every store and server in one overview",
        "Connect your own tools to a read-only API",
        "Custom CSS and priority support",
      ],
    },
    cta: { BASIC: "Start for free", PRO: "Start with Pro", NETWORK: "Start with Network" },
    stripe: "Stripe's processing fees are separate and paid to Stripe.",
    renews: "Renews monthly. Cancel anytime from your dashboard.",
    compare: {
      title: "Compare every feature",
      show: "Compare all features",
      hide: "Hide the comparison",
      caption: "Free, Pro and Network compared",
      feature: "Feature",
      included: "Included",
      notIncluded: "Not included",
      unlimited: "Unlimited",
      ownerOnly: "Owner only",
      days: "{n} days",
      paidToStripe: "Paid to Stripe",
      groups: {
        selling: "Selling",
        design: "Store design",
        growth: "Growth tools",
        team: "Team and network",
        support: "Support",
        fees: "Fees",
      },
      rows: {
        stores: "Stores you own",
        servers: "Servers per store",
        products: "Visible products per store",
        checkout: "Products, checkout and plugin delivery",
        codes: "Discount codes: percent off, usage limit, end date",
        variants: "Variants, bundles and stock",
        scheduled: "Scheduled sales and publishing",
        advancedCodes: "Advanced codes: fixed amount, start date, minimum cart, product and per-player limits",
        themes: "Standard themes",
        announcement: "Announcement bar and community widget",
        premiumThemes: "Premium themes",
        domain: "Custom domain",
        widgets: "Sales goal and recent purchases widgets, advanced appearance",
        branding: "Hide \"Powered by quickshop\"",
        css: "Custom CSS",
        charts: "Sales chart history",
        reports: "Advanced reports",
        exports: "CSV exports and store backup",
        api: "Read-only REST API",
        members: "Team members per store",
        roles: "Team roles",
        network: "One overview of all stores and servers",
        docs: "Documentation and support",
        priority: "Priority support",
        price: "Monthly price",
        fee: "Platform fee per sale",
        stripe: "Stripe processing fees",
      },
      fairUse: "Unlimited means no plan limit, under fair use. A limit only stops adding more: nothing you already have is removed.",
    },
    note: "Chart history limits charts only; no plan deletes orders. Paid plans renew monthly until you cancel, and you can switch or cancel at any time.",
  },
  quickpay: {
    eyebrow: "Quick Systems",
    title: "Selling on Discord too?",
    sub: "quickpay sells Discord roles and website payments, with the same sign-in and Stripe account.",
    shop: { name: "quickshop", text: "Minecraft webstores", here: "You are here" },
    pay: { name: "quickpay", text: "Discord and web payments", visit: "Visit quickpay" },
    layer: "Your Stripe account",
  },
  cta: {
    title: ["Your store could be", "live tonight."],
    sub: "Free to open. No card needed.",
    primary: "Start for free",
    secondary: "Read the docs",
  },
  footer: {
    tagline: "Webstores for Minecraft servers.",
    status: "Service status",
    product: "Product",
    resources: "Resources",
    legal: "Legal",
    links: {
      store: "Live store",
      themes: "Themes",
      checkout: "Checkout",
      pricing: "Pricing",
      dashboard: "Dashboard",
      docs: "Documentation",
      status: "Status",
      quickpay: "quickpay",
    },
    mojang: MOJANG,
  },
};

const pl = {
  nav: {
    themes: "Motywy",
    checkout: "Płatność",
    plugin: "Plugin",
    pricing: "Cennik",
    docs: "Dokumentacja",
    login: "Zaloguj się",
    loginDiscord: "Zaloguj się przez Discord",
    start: "Zacznij za darmo",
    dashboard: "Panel",
    account: "Twoje konto",
    logout: "Wyloguj się",
    menuOpen: "Otwórz menu",
    menuClose: "Zamknij menu",
    mobileNav: "Menu mobilne",
    main: "Główna",
    language: "Język",
  },
  hero: {
    title: ["Twój serwer zasługuje", "na prawdziwy sklep."],
    sub: "Sklep internetowy dla twojego serwera Minecraft. Gracze kupują rangi, klucze i przedmioty, Stripe płaci bezpośrednio tobie, a jeden plugin wydaje zakupy w grze.",
    primary: "Zacznij za darmo",
    secondary: "Wypróbuj sklep",
  },
  stage: {
    label: "Sklep demo na żywo",
    theme: "Motyw",
    palette: "Paleta",
    device: "Urządzenie",
    desktop: "Komputer",
    phone: "Telefon",
    language: "Język sklepu",
    pro: "Premium",
    allThemes: "Wszystkie motywy ({count})",
    loading: "Wczytywanie sklepu",
    hint: "Przewijaj sklep, klikaj śmiało",
    caption: "Prawdziwy sklep quickshop z katalogiem demo. W podglądzie płatność jest wyłączona.",
    open: "Otwórz sklep",
    close: "Zamknij sklep",
    newTab: "Otwórz w nowej karcie",
  },
  setup: {
    eyebrow: "Jak to działa",
    title: "Cztery kroki do pierwszej sprzedaży.",
    steps: [
      { title: "Załóż sklep", text: "Nazwa, język i waluta." },
      { title: "Wybierz motyw", text: "Każdy motyw ma własne palety." },
      { title: "Dodaj produkty", text: "Grafika, cena i komenda do wykonania." },
      { title: "Zacznij sprzedawać", text: "Połącz Stripe i zainstaluj plugin." },
    ],
  },
  themes: {
    eyebrow: "Motywy",
    title: "{count} {themes}. Każdy na żywo.",
    nouns: ["motyw", "motywy", "motywów"],
    sub: "Otwórz dowolny motyw w działającym sklepie, zanim go wybierzesz.",
    by: "autor: {author}",
    pro: "Premium",
    tryLive: "Wypróbuj na żywo",
    palettes: ["paleta", "palety", "palet"],
    showAll: "Pokaż wszystkie motywy ({count})",
    showLess: "Pokaż mniej motywów",
  },
  studio: {
    title: "Dopasuj go do siebie.",
    sub: "Każda kontrolka od razu przerysowuje prawdziwy sklep.",
    label: "Demo edytora sklepu",
    tabs: { store: "Twój sklep", editor: "Wygląd" },
    name: "Nazwa sklepu",
    logo: "Logo",
    upload: "Wgraj",
    announcement: "Ogłoszenie",
    address: "Adres serwera",
    theme: "Motyw",
    palette: "Paleta",
    domain: "Własna domena",
    domainNote: "Pro i Network",
    accent: "Kolor akcentu",
    cards: "Karty",
    buttons: "Przyciski",
    header: "Sekcja powitalna",
    columns: "Kolumny",
    reset: "Przywróć",
    local: "Nic nie jest zapisywane.",
    device: "Urządzenie podglądu",
    desktop: "Komputer",
    phone: "Telefon",
    editorNote: "Każdy sklep zmieni to na stronie Look w panelu. Edytor motywów dodaje czcionki, zaokrąglenia, komponenty i własny CSS.",
    editorLink: "Jak działa strona Look",
    options: {
      solid: "Pełne",
      glass: "Szkło",
      outline: "Obrys",
      flat: "Płaskie",
      rounded: "Zaokrąglone",
      pill: "Pigułka",
      square: "Kwadratowe",
      gradient: "Poświata",
      banner: "Baner",
      minimal: "Minimalny",
      poster: "Plakat",
    },
    defaults: { name: "Blockhaven Network", announcement: "Sezon letni wystartował", address: "play.example.net" },
  },
  checkout: {
    eyebrow: "Płatność",
    title: "Tak kupują twoi gracze.",
    sub: "Dodaj coś do koszyka i zapłać. Nic nie jest pobierane.",
    products: "Produkty demo",
    add: "Dodaj do koszyka: {product}, {price}",
    limitReached: "{product}: limit na zamówienie osiągnięty",
    sale: "Promocja",
    limit: "Maks. {n} na zamówienie",
    runs: "wykonuje się po płatności",
    remove: "Usuń",
    importNote: "Przenosisz się z innej platformy? Zaimportuj katalog; produkty trafiają ukryte, dopóki ich nie sprawdzisz.",
    simBadge: "Symulacja",
    simulated: "To symulacja: nic nie jest pobierane, nikt nie prosi o dane karty.",
    steps: ["Koszyk", "Stripe Checkout", "Wydano"],
    server: "Na twoim serwerze",
    username: "Nick w Minecraft",
    usernameHelp: "Od 3 do 16 liter, cyfr lub _",
    promo: "Kod rabatowy",
    optional: "opcjonalnie",
    promoHint: "To demo zna jeden kod: {code}",
    continue: "Przejdź do płatności",
    back: "Wstecz",
    email: "E-mail",
    method: "Metoda płatności",
    card: "Karta",
    cardShown: "Visa kończąca się na 4242",
    pay: "Zapłać {amount}",
    paying: "Przetwarzanie…",
    paid: "Płatność zakończona",
    total: "Razem",
    stripeNote: "Gracze widzą metody, które twoje konto Stripe oferuje dla ich kraju i waluty.",
    chat: "{player} kupił(a) {product}",
    console: "Konsola serwera",
    again: "Jeszcze raz",
    empty: "Koszyk jest pusty.",
    addSample: "Dodaj {product}",
  },
  money: {
    title: "Od zakupu do wypłaty.",
    steps: [
      { title: "Stripe Checkout", text: "Gracz płaci przez Stripe." },
      { title: "Twoje konto Stripe", text: "Płatność trafia bezpośrednio na twoje konto: to ty jesteś sprzedawcą. quickshop nigdy nie przechowuje twoich pieniędzy." },
      { title: "Twój serwer", text: "Plugin odbiera każde opłacone zamówienie i wykonuje jego komendy na serwerze, do którego należy." },
      { title: "Twój bank", text: "Stripe wypłaca według ustawionego przez ciebie harmonogramu." },
    ],
    fee: "Prowizja platformy zależy od planu: {fees}. Opłaty Stripe za przetwarzanie są osobno.",
  },
  plugin: {
    eyebrow: "Plugin",
    title: "Jeden plugin. Cała sieć.",
    sub: "Jeden plik JAR dla Spigot i Paper od 1.8.8, Folia od 1.20.1 oraz Velocity.",
    shop: "quickshop",
    orders: "Opłacone zamówienia",
    proxy: "Proxy",
    proxies: "Velocity · BungeeCord · Waterfall",
    backends: ["Lobby", "SkyBlock", "BedWars"],
    jar: "quickshop.jar",
    order: "Ranga MVP · Steve",
    facts: [
      "Przy BungeeCord i Waterfall plugin działa na serwerach backend.",
      "Na Velocity może też działać na proxy, dla komend proxy.",
      "Tryby serwerów kierują każde zamówienie do jego serwera.",
    ],
  },
  pricing: {
    eyebrow: "Cennik",
    title: "Zacznij za darmo. Rozwijaj się dalej.",
    sub: "Jeden plan obejmuje quickshop i quickpay. W każdym planie sprzedajesz, wydajesz zakupy i dostajesz wypłaty tak samo.",
    currency: "Waluta",
    perMonth: "/ mies.",
    noCard: "Bez karty",
    billed: "Płatne co miesiąc",
    fee: "prowizji platformy od sprzedaży",
    growing: "Dla rosnących serwerów",
    tagline: {
      BASIC: "Wszystko, czego potrzebujesz do pierwszego sklepu.",
      PRO: "Więcej sklepów, niższa prowizja i narzędzia do promocji.",
      NETWORK: "Bez prowizji platformy, dla sieci z wieloma serwerami i ekipą.",
    },
    limits: {
      stores: ["{n} sklep", "{n} sklepy", "{n} sklepów"],
      servers: ["{n} serwer na sklep", "{n} serwery na sklep", "{n} serwerów na sklep"],
      products: ["{n} widoczny produkt na sklep", "{n} widoczne produkty na sklep", "{n} widocznych produktów na sklep"],
      members: ["{n} osoba w zespole na sklep", "{n} osoby w zespole na sklep", "{n} osób w zespole na sklep"],
      ownerOnly: "Tylko ty, bez miejsc dla zespołu",
      unlimited: "Bez limitu sklepów, serwerów i produktów",
      charts: "Wykresy sprzedaży z {n} dni",
    },
    unlocksTitle: { BASIC: "W planie", PRO: "Wszystko z Free, a do tego", NETWORK: "Wszystko z Pro, a do tego" },
    unlocks: {
      BASIC: [
        "Rangi, kity i klucze wydawane przez plugin",
        "Kody rabatowe z limitem użyć i datą końca",
        "Standardowe motywy, pasek ogłoszeń i widżet społeczności",
      ],
      PRO: [
        "VIP na 30, 90 i 365 dni jako warianty jednego produktu",
        "Weekendowa promocja, która sama się zaczyna i kończy",
        "Motywy premium, własna domena i widżety sklepu na żywo",
        "Raporty, eksport CSV i pełna kopia sklepu",
      ],
      NETWORK: [
        "Obsługę graczy przekażesz ekipie z rolami",
        "Wszystkie sklepy i serwery w jednym przeglądzie",
        "Własne narzędzia podłączysz do API tylko do odczytu",
        "Własny CSS i priorytetowe wsparcie",
      ],
    },
    cta: { BASIC: "Zacznij za darmo", PRO: "Zacznij z Pro", NETWORK: "Zacznij z Network" },
    stripe: "Opłaty Stripe za obsługę płatności są osobne i trafiają do Stripe.",
    renews: "Odnawia się co miesiąc. Anulujesz w każdej chwili w panelu.",
    compare: {
      title: "Porównanie wszystkich funkcji",
      show: "Porównaj wszystkie funkcje",
      hide: "Ukryj porównanie",
      caption: "Porównanie planów Free, Pro i Network",
      feature: "Funkcja",
      included: "W planie",
      notIncluded: "Poza planem",
      unlimited: "Bez limitu",
      ownerOnly: "Tylko właściciel",
      days: "{n} dni",
      paidToStripe: "Płacisz Stripe",
      groups: {
        selling: "Sprzedaż",
        design: "Wygląd sklepu",
        growth: "Narzędzia rozwoju",
        team: "Zespół i sieć",
        support: "Wsparcie",
        fees: "Opłaty",
      },
      rows: {
        stores: "Twoje sklepy",
        servers: "Serwery na sklep",
        products: "Widoczne produkty na sklep",
        checkout: "Produkty, płatność i wydawanie przez plugin",
        codes: "Kody rabatowe: procent, limit użyć, data końca",
        variants: "Warianty, pakiety i stany magazynowe",
        scheduled: "Planowane promocje i publikacja",
        advancedCodes: "Zaawansowane kody: kwota, data startu, minimalny koszyk, limity produktów i na gracza",
        themes: "Standardowe motywy",
        announcement: "Pasek ogłoszeń i widżet społeczności",
        premiumThemes: "Motywy premium",
        domain: "Własna domena",
        widgets: "Widżety celu sprzedaży i ostatnich zakupów, zaawansowany wygląd",
        branding: "Ukrycie \"Powered by quickshop\"",
        css: "Własny CSS",
        charts: "Historia wykresów sprzedaży",
        reports: "Zaawansowane raporty",
        exports: "Eksport CSV i kopia sklepu",
        api: "REST API tylko do odczytu",
        members: "Osoby w zespole na sklep",
        roles: "Role w zespole",
        network: "Jeden przegląd wszystkich sklepów i serwerów",
        docs: "Dokumentacja i wsparcie",
        priority: "Priorytetowe wsparcie",
        price: "Cena miesięcznie",
        fee: "Prowizja platformy od sprzedaży",
        stripe: "Opłaty Stripe za płatności",
      },
      fairUse: "Bez limitu znaczy bez limitu planu, w ramach uczciwego użytkowania. Limit blokuje tylko dodawanie kolejnych: nic, co już masz, nie znika.",
    },
    note: "Historia dotyczy tylko wykresów; żaden plan nie usuwa zamówień. Płatne plany odnawiają się co miesiąc, dopóki ich nie anulujesz, a zmienić lub anulować możesz je w każdej chwili.",
  },
  quickpay: {
    eyebrow: "Quick Systems",
    title: "Sprzedajesz też na Discordzie?",
    sub: "quickpay sprzedaje role na Discordzie i płatności na stronach, z tym samym logowaniem i kontem Stripe.",
    shop: { name: "quickshop", text: "Sklepy dla Minecrafta", here: "Jesteś tutaj" },
    pay: { name: "quickpay", text: "Płatności na Discordzie i w sieci", visit: "Odwiedź quickpay" },
    layer: "Twoje konto Stripe",
  },
  cta: {
    title: ["Twój sklep może działać", "jeszcze dziś."],
    sub: "Otwarcie nic nie kosztuje. Bez karty.",
    primary: "Zacznij za darmo",
    secondary: "Przeczytaj dokumentację",
  },
  footer: {
    tagline: "Sklepy dla serwerów Minecraft.",
    status: "Status usług",
    product: "Produkt",
    resources: "Zasoby",
    legal: "Dokumenty",
    links: {
      store: "Sklep na żywo",
      themes: "Motywy",
      checkout: "Płatność",
      pricing: "Cennik",
      dashboard: "Panel",
      docs: "Dokumentacja",
      status: "Status",
      quickpay: "quickpay",
    },
    mojang: MOJANG,
  },
};

// The languages whose copy lives in its own file (every store language but English and Polish).
export const HOME_COPY_FILE_LANGS = Object.freeze(["de", "fr", "es", "it", "pt", "nl", "sv", "nb", "da", "fi", "cs", "sk", "hu", "ro", "tr", "uk", "ja"]);

// Each language loads on its own. The code is checked against the list above before it reaches the path, and a
// file that does not exist yet rejects, which reads as English.
const LOADERS = Object.freeze(
  Object.fromEntries(HOME_COPY_FILE_LANGS.map((code) => [code, () => import(`./copy-${code}.js`).then((module) => module.default)])),
);

const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * The English copy with a translation laid over it: every key and array item of `en` is kept, a translated value
 * replaces it only when it has the same shape (an object for an object, an array of the same length for an array,
 * a non-empty string for a string), and keys `en` does not have are dropped. A missing key never renders undefined.
 */
export function overEnglish(base, over) {
  if (Array.isArray(base)) return Array.isArray(over) && over.length === base.length ? base.map((item, index) => overEnglish(item, over[index])) : base;
  if (isPlainObject(base)) {
    const source = isPlainObject(over) ? over : {};
    return Object.fromEntries(Object.keys(base).map((key) => [key, overEnglish(base[key], source[key])]));
  }
  if (typeof base === "string") return typeof over === "string" && over.trim() ? over : base;
  return typeof over === typeof base ? over : base;
}

function complete(translation) {
  const copy = overEnglish(en, translation);
  // Mojang's notice is quoted in English in every language.
  copy.footer.mojang = MOJANG;
  return copy;
}

const loaded = new Map([
  ["en", Promise.resolve(en)],
  ["pl", Promise.resolve(complete(pl))],
]);

async function loadCopy(lang) {
  try {
    return complete(await LOADERS[lang]());
  } catch {
    // Not translated yet (or the file failed to load): the page reads in English rather than failing, and the
    // next page tries again.
    loaded.delete(lang);
    return en;
  }
}

/** The homepage copy in a language (a promise), English for any language without its own file. */
export function homeCopy(lang) {
  if (!loaded.has(lang)) {
    if (!Object.hasOwn(LOADERS, lang)) return loaded.get("en");
    loaded.set(lang, loadCopy(lang));
  }
  return loaded.get(lang);
}

const pluralRules = new Map();

function pluralRulesFor(lang) {
  if (!pluralRules.has(lang)) {
    let rules;
    try {
      rules = new Intl.PluralRules(lang);
    } catch {
      rules = new Intl.PluralRules("en");
    }
    pluralRules.set(lang, rules);
  }
  return pluralRules.get(lang);
}

/**
 * The form of a noun for a count in a language. Every form list is [one, few, many]: the language's "one" form
 * takes the first item, "few" the second (Polish 2-4, Czech 2-4, Romanian 0 and 2-19) and every other form (many,
 * other) the third. A language without a "few" form repeats the third item in the second place.
 */
export function plural(count, [one, few, many], lang = "en") {
  const n = Math.abs(Number(count)) || 0;
  const form = pluralRulesFor(String(lang || "en")).select(n);
  if (form === "one") return one;
  if (form === "few") return few;
  return many;
}

/** Fills {name} placeholders. */
export function fill(text, vars = {}) {
  return String(text).replace(/\{(\w+)\}/g, (match, name) => (vars[name] ?? match).toString());
}
