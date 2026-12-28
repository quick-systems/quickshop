// German documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the German versions show them.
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

export const CURRENCY_NAMES_DE = Object.freeze({
  PLN: "Polnischer Zloty",
  EUR: "Euro",
  USD: "US-Dollar",
  GBP: "Britisches Pfund",
  CAD: "Kanadischer Dollar",
  AUD: "Australischer Dollar",
  CHF: "Schweizer Franken",
  SEK: "Schwedische Krone",
  NOK: "Norwegische Krone",
  DKK: "Dänische Krone",
  CZK: "Tschechische Krone",
  BRL: "Brasilianischer Real",
  JPY: "Japanischer Yen",
});

export const LANGUAGE_NAMES_DE = Object.freeze({
  en: "Englisch",
  pl: "Polnisch",
  de: "Deutsch",
  fr: "Französisch",
  es: "Spanisch",
  it: "Italienisch",
  pt: "Portugiesisch (Brasilien)",
  nl: "Niederländisch",
  sv: "Schwedisch",
  nb: "Norwegisch",
  da: "Dänisch",
  fi: "Finnisch",
  cs: "Tschechisch",
  sk: "Slowakisch",
  hu: "Ungarisch",
  ro: "Rumänisch",
  tr: "Türkisch",
  uk: "Ukrainisch",
  ja: "Japanisch",
});

export const VARIABLE_DESCRIPTIONS_DE = Object.freeze({
  player: "Minecraft-Name des Käufers",
  product: "Name dieses Produkts",
  price: "Preis eines Stücks in deinem Shop, vor Rabattcodes",
  currency: "Währungscode deines Shops",
  shop: "Name deines Shops",
  order_id: "Bestell-ID, hilfreich in Logs und beim Support für Käufer",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Keine" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_DE[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_DE[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("de-DE");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("de-DE")} bis ${max.toLocaleString("de-DE")}`];
});

const CUSTOM_DOMAIN = {
  section: "Verkauf",
  slug: "custom-domain",
  title: "Eigene Domain",
  summary: "Öffne deinen Shop unter einer eigenen Domain, zum Beispiel shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Dein Shop kann unter einer Domain laufen, die dir gehört, zum Beispiel shop.example.com, statt unter dem quickshop-Link. Zahlung, Plugin und Auslieferung funktionieren genauso: Nach der Zahlung bei Stripe kehren Käufer auf deine Domain zurück, und der quickshop-Link funktioniert weiterhin.",
    },
    { type: "heading", text: "Einrichtung" },
    {
      type: "steps",
      items: [
        "Öffne die „Einstellungen“ deines Shops, such „Eigene Domain“, gib die Domain ein und klicke auf „Domain hinzufügen“. Das Dashboard zeigt dir, wo du das DNS dieser Domain verwaltest, zum Beispiel bei Cloudflare.",
        DOMAIN_CONNECT
          ? "Wenn das Dashboard „Mit Cloudflare verbinden“ anbietet, klicke darauf, melde dich bei Bedarf bei Cloudflare an und bestätige die Änderung. Cloudflare legt beide Einträge mit der Einstellung „DNS only“ an und schickt dich zurück zu den „Einstellungen“, wo sich das DNS von selbst prüft. Andernfalls, oder wenn du es lieber selbst machst, klicke auf „Einträge von Hand hinzufügen“."
          : "Melde dich dort an, wo du das DNS dieser Domain verwaltest (bei deinem Registrar, Cloudflare, OVH und so weiter).",
        `${DOMAIN_CONNECT ? "Um die Einträge von Hand anzulegen, erstelle" : "Erstelle"} jeden davon genau so, wie er in der Tabelle im Dashboard steht: Typ, Name, Wert und, bei Cloudflare, „Proxy status“ auf „DNS only“.`,
        "Warte ein paar Minuten und klicke auf „DNS prüfen“. Bestehen beide Prüfungen, hat die Domain den Status „Live“.",
        "Öffne die Domain. Der erste Besuch kann ein paar Sekunden dauern, weil dabei das HTTPS-Zertifikat ausgestellt wird.",
      ],
    },
    { type: "heading", text: "DNS-Einträge" },
    {
      type: "table",
      columns: ["Deine Domain", "Eintrag", "Wert", "Proxy"],
      rows: [
        ["Subdomain, z. B. shop.example.com", "CNAME mit dem Namen shop", PROXY_HOST, "DNS only"],
        ["Hauptdomain, z. B. example.com", "A-Eintrag mit dem Namen @", "IP-Adresse aus dem Dashboard", "DNS only"],
        ["Jede", "TXT mit dem Namen _quickshop.shop (oder _quickshop für die Hauptdomain)", "quickshop-verify= und der Code aus dem Dashboard", "Kein Proxy"],
      ],
    },
    {
      type: "p",
      text: "Der TXT-Eintrag bestätigt, dass die Domain dir gehört, und bindet sie an diesen Shop, damit niemand sonst sie verbinden kann. Lösche ihn nicht. Die Namen gibst du relativ zu deiner Domain an, wie es die meisten DNS-Anbieter verlangen: shop, @ oder _quickshop.shop. Verlangt dein Anbieter den vollen Namen, zum Beispiel _quickshop.shop.example.com, nimm den grauen Namen, den das Dashboard unter jedem Eintrag zeigt.",
    },
    {
      type: "note",
      text: "Bei Cloudflare muss der CNAME- oder A-Eintrag auf „DNS only“ stehen (graue Wolke), niemals auf „Proxied“ (orange Wolke). Die orange Wolke versteckt die quickshop-Adresse, daher besteht „DNS prüfen“ nicht, und die Domain bekommt kein HTTPS-Zertifikat. Das Dashboard schreibt „DNS only“ bei jedem Eintrag, der einen Proxy-Schalter hat.",
    },
    {
      type: "note",
      text: `Eine Subdomain ist am einfachsten. Bei den meisten Anbietern darf eine Hauptdomain keinen CNAME-Eintrag haben, deshalb nutzt sie einen A-Eintrag. ALIAS, ANAME oder CNAME-Flattening auf der Hauptdomain, das auf ${PROXY_HOST} zeigt, funktionieren ebenfalls. Ein Shop kann deine Domain (example.com) oder eine Subdomain davon (shop.example.com) nutzen, keine tiefere wie a.shop.example.com.`,
    },
    { type: "heading", text: "Wie lange es dauert" },
    {
      type: "p",
      text: "Die meisten Anbieter veröffentlichen neue Einträge innerhalb weniger Minuten, manche brauchen einige Stunden, in seltenen Fällen dauert es bis zu 48 Stunden. „DNS prüfen“ prüft die Einträge jedes Mal neu. Besteht eine Prüfung noch nicht, klicke später erneut darauf. Ein geänderter Eintrag kann so lange im Cache bleiben, wie seine alte TTL war, deshalb hilft während der Einrichtung eine TTL von 300 Sekunden.",
    },
    { type: "heading", text: "Tarife und Team" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Die eigene Domain funktioniert in jedem Tarif."
        : "Die eigene Domain gibt es in den Tarifen Pro und Network. Wechselt der Shop-Inhaber zurück zu Free, öffnet die Domain den Shop nicht mehr, bleibt aber gespeichert und funktioniert wieder, sobald der Inhaber Pro oder Network hat.",
    },
    { type: "p", text: "Nur der Shop-Inhaber kann eine Domain hinzufügen, verbinden, prüfen oder entfernen. Login, Dashboard und rechtliche Dokumente öffnen sich immer auf quickshop selbst." },
    { type: "heading", text: "Domain entfernen" },
    { type: "p", text: "Klicke in den „Einstellungen“ auf „Entfernen“. Der Shop läuft sofort nicht mehr unter dieser Domain; lösche danach die Einträge bei deinem DNS-Anbieter." },
    { type: "heading", text: "Fehlerbehebung" },
    {
      type: "table",
      columns: ["Was du siehst", "Lösung"],
      rows: [
        ["„Not pointing to quickshop yet: No CNAME record / No A record“", "Der Eintrag fehlt oder ist noch nicht veröffentlicht. Prüfe seinen Namen und warte ein paar Minuten."],
        ["„Über Cloudflare-Proxy“", "Der Eintrag steht auf „Proxied“ (orange Wolke). Bearbeite ihn bei Cloudflare und stelle „Proxy status“ auf „DNS only“ (graue Wolke)."],
        ["„Zeigt woandershin“", "Der CNAME- oder A-Eintrag hat einen anderen Wert. Ändere ihn auf den Wert aus dem Dashboard."],
        ["„Ein anderer Eintrag steht im Weg“", "Ein zusätzlicher A-Eintrag oder ein AAAA-Eintrag (IPv6) zeigt woanders hin, sodass ein Teil der Besucher nicht im Shop landet. Lösche den Eintrag, den die Meldung nennt."],
        ["„TXT-Eintrag zur Inhaberschaft noch nicht gefunden“", "Lege den TXT-Eintrag mit Name und Wert aus dem Dashboard an und warte ein paar Minuten."],
        ["„Der TXT-Eintrag zur Inhaberschaft hat einen anderen Wert“", "Kopiere den Wert noch einmal aus dem Dashboard, ohne Anführungszeichen und Leerzeichen."],
        [
          "„Diese Domain ist mit einem anderen quickshop-Shop verbunden“",
          "Jemand hat sie vorher hinzugefügt. Gehört die Domain dir, lege den angezeigten TXT-Eintrag an, lösche jeden anderen TXT-Eintrag mit quickshop-verify= und demselben Namen, warte ein paar Minuten und füge die Domain erneut hinzu: Sie wechselt zu deinem Shop.",
        ],
        ["„Root-Domains sind noch nicht verfügbar“", "Nutze eine Subdomain, zum Beispiel shop.example.com."],
        [
          "Zertifikats- oder Datenschutzwarnung im Browser",
          "Warte eine Minute und lade die Seite neu; das Zertifikat wird beim ersten Besuch ausgestellt. Bleibt die Warnung, klicke auf „DNS prüfen“: Die Domain muss den Status „Live“ haben.",
        ],
        ["Eine normale „Nicht gefunden“-Seite unter der Domain", "Die Domain hat nicht den Status „Live“: Sie ist noch nicht verifiziert, der Shop ist noch nicht geöffnet, oder der Inhaber hat weder Pro noch Network."],
      ],
    },
  ],
};

export const DOCS_DE = [
  {
    section: "Erste Schritte",
    slug: "introduction",
    title: "Einführung",
    summary: "Was quickshop ist und wie der Verkauf funktioniert.",
    blocks: [
      {
        type: "p",
        text: "Mit quickshop verkaufst du Items auf deinem Spieleserver - Ränge, Keys, Kits und alles andere - und lieferst sie automatisch aus, sobald der Spieler bezahlt hat. Aktuell werden Minecraft-Java-Edition-Server mit Spigot und Paper ab 1.8.8, Folia ab 1.20.1 sowie die Netzwerke BungeeCord, Waterfall und Velocity unterstützt. Weitere Spiele folgen später. Details im Artikel [Unterstützte Plattformen](#platforms).",
      },
      {
        type: "p",
        text: "Das Ganze besteht aus drei Teilen. Im Dashboard legst du Shops, Produkte und Zahlungen an. Auf der Shop-Seite kaufen die Spieler. Das quickshop-Plugin auf deinem Server holt bezahlte Bestellungen ab und führt deren Befehle in der Konsole aus.",
      },
      {
        type: "p",
        text: "Das Geld bleibt bei dir. Zahlungen entstehen auf deinem eigenen Stripe-Konto, quickshop hält nie dein Guthaben, und Stripe zahlt das Geld nach seinem üblichen Zeitplan auf dein Bankkonto aus. Starte kostenlos und wechsle zu Pro oder Network, wenn du eine niedrigere Gebühr oder mehr Shops brauchst.",
      },
      {
        type: "note",
        text: "Du brauchst ein Discord-Konto zum Anmelden, ein Stripe-Konto, das in deinem Land Zahlungen annehmen kann, und einen Minecraft-Server, auf dem du Plugins installieren darfst. Das Dashboard gibt es auch auf Deutsch; die Namen der Schaltflächen stehen hier in Anführungszeichen.",
      },
      {
        type: "p",
        text: "Du fängst gerade erst an? Lies der Reihe nach [Shop erstellen](#create-a-shop), [Stripe verbinden](#connect-stripe) und [Checkliste vor dem Start](#go-live). [Fehlerbehebung](#troubleshooting) sammelt die häufigsten Meldungen und sagt dir, was du damit tun kannst.",
      },
    ],
  },
  {
    section: "Erste Schritte",
    slug: "create-a-shop",
    title: "Shop erstellen",
    summary: "Deinen ersten Shop richtest du in einer Minute ein.",
    blocks: [
      { type: "p", text: "Melde dich über Discord an, öffne das Dashboard und klicke auf „Neuer Shop“. Der Assistent fragt fünf Dinge ab und zeigt daneben eine Live-Vorschau des Shops:" },
      {
        type: "table",
        columns: ["Schritt", "Was du wählst"],
        rows: [
          ["„Name“", `Name, der im Shop-Kopf steht, bis zu ${MAX_SHOP_NAME} Zeichen.`],
          ["„Spiel“", "Minecraft. Weitere Spiele folgen später."],
          ["„Währung“", "Die Währung, in der die Spieler zahlen. In ihr legst du die Produktpreise fest und in ihr rechnet Stripe ab. Siehe [Währungen und Sprachen](#currencies-languages)."],
          [
            "„Sprache“",
            "Sprache von Shop, Warenkorb, Meldungen und Stripe-Zahlung. Zu Beginn ist es die Sprache deines Browsers, und die Wahl einer Währung wie PLN oder JPY schlägt eine passende Sprache vor, bis du selbst eine wählst.",
          ],
          ["„Übersicht“", "Prüfe alles und klicke auf „Shop erstellen“. „Bearbeiten“ springt zu jedem beliebigen Schritt zurück."],
        ],
      },
      { type: "p", text: "Name, Währung und Sprache kannst du später in den „Einstellungen“ des Shops ändern." },
      { type: "heading", text: "Nach dem Erstellen" },
      {
        type: "p",
        text: "Du landest auf der Seite des Shops. Sie zeigt den Gesamtumsatz, ein Verkaufsdiagramm, den Umsatz der letzten 24 Stunden, 7 und 30 Tage sowie das Raster „Verwalten“: „Produkte“, „Servermodi“, „Rabattcodes“, „Gutscheine“, „Bestellungen“, „Team“, „MOTD“ und „Einstellungen“. „Bearbeiten“ öffnet die Einstellungen, „Ansehen“ öffnet die Shop-Seite in einem neuen Tab.",
      },
      {
        type: "note",
        text: "Ein neuer Shop ist noch nicht geöffnet. Seine Seite antwortet mit „not found“, und Zahlungen werden abgelehnt, bis du ein Theme installierst. Dorthin führt das Banner „Design wählen“. Siehe [Checkliste vor dem Start](#go-live).",
      },
      { type: "heading", text: "Wie viele Shops" },
      {
        type: "p",
        text: `Free umfasst ${SHOP_LIMIT} eigenen Shop, Pro bis zu ${PRO_LIMITS.shops}, und Network hat kein Tariflimit, im Rahmen fairer Nutzung. Shops, die andere mit dir geteilt haben, zählen nicht mit. Üblich ist ein Shop pro Server oder Netzwerk. Shops, die du schon hast, laufen nach einem Wechsel in einen kleineren Tarif weiter; du kannst nur keinen weiteren eröffnen.`,
      },
      {
        type: "p",
        text: "Bittet quickshop dich, die aktuellen Dokumente zu akzeptieren, lies die genannten Dokumente, setze den Haken und mach weiter. Ansehen, Datenexport und Kontolöschung verlangen das nie.",
      },
    ],
  },
  {
    section: "Erste Schritte",
    slug: "connect-stripe",
    title: "Stripe verbinden",
    summary: "Richte Zahlungen ein, bevor du verkaufst.",
    blocks: [
      {
        type: "p",
        text: "Öffne „Guthaben“ im Dashboard-Menü und klicke auf „Stripe verbinden“. Stripe fragt auf seinen eigenen Seiten nach deinen Firmen- und Bankdaten und schickt dich danach zurück. Ohne das kannst du nichts verkaufen, denn Zahlungen gehen direkt auf dein Konto.",
      },
      {
        type: "table",
        columns: ["Status", "Bedeutung"],
        rows: [
          ["„Nicht verbunden“", "Du hast noch kein Stripe-Konto. Klicke auf „Stripe verbinden“."],
          ["„Einrichtung unfertig“", "Stripe braucht noch Angaben. Klicke auf „Stripe-Einrichtung abschließen“; die Seite zeigt, wie viele Punkte Stripe noch erwartet."],
          [
            "„In Prüfung“",
            "Die Angaben sind gesendet und Stripe prüft sie. Das dauert meist bis zu einem Tag, und du musst nichts tun. Ein Konto im Testmodus kann hier stehen bleiben, bis du es in den Live-Modus schaltest.",
          ],
          ["„Verbunden“", "Du kannst verkaufen. Die Seite zeigt dein Land und die Währung deiner Auszahlungen."],
        ],
      },
      {
        type: "p",
        text: "Die Liste unter dem Status verfolgt „Firmendaten gesendet“, „Kartenzahlungen aktiviert“ und „Auszahlungen auf dein Bankkonto aktiviert“. „Stripe-Dashboard“ öffnet dein Stripe-Konto, in dem du Zahlungen, Erstattungen, Streitfälle und Auszahlungen siehst. Nach der Verbindung schaltet der Schalter „RECHNUNGEN FÜR KÄUFER“ weiter unten Stripe-Rechnungen für deine Verkäufe ein (siehe [Rechnungen und Belege](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop sieht nie Kartendaten oder Stripe-API-Schlüssel. Ein Stripe-Konto deckt alle deine Shops ab. Shops, bei denen du nur als Teammitglied hilfst, nehmen Zahlungen auf dem Stripe-Konto ihres Inhabers an, nicht auf deinem.",
      },
    ],
  },
  {
    section: "Erste Schritte",
    slug: "go-live",
    title: "Checkliste vor dem Start",
    summary: "Alles, was dein Shop braucht, bevor Spieler kaufen.",
    blocks: [
      {
        type: "steps",
        items: [
          "Die Seite „Guthaben“ zeigt Stripe als „Verbunden“.",
          "Der Shop hat ein Theme. Öffne „Designs“, wähle ein Theme und installiere es auf dem Shop - genau das öffnet den Shop.",
          "Es gibt mindestens ein Produkt mit Befehlen und aktiviertem „Im Shop anzeigen“.",
          "Das Plugin ist installiert, Shop-ID und API-Schlüssel stehen in seiner Konfiguration, und /quickshop test antwortet „Connected to the API successfully.“",
          "Die „Einstellungen“ des Shops zeigen „Plugin verbunden“ im Abschnitt „SERVER VERBINDEN“.",
          "Mach eine Probelieferung: Erzeuge einen Gutschein, löse ihn auf der Shop-Seite mit deinem Spielernamen ein und sieh zu, wie die Befehle laufen. Das kostet nichts und erscheint in „Bestellungen“ als kostenlose Bestellung.",
        ],
      },
      {
        type: "p",
        text: "Teile danach den Link vom Button „Ansehen“ auf der Shop-Seite: https://quickshop.kotelek.dev/shop/<deine Shop-ID>. Link-Vorschauen in Discord und anderswo zeigen dein Logo und den Namen deines Shops.",
      },
    ],
  },

  {
    section: "Dein Shop",
    slug: "shop-settings",
    title: "Shop-Einstellungen",
    summary: "Jede Option auf der Seite „Einstellungen“.",
    blocks: [
      {
        type: "p",
        text: "Öffne den Shop und klicke auf „Einstellungen“ (oder „Bearbeiten“). Änderungen sammeln sich in einer Leiste am unteren Bildschirmrand: „Änderungen speichern“ (oder Strg+S / Cmd+S) speichert sie, „Verwerfen“ verwirft sie, und beim Verlassen der Seite mit ungespeicherten Änderungen kommt eine Rückfrage.",
      },
      {
        type: "table",
        columns: ["Option", "Was sie bewirkt", "Limits"],
        rows: [
          ["„Shop-Name“", "Steht im Shop-Kopf und in Link-Vorschauen.", `Bis zu ${MAX_SHOP_NAME} Zeichen.`],
          ["„Logo“", "Steht im Shop-Kopf und in Link-Vorschauen.", "PNG, JPG, WEBP oder GIF, bis zu 2 MB."],
          ["„Währung“", "Die Währung, in der die Spieler zahlen. Beim Speichern einer neuen werden alle Produktpreise umgerechnet, Details unten.", `Eine von ${CURRENCIES.length} unterstützten Währungen.`],
          [
            "„Shop-Sprache“",
            "In dieser Sprache sehen die Spieler Shop, Warenkorb und Stripe-Zahlung. Produktnamen und Beschreibungen bleiben so, wie du sie schreibst.",
            `Eine von ${LOCALES.length} unterstützten Sprachen.`,
          ],
          [
            "„Netzwerkadresse“",
            "Die öffentliche Adresse, über die Spieler beitreten, zum Beispiel play.example.net. Der Shop zeigt dann die Spielerzahl live und den Button „IP kopieren“. Lass das Feld leer, um beides auszublenden.",
            `Bis zu ${MAX_NETWORK_ADDRESS} Zeichen.`,
          ],
        ],
      },
      { type: "heading", text: "Währung ändern" },
      {
        type: "p",
        text: "Das Speichern einer neuen Währung muss bestätigt werden und rechnet dann die Preise aller Produkte und die Originalpreise (durchgestrichen) zum heutigen Kurs um, gerundet auf Cent (auf volle Yen bei JPY). Die Spieler sehen die neuen Preise sofort. Frühere Bestellungen behalten ihre Währung. Prozentuale Rabattcodes brauchen keine Änderung. Umgerechnet werden auch Preise von Optionen, feste Aktionspreise, Codes mit festem Betrag, Mindestwarenkörbe und das Monatsziel.",
      },
      {
        type: "note",
        text: "Lässt sich der heutige Kurs nicht abrufen, wird nichts gespeichert, und das Dashboard zeigt „Today's exchange rate could not be loaded, so nothing was changed.“ Versuche es in ein paar Minuten noch einmal.",
      },
      { type: "heading", text: "Theme" },
      {
        type: "p",
        text: "Das Feld „DESIGN“ zeigt das installierte Theme. Hat das Theme mehr als eine Farbpalette, kann der Inhaber hier zwischen den Paletten wechseln, und der Shop nutzt die neuen Farben sofort. „Design wechseln“ öffnet den Theme-Store, „Aussehen anpassen“ öffnet die Look-Seite des Shops. Siehe [Themes](#themes) und [Look](#look).",
      },
      { type: "heading", text: "Server verbinden" },
      {
        type: "p",
        text: "Dieser Abschnitt führt dich durch die Plugin-Einrichtung: „Schlüssel für diesen Shop erstellen“, „ID kopieren“, beide Werte in die Plugin-Konfiguration einfügen und der Befehl /quickshop test. Der Status darunter wechselt, sobald das Plugin sich mit quickshop verbindet. Siehe [Plugin installieren](#install-plugin).",
      },
      { type: "heading", text: "Shop löschen" },
      {
        type: "p",
        text: "Nur der Inhaber sieht die „GEFAHRENBEREICH“. „Shop löschen“ löscht den Shop dauerhaft mit allen Produkten, Servermodi, Rabattcodes, Gutscheinen, Bestellungen und hochgeladenen Bildern. Willst du den Bestellverlauf behalten, nutze zuerst „Deine Daten anfordern“ auf der Seite „Konto“. Das Löschen wird abgelehnt, wenn:",
      },
      {
        type: "list",
        items: [
          "eine Bestellung einen offenen Streitfall bei Stripe hat - warte, bis Stripe ihn schließt;",
          "eine Bestellung der letzten 120 Tage, bezahlt oder kostenlos, weder geliefert noch erstattet ist - liefere sie zuerst aus, markiere sie als geliefert oder erstatte das Geld;",
          "eine Stripe-Zahlung in diesem Shop noch offen ist oder auf eine verzögerte Zahlung wartet, zum Beispiel eine Banküberweisung - warte, bis sie bezahlt ist oder abläuft (Zahlungen laufen nach etwa 30 Minuten ab).",
        ],
      },
    ],
  },
  {
    section: "Dein Shop",
    slug: "currencies-languages",
    title: "Währungen und Sprachen",
    summary: "In welcher Währung die Spieler zahlen und in welcher Sprache sie lesen.",
    blocks: [
      { type: "heading", text: "Währungen" },
      {
        type: "p",
        text: `Ein Shop hat eine Währung: ${CURRENCY_LIST}. Die Spieler zahlen immer in ihr - im Shop gibt es keinen Währungsumschalter. Weicht sie von der Währung deiner Auszahlungen ab, rechnet Stripe sie um.`,
      },
      {
        type: "p",
        text: "Jede bezahlte Bestellung muss nach Rabattcodes mindestens das Stripe-Minimum der jeweiligen Währung betragen. Der Warenkorb zeigt das Minimum, solange die Summe darunter liegt, und die Zahlung antwortet „Der Mindestbestellwert beträgt ...“ mit dem Betrag. Eine kostenlose Bestellung (100%-Code oder Gutschein) hat kein Minimum. Der Preis eines einzelnen Produkts liegt in den Bereichen der Tabelle.",
      },
      {
        type: "table",
        columns: ["Währung", "Kleinste bezahlte Bestellung", "Preis eines Produkts"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY hat keine Nachkommastellen: Preise sind in vollen Yen.",
          "Erhältst du Stripe-Auszahlungen in einer anderen Währung, rechnet Stripe die Summe um, und sie muss auch das Minimum dieser Währung erfüllen (zum Beispiel 2.00 PLN oder 15.00 CZK). Eine zu kleine Summe bekommt die Meldung „Diese Bestellung liegt unter der kleinsten Zahlung, die dieser Shop annehmen kann. Füge weitere Artikel hinzu.“ Preise in der Währung deiner Auszahlungen vermeiden das.",
        ],
      },
      { type: "heading", text: "Sprachen" },
      { type: "p", text: `Der Shop spricht die in den „Einstellungen“ eingestellte Sprache: ${LANGUAGE_LIST}. Die Spieler können sie nicht ändern.` },
      {
        type: "p",
        text: "Übersetzt werden: Buttons, Warenkorb, Meldungen und Fehler sowie die Stripe-Zahlungsseite (bei Ukrainisch wählt Stripe die Sprache selbst). Nicht übersetzt werden: alles, was du selbst eingibst (Shop-Name, Produkte, Servermodi, MOTD), Bestätigungs-E-Mails und Link-Vorschauen. Die rechtlichen Dokumente gibt es auf Englisch und Polnisch; die übrigen Sprachen verlinken auf die englische Fassung.",
      },
    ],
  },
  {
    section: "Dein Shop",
    slug: "team",
    title: "Leute in deinen Shop einladen",
    summary: "Lass dein Team den Shop verwalten, ohne Zugangsdaten zu teilen.",
    blocks: [
      {
        type: "p",
        text: `Öffne den Shop und klicke auf „Team“ (im Shop-Menü oder im Raster „Verwalten“), um jemanden zur Hilfe einzuladen. Du lädst per E-Mail-Adresse oder per Discord-Benutzername ein - den mit dem @, mit dem man sich anmeldet, nicht den Anzeigenamen. Die Plätze im Team hängen vom Tarif des Shop-Inhabers ab: keine in Free, bis zu ${PRO_LIMITS.teamMembers} Personen pro Shop in Pro und ${NETWORK_LIMITS.teamMembers} in Network, offene Einladungen eingeschlossen. Wer schon im Team ist, bleibt auch nach einem Wechsel in einen kleineren Tarif.`,
      },
      {
        type: "steps",
        items: [
          "Öffne den Shop, dann „Team“.",
          "Gib eine E-Mail-Adresse oder einen Discord-Benutzernamen ein und klicke auf „Einladen“.",
          "Die eingeladene Person bekommt eine E-Mail mit einem Link. Gibt es keine Adresse, an die man mailen kann, landet der Link in deiner Zwischenablage und du schickst ihn selbst. „Offene Einladungen“ zeigt jeden Link mit einem Kopier-Button.",
          "Die Person meldet sich über Discord an und nimmt die Einladung an. Der Shop erscheint dann in ihrem Dashboard mit der Markierung „Mit dir geteilt“.",
        ],
      },
      {
        type: "p",
        text: "Eine Einladung gilt nur für die Person, die sie nennt: die E-Mail-Einladung für das Discord-Konto mit dieser E-Mail-Adresse, die Einladung per Name für das Konto mit diesem Discord-Benutzernamen. Sie ist 7 Tage gültig, bis sie benutzt oder zurückgezogen wird. Du kannst bis zu 20 Einladungen pro Stunde senden.",
      },
      {
        type: "p",
        text: "In Pro verwaltet jeder im Team den ganzen Shop: Produkte, Servermodi, Rabattcodes, Gutscheine, MOTD, Bestellungen und Erstattungen. In Network gibst du jeder Person eine Rolle, die festlegt, was sie tun darf, zum Beispiel Support-Leute, die Bestellungen und Lieferungen bearbeiten, aber keine Produkte. Ein API-Schlüssel, den ein Teammitglied erstellt, funktioniert ebenfalls für diesen Shop, sodass es das Plugin auf einem eigenen Server betreiben kann.",
      },
      {
        type: "note",
        text: "Nur du als Inhaber kannst den Shop löschen, sein Theme, seine Palette oder seinen Look ändern, Bestellungen von Hand als geliefert markieren sowie Leute einladen und entfernen - dein Tarif, deine anderen Shops und deine Stripe-Auszahlungen bleiben deine. Entfernst du jemanden auf der Seite „Team“, endet sein Zugriff, einschließlich seiner API-Schlüssel für diesen Shop, sofort. Ein Teammitglied kann den Shop auch selbst verlassen.",
      },
      { type: "heading", text: "Wenn eine Einladung abgelehnt wird" },
      {
        type: "table",
        columns: ["Meldung", "Was zu tun ist"],
        rows: [
          ["„This invitation was sent to ...“", "Die Person ist mit einem anderen Discord-Konto angemeldet. Sie soll sich mit dem eingeladenen Konto anmelden."],
          ["„Sign out and sign in with Discord again ...“", "quickshop konnte ihren aktuellen Discord-Benutzernamen nicht lesen. Erneutes Anmelden aktualisiert ihn."],
          ["„Mehrere Konten passen zu diesem Discord-Benutzernamen“", "Lade die Person per E-Mail-Adresse ein."],
          ["„Diese Einladung ist nicht mehr gültig“", "Die Einladung ist abgelaufen, wurde benutzt oder zurückgezogen. Sende eine neue."],
        ],
      },
    ],
  },
  {
    section: "Dein Shop",
    slug: "motd",
    title: "Nachricht des Tages (MOTD)",
    summary: "Neuigkeiten und Links oben im Shop.",
    blocks: [
      {
        type: "p",
        text: "Öffne den Shop und klicke auf „MOTD“. Schalte „In meinem Shop anzeigen“ ein, fülle die gewünschten Felder aus und speichere (Strg+S / Cmd+S). Die Vorschau zeigt die Nachricht am Computer und am Handy. Nichts wird angezeigt, wenn der Schalter aus ist oder alle Felder leer sind.",
      },
      {
        type: "table",
        columns: ["Feld", "Was es ist", "Limit"],
        rows: [
          ["„Hervorhebung“", "Eine kurze Zeile im Banner mit einem Ton: „Info“, „Erfolg“, „Warnung“ oder „Gefahr“.", `${MOTD_LIMITS.highlight} Zeichen`],
          ["„Titel“", "Eine einzeilige Überschrift.", `${MOTD_LIMITS.title} Zeichen`],
          [
            "„NACHRICHT“",
            "Der Haupttext. Unterstützt **fett**, *kursiv*, [Beschriftung](https://example.com) und Zeilenumbrüche; alles andere wird als normaler Text angezeigt.",
            `${MOTD_LIMITS.body} Zeichen`,
          ],
          ["„HINWEIS“", "Ein kleinerer Hinweis, zum Beispiel Zeiten für Wartungsarbeiten. Unterstützt fett, kursiv und Links.", `${MOTD_LIMITS.notice} Zeichen`],
          ["„Links“", "Buttons, zum Beispiel Discord oder AGB.", `Bis zu ${MOTD_LIMITS.links}, Beschriftungen bis zu ${MOTD_LIMITS.linkLabel} Zeichen`],
        ],
      },
      { type: "note", text: "Nur https://-Links werden akzeptiert, ohne Benutzername und Passwort in der Adresse. Wo die MOTD auf der Seite erscheint, hängt vom Theme ab." },
    ],
  },

  {
    section: "Verkauf",
    slug: "add-products",
    title: "Produkte hinzufügen",
    summary: "Erstelle die Artikel, die Spieler kaufen können.",
    blocks: [
      { type: "p", text: `Öffne im Shop „Produkte“ und klicke auf „Produkt hinzufügen“. Ein Produkt braucht einen Namen, einen Preis und meist Befehle, die es ausliefern. Free zeigt bis zu ${FREE_LIMITS.activeProductsPerShop} Produkte in einem Shop und Pro bis zu ${PRO_LIMITS.activeProductsPerShop}; Network hat kein Tariflimit. Ausgeblendete Produkte zählen nicht mit.` },
      {
        type: "table",
        columns: ["Feld", "Was es bewirkt", "Limits"],
        rows: [
          ["„Name“", "Das sieht der Spieler, z. B. „VIP-Rang“.", `Pflicht, bis zu ${PRODUCT_LIMITS.name} Zeichen.`],
          ["„Beschreibung“", "Steht im Shop unter dem Namen. Zeilenumbrüche bleiben erhalten.", `Optional, bis zu ${PRODUCT_LIMITS.description} Zeichen.`],
          ["„Produktbild“", "Steht auf der Shop-Seite neben dem Produkt.", "Optional. PNG, JPG, WEBP oder GIF, bis zu 2 MB."],
          [
            "„Servermodus“",
            "Erscheint, wenn der Shop Servermodi hat. Bestellungen gehen an den Server dieses Modus. Standard ist „Kein bestimmter Modus, erscheint unter Alle“.",
            "Siehe [Server- und Netzwerkmodi](#server-modes).",
          ],
          ["„Befehle“", "Konsolenbefehle, die den Kauf ausliefern. Siehe [Befehle und Variablen](#commands).", `Bis zu ${PRODUCT_LIMITS.commands} Befehle, insgesamt ${PRODUCT_LIMITS.action} Zeichen.`],
          [
            "„Preis“",
            "Preis eines Stücks in der Währung des Shops. Trenne Cent mit einem Punkt, z. B. 9.99; JPY nimmt volle Yen. Das Formular warnt, wenn ein Stück weniger kostet als die kleinste bezahlte Bestellung.",
            "Von der kleinsten Einheit bis etwa 100.000 US-Dollar in deiner Währung, siehe [Währungen und Sprachen](#currencies-languages).",
          ],
          ["„Ursprünglicher Preis“", "Steht bei einer Aktion durchgestrichen neben dem Preis.", "Optional, muss höher als der Preis sein."],
          [
            "„Limit pro Bestellung“",
            "Die größte Stückzahl dieses Produkts in einer Bestellung. Gib 1 ein für Ränge, die ein Spieler nur einmal braucht.",
            `Optional, von 1 bis ${PRODUCT_LIMITS.maxPerOrder}. Bei leerem Feld sind 64 erlaubt.`,
          ],
          ["„Im Shop anzeigen“", "Ausgeschaltet versteckt das Produkt: Spieler können es nicht sehen oder kaufen, aber seine Gutscheine funktionieren weiter.", "Standardmäßig an."],
        ],
      },
      { type: "p", text: "Ein Produkt ohne Befehle lässt sich verkaufen, aber seine Auslieferung bewirkt auf dem Server nichts - nutze das nur für Dinge, die du selbst auslieferst." },
      { type: "heading", text: "Produkte verwalten" },
      {
        type: "list",
        items: [
          "Die Seite „Produkte“ zeigt jedes Produkt mit Preis, Aktionspreis, erstem Befehl und den Markierungen „Verborgen“ und „Max“ (Limit pro Bestellung). Die Suche findet Produkte nach Name oder Befehl.",
          "„Bearbeiten“ öffnet das Formular. „Duplizieren“ oben im Formular öffnet eine Kopie mit ausgefüllten Feldern und dem Zusatz „ (Kopie)“ im Namen; die Kopie entsteht erst beim Speichern.",
          "Eine Preisänderung gilt sofort im Shop. Wer das Item schon im Warenkorb hat, zahlt den neuen Preis auf der Stripe-Seite.",
          "Verstecken oder Löschen eines Produkts nimmt es sofort aus dem Verkauf. Wer es im Warenkorb hat, sieht „Nicht mehr verfügbar und aus deinem Warenkorb entfernt“ und kann den Rest bezahlen.",
          "Beim Löschen eines Produkts werden auch seine Gutscheine gelöscht. Aufgegebene Bestellungen bleiben, und nicht gelieferte werden weiterhin mit den Befehlen ausgeliefert, mit denen sie gekauft wurden.",
        ],
      },
    ],
  },
  {
    section: "Verkauf",
    slug: "import",
    title: "Import aus Tebex oder CraftingStore",
    summary: "Übernimm Kategorien und Pakete in wenigen Minuten.",
    blocks: [
      {
        type: "p",
        text: "Du wechselst von Tebex oder CraftingStore? Öffne im Shop „Produkte“ und klicke auf „Importieren“. quickshop liest deinen Katalog mit deinem Schlüssel aus, zeigt, was es gefunden hat, und kopiert die gewählten Pakete als versteckte Produkte in den Shop.",
      },
      {
        type: "steps",
        items: [
          "Wähle Tebex oder CraftingStore und füge den Schlüssel ein. Bei Tebex ist das der „Public token“ in deinem Creator-Dashboard, unter „Developers“, „API keys“. Bei CraftingStore ist es der Token eines deiner Server, unter „Servers“ in dessen Dashboard.",
          "Klicke auf „Pakete laden“. Die Liste zeigt Name, Preis, Beschreibung und Bild jedes Pakets, nach Kategorien gruppiert, zusammen mit dem, was quickshop nicht kopieren kann.",
          "Wähle die gewünschten Pakete und klicke auf „Importieren“. Pakete mit demselben Namen wie ein Produkt, das schon im Shop ist, sind anfangs abgewählt.",
          "Die nächste Seite zeigt, was jedes Produkt noch braucht. Öffne jedes, füge Befehle hinzu, prüfe den Preis und schalte „Im Shop anzeigen“ ein.",
        ],
      },
      { type: "heading", text: "Was kopiert wird" },
      {
        type: "table",
        columns: ["Im alten Shop", "In quickshop"],
        rows: [
          ["Paketname", `Produktname, bis zu ${PRODUCT_LIMITS.name} Zeichen.`],
          ["Preis", "Dieselbe Zahl. Sie wird nicht umgerechnet, wenn der alte Shop eine andere Währung nutzte, prüfe sie also."],
          ["Beschreibung", `Reiner Text ohne Formatierung (Zeilenumbrüche und Aufzählungen bleiben), bis zu ${PRODUCT_LIMITS.description} Zeichen.`],
          ["Bild", "Wird nach quickshop kopiert, wenn Tebex oder CraftingStore es selbst hosten und es ein PNG, JPG, WEBP oder GIF bis 2 MB ist."],
          [
            "Kategorie",
            "Ein Servermodus mit demselben Namen (bis zu 40 Zeichen) und ohne interne Adresse, sodass jeder Server ihn ausliefern kann. Eine Unterkategorie wird zum Modus „Kategorie / Unterkategorie“, und ein vorhandener Modus mit demselben Namen wird wiederverwendet. Ein Shop kann bis zu 30 Modi haben; Produkte darüber hinaus landen ohne Modus. Schalte diese Option aus, um ohne Modi zu importieren.",
          ],
          ["Deaktivierte Menge (Tebex)", "Ein Limit pro Bestellung von 1."],
        ],
      },
      { type: "heading", text: "Was du von Hand ergänzt" },
      {
        type: "list",
        items: [
          "Befehle. Weder Tebex noch CraftingStore geben die Befehle von Paketen an andere Apps weiter, daher kommt jedes Produkt ohne sie an. Siehe [Befehle und Variablen](#commands); der Spielername des Käufers ist {player}.",
          "Abonnements. quickshop verkauft Einmalkäufe, daher werden Tebex-Pakete, die es nur im Abo gibt, nicht importiert; Pakete, die beides sind, kommen als Einmalkäufe.",
          "Kostenlose Pakete, Pakete ohne Preis und Preise außerhalb des Bereichs deines Shops werden nicht importiert. Verteile kostenlose Items per Gutschein oder per 100%-Rabattcode.",
          "Optionen, Variablen, Limits pro Spieler, Aktionen und Rabatte werden nicht kopiert.",
          "Anderswo gehostete Bilder werden nicht kopiert. Lade sie im Produktformular hoch.",
          "Pakete aus dynamischen Tebex-Kategorien, die Tebex anderen Apps nicht zeigt.",
        ],
      },
      {
        type: "note",
        text: `Der Schlüssel dient nur für diesen Import. quickshop speichert oder protokolliert ihn nicht und ändert nichts an deinem alten Shop. Importierte Produkte sind versteckt, bis du „Im Shop anzeigen“ einschaltest, daher sehen Spieler nie ein Produkt ohne Befehle. Bis zu ${MAX_IMPORT_PACKAGES} Pakete pro Import.`,
      },
    ],
  },
  {
    section: "Verkauf",
    slug: "commands",
    title: "Befehle und Variablen",
    summary: "Was auf dem Server läuft, wenn eine Bestellung geliefert wird.",
    blocks: [
      {
        type: "p",
        text: `Ein Produkt hat bis zu ${PRODUCT_LIMITS.commands} Konsolenbefehle. Sie laufen von oben nach unten in der Serverkonsole, einmal pro gekauftem Stück: Ein Warenkorb mit 3 Crate-Keys führt den Key-Befehl 3-mal aus. Lass den Schrägstrich am Anfang weg - der Editor markiert ihn und schlägt vor, ihn zu entfernen.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variablen" },
      { type: "p", text: "Tippe { in einen Befehl oder öffne „Variablen“, um eine Variable einzufügen. Unter jedem Befehl zeigt der Editor, wie er mit Beispielwerten ausgeführt wird." },
      {
        type: "table",
        columns: ["Variable", "Wird ersetzt durch", "Beispiel"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_DE[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} setzt das Plugin auf deinem Server ein; {{player}} und %player% funktionieren ebenfalls. Die übrigen setzt quickshop beim Aufgeben der Bestellung ein, daher funktionieren sie mit jeder Plugin-Version. {price} hat zwei Nachkommastellen (bei JPY keine). Alles andere in geschweiften Klammern wird genau so gesendet, wie du es schreibst, und der Editor warnt davor.",
      },
      { type: "heading", text: "Vorlagen" },
      {
        type: "p",
        text: "Vorlagen („Vorlagen“) fügen einen fertigen Befehl ein, bei dem der Teil markiert ist, den du meist änderst, sodass du gleich losschreiben kannst. Sie brauchen das daneben genannte Plugin auf deinem Server. Die Namen sind dieselben wie im Dashboard.",
      },
      {
        type: "table",
        columns: ["Vorlage", "Plugin", "Befehl"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Tastenkürzel im Editor" },
      {
        type: "list",
        items: [
          "Enter fügt darunter einen neuen Befehl ein und teilt die Zeile an der Cursorposition. Backspace in einem leeren Befehl löscht ihn.",
          "Alt+Pfeil nach oben und Alt+Pfeil nach unten verschieben einen Befehl; die Pfeil-Buttons tun dasselbe.",
          "Beim Einfügen mehrerer Zeilen entsteht ein Befehl pro Zeile.",
          "Strg+Enter oder Cmd+Enter speichert das Produkt.",
          "Tabulatoren und andere Steuerzeichen werden verworfen.",
        ],
      },
      { type: "note", text: "Befehle werden beim Aufgeben in jede Bestellung kopiert. Eine spätere Änderung des Produkts ändert keine Bestellungen, die schon auf die Lieferung warten." },
    ],
  },
  {
    section: "Verkauf",
    slug: "promo-codes",
    title: "Rabattcodes",
    summary: "Gib Rabatte mit Codes.",
    blocks: [
      { type: "p", text: "Öffne im Shop „Rabattcodes“. Fülle „Code“, „Rabatt %“ und, wenn du willst, „Max. Nutzungen“ aus und erstelle dann den Code. Er funktioniert sofort im Shop." },
      {
        type: "table",
        columns: ["Feld", "Regeln"],
        rows: [
          ["„Code“", `Bis zu ${MAX_CODE_LENGTH} Zeichen, ohne Leerzeichen, einmalig im Shop. Wird in Großbuchstaben gespeichert; Spieler können ihn in beliebiger Schreibweise eingeben.`],
          ["„Rabatt %“", "Eine ganze Zahl von 1 bis 100."],
          ["„Max. Nutzungen“", `Leer bedeutet unbegrenzt, sonst von 1 bis ${MAX_USES}. Eine Nutzung zählt, sobald die Zahlung mit dem Code startet, und kommt zurück, wenn diese Zahlung unbezahlt abläuft.`],
        ],
      },
      {
        type: "p",
        text: "Jeder Code hat den Status „Aktiv“ oder „Aufgebraucht“ und einen Nutzungsbalken. „Bearbeiten“ ändert den Rabatt und das Nutzungslimit; Löschen schaltet den Code sofort ab. Ein Code kann ein Enddatum haben; hat er keines, lösche ihn, wenn die Aktion vorbei ist.",
      },
      { type: "heading", text: "Beim Bezahlen" },
      {
        type: "list",
        items: [
          "Spieler geben den Code im Feld „Rabattcode (optional)“ im Warenkorb ein. Der Rabatt erscheint auf der Stripe-Zahlungsseite.",
          "Ein Prozentsatz wird von jedem Produkt im Warenkorb abgezogen, pro Stück gerundet. Mit Pro und Network kann ein Code auch einen festen Betrag abziehen oder nur für bestimmte Produkte oder Kategorien gelten.",
          "Ein 100%-Code macht die Bestellung kostenlos: Sie umgeht Stripe, hat kein Minimum und geht sofort in die Lieferung.",
          "In allen anderen Fällen muss die Summe nach dem Rabatt weiterhin die kleinste bezahlte Bestellung für deine Währung erreichen.",
        ],
      },
      { type: "heading", text: "Codes mit Nutzungslimit" },
      {
        type: "p",
        text: "Startet ein Spieler die Zahlung mit einem Code, wird für ihn etwa 30 Minuten lang eine Nutzung reserviert, sodass der Code nie öfter genutzt wird, als das Limit erlaubt. Eine abgebrochene Zahlung gibt die Nutzung zurück, sobald Stripe sie ablaufen lässt. Bei einem Code mit Limit kann ein Käufer, erkannt an seiner Netzwerkadresse, pro halber Stunde eine Zahlung mit diesem Code starten (zwei bei Codes mit mindestens 20 Nutzungen), bezahlt oder nicht; der nächste Versuch sieht „Du hast bereits eine offene Zahlung mit diesem Code. Schließe sie ab oder versuch es später.“ Bei Zahlungen mit einem Code mit Limit werden nur Methoden angeboten, die sofort bestätigt werden, keine Überweisungen oder Gutscheine, die erst nach einigen Tagen abgerechnet werden.",
      },
      { type: "note", text: "Deshalb kann ein Code mit 1 Nutzung bis zu eine halbe Stunde lang aufgebraucht wirken, wenn jemand auf der Stripe-Seite sitzt und nicht bezahlt." },
    ],
  },
  {
    section: "Verkauf",
    slug: "vouchers",
    title: "Gutscheine",
    summary: "Einmalcodes, die ein Produkt kostenlos geben.",
    blocks: [
      { type: "p", text: "Ein Gutschein ist ein Einmalcode, der ein Stück eines Produkts kostenlos gibt. Praktisch für Gewinnspiele, Events und Hilfe für Spieler." },
      {
        type: "steps",
        items: [
          "Öffne im Shop „Gutscheine“. Der Shop muss mindestens ein Produkt haben.",
          "Wähle „Produkt“ und „Wie viele“, bis zu 50 auf einmal, und klicke auf „Erzeugen“.",
          "Kopiere den Code oder alle neuen Codes auf einmal und verteile sie. Codes sehen so aus: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Spieler lösen sie auf der Seite deines Shops ein: „Gutschein einlösen“, dann Code und Spielername. Eine Zahlung ist nicht nötig. quickshop erfasst eine kostenlose Bestellung, und das Plugin liefert sie wie jede andere aus und führt die Befehle des Produkts einmal aus.",
      },
      {
        type: "list",
        items: [
          "Jeder Code funktioniert einmal. Die Liste zeigt „Bereit“ oder „Eingelöst“ und von wem; filtere nach „Alle“, „Nicht eingelöst“ oder „Eingelöst“.",
          "Gutscheine funktionieren auch für versteckte Produkte, sodass Belohnungen außerhalb des Shops bleiben können.",
          "Das Löschen eines Gutscheins schaltet ihn sofort ab. Das Löschen eines Produkts löscht seine Gutscheine.",
          "Der Shop muss geöffnet sein (er braucht ein Theme), damit Gutscheine eingelöst werden können.",
        ],
      },
    ],
  },
  {
    section: "Verkauf",
    slug: "storefront",
    title: "Die Seite deines Shops",
    summary: "Was Spieler im Shop sehen und tun.",
    blocks: [
      {
        type: "p",
        text: `Dein Shop läuft unter /shop/<deine Shop-ID>${DOMAINS ? " und kann auch unter deiner eigenen Domain laufen (siehe [Eigene Domain](#custom-domain))" : ""}. Das Layout hängt vom Theme ab. Die Bereiche sind Slogan, Serveradresse mit Spielerzahl, MOTD, Produkte (mit Navigation nach Servermodi, falls du sie nutzt) und Top-Käufer.`,
      },
      { type: "heading", text: "Kaufen" },
      {
        type: "steps",
        items: [
          "Der Spieler legt Produkte in den Warenkorb. Der Button + hält am Limit pro Bestellung des Produkts an.",
          "Im Warenkorb gibt er seinen Spielernamen und, falls vorhanden, einen Rabattcode ein und klickt dann auf „Zur Kasse“.",
          "Er zahlt auf der Stripe-Zahlungsseite, in Sprache und Währung deines Shops, mit den [Zahlungsmethoden](#payment-methods), die Stripe ihm anbietet.",
          "Zurück im Shop sieht er „Bestellung abgeschlossen. Deine Artikel werden nach Zahlungsbestätigung im Spiel geliefert.“ Die Bestellung wird erfasst, sobald Stripe die Zahlung bestätigt, auch wenn der Spieler den Tab schließt, und quickshop sendet dem Käufer eine Bestätigungs-E-Mail mit einem Link zum Stripe-Beleg (und zur Rechnung, wenn „RECHNUNGEN FÜR KÄUFER“ aktiv ist).",
          "Das Plugin liefert den Kauf auf deinem Server aus, meist in wenigen Sekunden. Siehe [So funktioniert die Lieferung](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Der Spielername muss 3 bis 16 Buchstaben, Ziffern oder Unterstriche haben - wie Java-Edition-Namen. Der Shop prüft das vor der Zahlung oder Gutscheineinlösung, in der Sprache des Shops; Bedrock-Namen mit Leerzeichen oder einem Punkt am Anfang werden abgelehnt.",
          "Solange die Warenkorbsumme unter der kleinsten bezahlten Bestellung für deine Währung liegt, weist das Zahlungsfenster darauf hin.",
          "Eine Bestellung kann bis zu 20 verschiedene Produkte und bis zu 64 Stück von jedem enthalten.",
          "Der Warenkorb wird im Browser des Spielers gespeichert und bleibt beim Neuladen der Seite erhalten.",
          "Bei Servermodi kann ein Warenkorb Produkte aus Modi mit unterschiedlichen Serveradressen enthalten. Die Bestellung wird dann in einen Teil pro Server aufgeteilt, und das Plugin jedes Servers liefert nur seinen eigenen Teil, also setze serverInternalIp auf jedem Backend.",
          "Zahlungen, die erst nach einigen Tagen bestätigt werden, zum Beispiel Lastschriften, werden geliefert, sobald Stripe sie bestätigt.",
        ],
      },
      { type: "heading", text: "Top-Käufer" },
      {
        type: "p",
        text: "Der Bereich „Top-Käufer“ zeigt die fünf Spieler, die im Shop am meisten ausgegeben haben, mit ihren Skins und Summen in der Währung des Shops. Erstattete Bestellungen und Bestellungen, die in einer vom Shop nicht mehr genutzten Währung bezahlt wurden, zählen nicht mit. Ob der Bereich sichtbar ist, hängt vom Theme ab.",
      },
      { type: "heading", text: "Das Kleingedruckte" },
      {
        type: "p",
        text: "Die Fußzeile jedes Shops enthält den Satz „quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.“ (auf Englisch, in der von Mojang verlangten Formulierung) und Links zu AGB, Datenschutzerklärung und Cookie-Richtlinie. Neben dem Zahlungs-Button erfährt der Spieler, dass er bei dir, dem Shop-Inhaber, kauft und quickshop die Zahlung abwickelt.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Verkauf",
    slug: "themes",
    title: "Themes",
    summary: "Ändere das Aussehen deines Shops.",
    blocks: [
      {
        type: "p",
        text: "Öffne „Designs“ im Dashboard-Menü, um den Theme-Store zu durchsuchen. Suche nach Name, Autor, Beschreibung oder Tag, filtere nach „Alle“, „Kostenlos“, „Premium“, „In Benutzung“ oder einem Tag und sortiere nach „Empfohlen“, „Name A bis Z“ oder „Neueste Version“.",
      },
      {
        type: "p",
        text: "Öffne ein Theme, um Screenshots, eine Live-Vorschau und einen Vergleich nebeneinander („Nebeneinander vergleichen“) zu sehen. Wähle unter „IN EINEM SHOP INSTALLIEREN“ den Shop und, falls das Theme eine hat, die Farbpalette und bestätige dann. Der Shop ändert sich sofort; Produkte, Bestellungen und Einstellungen bleiben unverändert.",
      },
      {
        type: "list",
        items: [
          "Mit der Installation des ersten Themes öffnet der neue Shop für Spieler.",
          "Nur der Shop-Inhaber kann ein Theme installieren oder die Palette wechseln. Teammitglieder können die Vorschau ansehen, aber nicht installieren.",
          `Eine Palette ist ein anderer Farbsatz für dasselbe Layout. Ein Theme hat eine Standardpalette und bis zu ${MAX_PALETTES} zusätzliche. Paletten wechselst du jederzeit in den „Einstellungen“ des Shops.`,
          "Ein Theme mit der Markierung „Eingestellt“ funktioniert dort weiter, wo es installiert ist, aber nach einem Wechsel zu einem anderen kommst du nicht mehr zu ihm zurück.",
        ],
      },
      { type: "heading", text: "Premium-Themes" },
      {
        type: "p",
        text: "Themes, die im Theme-Store als „Premium“ markiert sind, derzeit Forge, Nebula, Obsidian, Prism und Realm, gehören zu den Tarifen Pro und Network auf dem Konto des Shop-Inhabers, bezahlt oder gewährt.",
      },
      {
        type: "list",
        items: [
          "Free-Konten können sie öffnen, die Live-Vorschau ansehen und vergleichen, aber nicht installieren.",
          "Kein Tarif erlaubt es, ein Premium-Theme als Ausgangspunkt in „Eigenes gestalten“ zu nutzen, und ein Entwurf, der mit einem solchen Theme begonnen wurde, lässt sich nicht einreichen.",
          "Look funktioniert auf Premium-Themes genauso wie auf jedem anderen.",
          "Endet der bezahlte Tarif des Inhabers, behalten seine Shops das Premium-Theme, zeigen aber das Standard-Aussehen, bis der Inhaber wieder Pro oder Network hat.",
          "Dasselbe gilt, wenn ein gewährtes Pro oder Network endet.",
        ],
      },
      { type: "note", text: "Ein Shop, dessen Theme der Autor entfernt hat, läuft ebenfalls mit dem Standard-Aussehen weiter. Ein anderes Theme kannst du jederzeit installieren." },
    ],
  },
  {
    section: "Verkauf",
    slug: "look",
    title: "Aussehen (Look)",
    summary: "Passe den Shop mit jedem Theme an dich an.",
    blocks: [
      {
        type: "p",
        text: "Öffne „Aussehen“ im Shop-Menü oder „Aussehen anpassen“ in den „Einstellungen“ des Shops. Look ändert genau diesen einen Shop auf Basis des Themes, ohne dass du ein eigenes Theme bauen musst, und funktioniert mit jedem Theme, auch Premium, in jedem Tarif. Ändern kann es nur der Shop-Inhaber; Teammitglieder sehen es nur lesend.",
      },
      {
        type: "list",
        items: [
          "„Farben“: die Paletten des Themes sowie deine eigenen Akzent- und Hervorhebungsfarben. Beim Akzent siehst du, wie gut lesbar er auf dem Seitenhintergrund ist.",
          "„Typografie“: Schriften für Text und Überschriften.",
          "„Kopfzeile“: Kopfstil, fixierter Kopf und Stil des Willkommensbereichs.",
          "„Produkte“: Layout, Spaltenzahl, Kartenstil, Produktkarte und Preisplakette.",
          "„Navigation und Buttons“: Kategorienavigation, Stil und Form der Buttons.",
          "„Bereiche“: Reihenfolge der Shop-Bereiche.",
          "„Fußzeile und Bewegung“: Stil der Fußzeile und Einblendanimationen.",
        ],
      },
      {
        type: "p",
        text: "Die Vorschau neben den Einstellungen ist dein echter Shop mit deinen Produkten, am Computer oder am Handy. Änderungen sind dort sofort zu sehen, die Spieler sehen sie aber erst nach einem Klick auf „Speichern“ (Strg+S). „Design-Standard“ bei einer Einstellung stellt den Wert aus dem Theme wieder her; „Alles zurücksetzen“ löscht alle Änderungen. Beim Verlassen mit ungespeicherten Änderungen kommt eine Rückfrage.",
      },
      { type: "note", text: "Dein Look bleibt nach einem Paletten-Wechsel und nach einem Theme-Update erhalten. Er gilt für das Theme, das der Shop gerade nutzt, schau also nach einem Theme-Wechsel noch einmal in Look." },
    ],
  },
  {
    section: "Verkauf",
    slug: "theme-editor",
    title: "Eigenes Theme entwerfen",
    summary: "Baue ein Theme und reiche es für den Theme-Store ein.",
    blocks: [
      {
        type: "p",
        text: "Klicke im Theme-Store auf „Eigenes gestalten“. Entwürfe sieht nur du, und sie ändern nie einen laufenden Shop; du kannst bis zu 20 haben. Beginne mit „Leer“ oder mit einem kostenlosen Theme. Premium-Themes können in keinem Tarif Ausgangspunkt sein, und ein Entwurf, der mit einem solchen Theme begonnen wurde, lässt sich nicht einreichen.",
      },
      {
        type: "p",
        text: "Der Editor gruppiert alle Optionen: „Details“ (Name, Slug, Beschreibung, Version, Tags), „Farben“, „Paletten“, „Typografie“, „Layout“ (Kopf, Willkommensbereich, Produktlayout und Spalten, Reihenfolge der Bereiche), „Komponenten“ (Buttons, Felder, Karten, Rundungen, Bewegung), „Responsiv“ und „Eigenes CSS“. Die Vorschau daneben nutzt Beispielprodukte in Breiten für Computer, Tablet und Handy. Änderungen werden automatisch gespeichert, Strg+S / Cmd+S speichert sofort, und „Auf Basis zurücksetzen“ geht zurück zu dem Theme, mit dem der Entwurf begonnen hat.",
      },
      { type: "heading", text: "Regeln für eigenes CSS" },
      {
        type: "list",
        items: [
          "Jeder Selektor beginnt mit .qs-store und nutzt die Klassen des Shops selbst. Keine IDs, kein * und kein !important.",
          "Nicht erlaubt: url(), @import, @font-face, position fixed oder sticky, content in Anführungszeichen und alles andere, was Dateien lädt.",
          "@media ist die einzige @-Regel, mit höchstens 4 Abfragen in einer Regel. @-Regeln lassen sich nicht verschachteln.",
          "Bis zu 64 KB CSS. Fehler stehen unter dem Editor, zusammen mit dem, was zu korrigieren ist.",
        ],
      },
      { type: "heading", text: "So kommt ein Theme in den Theme-Store" },
      {
        type: "p",
        text: "Ein Entwurf lässt sich nicht direkt auf einem Shop installieren. Verbinde GitHub („GitHub verbinden“) und klicke dann auf „Zur Prüfung einreichen“: quickshop öffnet unter deinem GitHub-Namen einen Pull Request im öffentlichen Repository quickshop-themes. Das Theme durchläuft „Eingereicht“, „In Prüfung“, „Genehmigt“ und „Veröffentlicht“; eine Ablehnung kommt mit einer Notiz und gibt den Entwurf wieder zum Bearbeiten frei. Nach der Veröffentlichung ist es ein kostenloses Theme im Store, das jeder, auch du, installieren kann. „Status aktualisieren“ unter „Meine Einreichungen“ prüft den Pull Request; schließt du ihn auf GitHub, wird die Einreichung zurückgezogen.",
      },
      {
        type: "p",
        text: "Um ein Theme zu entfernen, lösche es aus den Entwürfen oder nutze „Löschung anfordern“ unter „Meine Einreichungen“. Ein veröffentlichtes Theme verschwindet sofort aus dem Theme-Store und wird nach Bestätigung durch einen Administrator gelöscht; Shops, die es nutzen, wechseln zum Standard-Aussehen.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Unterstützte Plattformen",
    summary: "Auf welchen Servern, Proxys und Versionen das Plugin läuft.",
    blocks: [
      {
        type: "p",
        text: "Eine JAR-Datei des Plugins unterstützt alle unterstützten Plattformen. Sie ist für Java 8 gebaut und lädt daher auf alten wie neuen Servern; nur der Teil für Velocity braucht Java 17. Unterstützt wird ausschließlich Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Plattform", "Versionen", "Wo installieren"],
        rows: [
          ["Spigot und Paper sowie ihre Forks", "Minecraft 1.8.8 und neuer", "Auf jedem Server, der Bestellungen ausliefert."],
          ["Folia", "1.20.1 und neuer", "Auf jedem Server, der Bestellungen ausliefert. Das Plugin erkennt Folia selbst und nutzt dessen Scheduler."],
          ["Velocity", "Gebaut für die Velocity-API 3.4, Java 17", "Optional, auf dem Proxy, für Produkte, deren Befehle Proxy-Befehle sind. Backend-Server brauchen weiterhin das Plugin."],
          ["BungeeCord und Waterfall", "Kein Plugin auf dem Proxy", "Nicht auf dem Proxy. Installiere es auf jedem Backend-Server."],
        ],
      },
      {
        type: "p",
        text: "Der Shop nimmt nur Namen aus der Java Edition an: 3 bis 16 Buchstaben, Ziffern oder Unterstriche. Namen mit Leerzeichen oder einem Punkt am Anfang, wie sie Bedrock-Spieler oft haben, werden abgelehnt.",
      },
      { type: "heading", text: "BungeeCord- und Waterfall-Netzwerke" },
      {
        type: "steps",
        items: [
          "Lass den Proxy unverändert. Es gibt keine Plugin-Version für BungeeCord oder Waterfall.",
          "Lege dieselbe JAR-Datei in den Ordner plugins jedes Backend-Servers, der Bestellungen ausliefern soll, mit demselben shopId und API-Schlüssel auf jedem.",
          "Füge im Shop für jedes Backend einen Servermodus mit dessen interner Adresse hinzu und setze auf jedem Backend serverInternalIp auf diese Adresse.",
          "Weise jedem Produkt einen Modus zu, damit jede Bestellung auf ihrem Backend läuft. Siehe [Server- und Netzwerkmodi](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Befehle laufen immer in der Konsole des Backend-Servers. Eine Belohnung für alle Server des Netzwerks braucht einen Befehl, der vom Backend aus funktioniert, zum Beispiel einen LuckPerms-Befehl, wenn LuckPerms die Daten zwischen deinen Backends teilt.",
      },
      { type: "heading", text: "Velocity-Netzwerke" },
      {
        type: "p",
        text: "Installiere das Plugin wie oben auf jedem Backend. Dieselbe JAR-Datei kannst du zusätzlich auf den Velocity-Proxy legen, für Produkte, deren Befehle Proxy-Befehle sind, und dem Proxy einen eigenen Modus geben. Siehe [Plugin installieren](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Plugin installieren",
    summary: "Verbinde deinen Server mit quickshop.",
    blocks: [
      {
        type: "p",
        text: "Das Plugin läuft auf deinem Server, fragt quickshop regelmäßig nach bezahlten Bestellungen und führt deren Befehle aus. Eine JAR-Datei läuft auf Spigot, Paper und ihren Forks ab Minecraft 1.8.8, auf Folia ab 1.20.1 und auf Velocity-Proxys (gebaut für die Velocity-API 3.4, Java 17). Bei BungeeCord und Waterfall installierst du sie auf den Backend-Servern, nicht auf dem Proxy (siehe [Unterstützte Plattformen](#platforms)). Du lädst sie mit dem Button „Herunterladen“ auf der Shop-Seite herunter oder aus den Plugin-Releases auf GitHub.",
      },
      {
        type: "steps",
        items: [
          "Lege die JAR-Datei in den Ordner plugins des Servers und starte den Server einmal, damit er plugins/quickshop/config.yml anlegt.",
          "Erstelle einen API-Schlüssel: „Schlüssel für diesen Shop erstellen“ auf der Seite „Einstellungen“ des Shops (funktioniert nur für diesen Shop) oder „Neuer Schlüssel“ auf der Seite „Konto“ (funktioniert für jeden Shop, den du besitzt oder mitverwaltest). Kopiere ihn sofort - er wird nur einmal angezeigt.",
          "Kopiere die Shop-ID mit dem Button „ID kopieren“ auf derselben Seite „Einstellungen“.",
          "Füge beides in config.yml als shopId und apiKey ein.",
          "Gib /quickshop reload ein oder starte den Server neu.",
          "Gib /quickshop test ein. Die Antwort „Connected to the API successfully.“ heißt, dass alles bereit ist.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<kopierter Schlüssel>'" },
      {
        type: "p",
        text: "/quickshop test braucht die Berechtigung quickshop.test, die Operatoren standardmäßig haben, und funktioniert auch in der Konsole. „Couldn't connect. Check your shopId and apiKey.“ heißt, dass quickshop dieses Paar abgelehnt hat: Der Schlüssel ist falsch oder gelöscht, die Shop-ID hat einen Tippfehler, oder der Schlüssel gehört zu einem anderen Shop. Dieselbe Meldung erscheint, wenn quickshop mit einem Fehler antwortet. Sind beide richtig, versuche es also etwas später noch einmal. Mehr als 20 Tests pro Minute für einen Shop ergeben „quickshop is rate limiting this shop right now.“ mit der Angabe, wie lange du warten musst.",
      },
      {
        type: "p",
        text: "„Einstellungen“ und die Seite „Konto“ zeigen, wann sich das Plugin zuletzt mit quickshop verbunden hat: „Plugin connected, last seen ...“, „Last contact ...“ (mehr als einen Tag her, der Server ist also wohl aus) oder „Noch kein Plugin verbunden“. Ein Schlüssel mit der Angabe „Nie benutzt“ hat quickshop nie erreicht.",
      },
      {
        type: "note",
        text: "Halte den API-Schlüssel geheim. quickshop speichert nur seinen Fingerabdruck, deshalb ist der vollständige Schlüssel nur einmal sichtbar. Verlierst du ihn, lösche ihn auf der Seite „Konto“ und erstelle einen neuen.",
      },
      { type: "heading", text: "Auf dem Velocity-Proxy" },
      {
        type: "p",
        text: "Dieselbe JAR-Datei läuft auch auf dem Proxy, für Produkte, deren Befehle Proxy-Befehle sind, zum Beispiel lpv user {player} parent add vip für LuckPerms auf Velocity. Die Backend-Server liefern ihre Bestellungen weiterhin mit der JAR-Datei in ihrem eigenen Ordner plugins aus.",
      },
      {
        type: "steps",
        items: [
          "Lege die JAR-Datei in den Ordner plugins des Proxys und starte den Proxy einmal, damit er plugins/quickshop/config.yml anlegt.",
          "Trage shopId und apiKey genauso ein. Der Proxy kann denselben Schlüssel wie die Backends nutzen.",
          "Gib /quickshopv reload ein, dann /quickshopv test.",
        ],
      },
      { type: "p", text: "Der Proxy führt jeden Befehl in seiner eigenen Konsole aus. Liefern auch Backends Bestellungen aus, gib dem Proxy einen eigenen Servermodus, siehe [Server- und Netzwerkmodi](#server-modes)." },
      {
        type: "note",
        text: "Auf Folia musst du nichts zusätzlich einstellen: Das Plugin erkennt Folia selbst und nutzt dessen Regions-Scheduler. Folia führt jeden Konsolenbefehl in der globalen Region aus, daher muss ein Produktbefehl, der etwas am Spieler ändert, Folia selbst unterstützen.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Plugin-Konfiguration",
    summary: "Jede Option in config.yml und jeder Befehl.",
    blocks: [
      {
        type: "p",
        text: "Die Konfiguration liegt in plugins/quickshop/config.yml. Fehlende oder falsch geschriebene Schlüssel kehren beim Start und nach /quickshop reload zu den Standardwerten zurück, wobei auch ein neues Abfrageintervall sofort übernommen wird. Auf Velocity überschreibt das Plugin config.yml nie, deine Kommentare bleiben also: Ein fehlender oder fehlerhafter Schlüssel wird beim Start und nach /quickshopv reload ins Log geschrieben, und das Plugin nutzt den Standardwert.",
      },
      {
        type: "table",
        columns: ["Schlüssel", "Was er bewirkt", "Standard"],
        rows: [
          ["shopId", "Der Shop, für den dieser Server Bestellungen ausliefert. Kopiere ihn aus den „Einstellungen“ des Shops.", "leer"],
          ["apiKey", "Der API-Schlüssel dieses Shops. Solange einer von beiden leer ist, fragt das Plugin nichts ab.", "leer"],
          [
            "serverInternalIp",
            "Nur in Netzwerken: die interne Adresse des Modus dieses Servers, genau wie im Modus, z. B. 10.0.0.5:25565, oder proxy auf einem Velocity-Proxy, der Bestellungen ausliefert. Auf einem einzelnen Server leer lassen.",
            "leer",
          ],
          ["checkIntervalSeconds", "Wie oft nach neuen Bestellungen gefragt wird, in Sekunden.", "5, mindestens 3"],
          [
            "deliverToOfflinePlayers",
            "true liefert auch aus, wenn der Käufer offline ist; false hält die Bestellung zurück, bis der Käufer online ist: auf Spigot, Paper und Folia auf diesem Server, auf Velocity auf einem beliebigen Server des Netzwerks. Siehe [So funktioniert die Lieferung](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true gibt den Kauf an alle bekannt, auf Velocity an jeden Spieler im Netzwerk; false informiert nur den Käufer, und ist er offline, niemanden.", "true"],
          ["boughtMessage", "Zeilen, die beim Kauf gesendet werden. %player% ist der Käufer, %item% das Produkt. Eine leere Liste sendet nichts.", "Nachricht in 4 Zeilen"],
          ["debug", "Mehr Details im Serverlog.", "false"],
          ["update-check.enabled", "Sucht auf GitHub nach einer neueren Plugin-Version. Ergebnisse gehen nur in die Konsole.", "true"],
          ["update-check.interval-hours", "Stunden zwischen den Prüfungen; 0 prüft nur beim Start.", "24, im Bereich von 1 bis 720"],
          ["update-check.download", "Lädt zusätzlich eine neuere JAR-Datei nach plugins/quickshop/updates/ herunter und prüft sie. Du tauschst sie von Hand aus.", "false"],
        ],
      },
      { type: "heading", text: "Befehle" },
      {
        type: "table",
        columns: ["Befehl", "Was er bewirkt", "Berechtigung"],
        rows: [
          ["/quickshop help", "Listet die Befehle auf. /qs ist ein kürzerer Alias für /quickshop.", "keine"],
          ["/quickshop test", "Prüft, ob shopId und apiKey ein gültiges Paar bilden.", "quickshop.test (Operatoren)"],
          ["/quickshop reload", "Lädt config.yml neu.", "quickshop.reload (Operatoren)"],
          ["/quickshopv help, test, reload", "Dieselben Befehle auf dem Velocity-Proxy, damit sie /quickshop auf den Backends nie verdecken. /qsv ist ein kürzerer Alias.", "dieselben Berechtigungen"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin gibt beide Berechtigungen. Velocity kennt keine Operatoren, vergib sie dort also mit einem Berechtigungs-Plugin wie LuckPerms; die Konsole des Proxys kann diese Befehle immer ausführen. Das Plugin verbindet sich immer mit https://quickshop.kotelek.dev; es gibt keine Adresse zum Einstellen. Der alte Schlüssel apiBaseUrl wird ignoriert, und Spigot, Paper und Folia entfernen ihn zusätzlich aus der Konfiguration.",
      },
      { type: "heading", text: "Updates" },
      {
        type: "p",
        text: "Ist update-check.enabled eingeschaltet, fragt das Plugin GitHub nach dem neuesten Release des quickshop-Plugins, überspringt Testversionen und schreibt nur in die Konsole, wenn es ein neueres gibt. Nichts ändert sich von selbst.",
      },
      {
        type: "p",
        text: "Mit update-check.download: true lädt das Plugin zusätzlich die neue JAR-Datei nach plugins/quickshop/updates/ herunter und prüft sie: SHA-256 gegen die Prüfsumme, die GitHub für das Release veröffentlicht (übersprungen, wenn das Release keine hat), die Größe und ob es eine echte Plugin-Datei ist. Es ersetzt nie die laufende JAR-Datei. Zum Aktualisieren stoppst du den Server, tauschst die JAR-Datei im Ordner plugins aus und startest den Server neu.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "So funktioniert die Lieferung",
    summary: "Was nach einem Kauf passiert.",
    blocks: [
      {
        type: "p",
        text: "Bestätigt Stripe die Zahlung, erfasst quickshop die Bestellung samt ihren Befehlen. Alle paar Sekunden (checkIntervalSeconds) fragt das Plugin nach nicht gelieferten Bestellungen, übernimmt jede davon (quickshop markiert sie sofort als geliefert, sodass kein anderer Server sie nimmt) und führt dann ihre Befehle in der Konsole aus. Eine bezahlte Bestellung kommt meist in wenigen Sekunden im Spiel an.",
      },
      {
        type: "list",
        items: [
          "Server beim Kauf aus: Die Bestellung wartet bei quickshop und wird geliefert, sobald das Plugin das nächste Mal fragt.",
          "Käufer offline: Standardmäßig wird die Bestellung trotzdem geliefert. Siehe unten „Wenn der Käufer offline ist“.",
          "Jeder Befehl jedes Produkts läuft einmal pro gekauftem Stück, der Reihe nach, höchstens 50 Befehle pro Server-Tick. Ein Befehl, der fehlschlägt, kommt ins Log, und der Rest läuft trotzdem.",
          "Nach dem Kauf sendet das Plugin boughtMessage an alle oder nur an den Käufer.",
          "Auf dem Velocity-Proxy laufen Bestellungen nacheinander in der Proxy-Konsole, und ein Befehl, der länger als 30 Sekunden dauert, wird ins Log geschrieben, bevor der nächste startet.",
          "Eine Bestellung, deren Spielername kein gültiger Minecraft-Name ist, wird nie ausgeführt und bleibt ungeliefert; sie kommt einmal ins Log.",
          "Erstattete Bestellungen werden nie geliefert. Eine Bestellung mit offenem Streitfall wird angehalten, bis Stripe den Streitfall schließt.",
        ],
      },
      { type: "heading", text: "Wenn der Käufer offline ist" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, die Standardeinstellung, führt die Befehle auch aus, wenn der Käufer nicht online ist. Ein Befehl, der einen Spieler im Spiel braucht, zum Beispiel give, funktioniert bei einem Offline-Spieler nicht, nutze also Befehle, die für Offline-Spieler funktionieren, etwa LuckPerms-Befehle.",
          "Bei false prüft das Plugin das vor der Übernahme: Die Bestellung eines Offline-Käufers bleibt bei quickshop als „Wartet“ und wird bei den nächsten Abfragen erneut geprüft, und sie wird geliefert, wenn das Plugin sie antrifft, während der Käufer online ist.",
          "Auf Spigot, Paper und Folia bedeutet online auf diesem Server, im Netzwerk muss der Käufer also auf dem Backend sein, das die Bestellung ausliefert. Auf dem Velocity-Proxy bedeutet es auf einem beliebigen Server des Netzwerks.",
          "Diese Einstellung gilt pro Server, in dessen config.yml, und betrifft jede Bestellung, die dieser Server ausliefert. Für ein einzelnes Produkt lässt sie sich nicht setzen.",
          "Verlässt der Käufer das Spiel zwischen der Übernahme und der Ausführung der Befehle, wartet die Bestellung im Lieferjournal des Plugins, obwohl das Dashboard schon „Ausgeliefert“ zeigt, und läuft, wenn er zurückkehrt. Füllen 256 solcher Bestellungen das Journal, werden die ältesten trotzdem geliefert, mit einer Warnung in der Konsole.",
        ],
      },
      { type: "heading", text: "Einmal übernommen" },
      {
        type: "p",
        text: "Jede Übernahme hat einen Token, den das Plugin in plugins/quickshop/delivery-journal.json speichert, bevor es fragt. Geht die Antwort auf eine Übernahme unterwegs verloren, übernimmt das Plugin die Bestellung mit demselben Token erneut. Stürzt der Server mitten in einer Bestellung ab, macht das Plugin beim zuletzt gespeicherten Befehl weiter, und ein Befehl, der im Moment des Absturzes lief, wird nicht noch einmal ausgeführt: Er steht im Server-Log, damit du ihn prüfen und selbst ausführen kannst. Eine Bestellung, deren Journal nach der Übernahme verloren geht, wird als geliefert markiert, aber nicht ausgeführt; halte plugins/quickshop deshalb auf einem Datenträger, der einen Neustart übersteht. Ein anderer Server oder eine Übernahme ohne Token bekommt die Antwort, dass die Bestellung schon geliefert wurde. Bearbeite das Journal nicht, während der Server läuft.",
      },
      {
        type: "note",
        text: "Das Plugin liest Bestellungen seitenweise mit höchstens 50 Stück und höchstens 512 KiB. Eine Bestellung, die für eine Seite zu groß ist, wird ohne Befehle aufgelistet und nie übernommen: Führe ihre Befehle selbst aus und nutze dann „Als ausgeliefert markieren“ in der Bestellung. Die Bestellungen dahinter werden normal geliefert.",
      },
      { type: "p", text: "Die Bestellseite im Dashboard zeigt „Ausgeliefert“ mit Uhrzeit oder „Nicht ausgeliefert“, den Server, an den die Bestellung geleitet wird, und die genauen Befehle, die sie enthält." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Server- und Netzwerkmodi",
    summary: "Bestellungen in einem BungeeCord-, Waterfall- oder Velocity-Netzwerk leiten.",
    blocks: [
      {
        type: "p",
        text: "Hast du ein Netzwerk mit mehreren Backend-Servern - SkyBlock, BedWars und so weiter - hinter BungeeCord, Waterfall oder Velocity? Öffne im Shop „Servermodi“ und lege für jeden einen Modus an: Logo, „Name des Modus“ und „Interne Adresse“ dieses Backend-Servers.",
      },
      {
        type: "steps",
        items: [
          "Lege pro Backend-Server einen Modus an, jeweils mit seiner internen Adresse, zum Beispiel 10.0.0.5:25565.",
          "Installiere das Plugin auf jedem Backend-Server, mit demselben shopId.",
          "Setze in der Konfiguration jedes Servers serverInternalIp auf die Adresse dieses Servers. Sie muss genau zum Modus passen - derselbe Text, dieselbe Groß- und Kleinschreibung, derselbe Port.",
          "Weise jedem Produkt einen „Servermodus“ zu.",
        ],
      },
      {
        type: "p",
        text: "Jede Bestellung wird an die Adresse des Modus ihrer Produkte geleitet, und ein Backend führt nur Bestellungen aus, die an es gerichtet sind. Im Shop wählen die Spieler einen Modus und sehen dessen Produkte; Modi ohne Produkte werden nicht angezeigt. Ein Warenkorb kann Produkte aus mehreren Modi enthalten; die Bestellung wird dann in einen Teil pro Server aufgeteilt.",
      },
      {
        type: "p",
        text: "Ändert sich ein Modus während einer Zahlung, kann eine bezahlte Bestellung Produkte für mehrere Server enthalten. quickshop teilt sie dann auf: Jeder Server bekommt nur die Befehle seiner Produkte, als eigene Lieferung, und die Bestellung hat den Status „Ausgeliefert“, sobald jeder Teil geliefert wurde. Die Bestellseite listet die Teile unter „AUSLIEFERUNGEN“ auf. Das funktioniert mit jeder Plugin-Version.",
      },
      { type: "heading", text: "Lieferung auf dem Velocity-Proxy" },
      {
        type: "p",
        text: "Auf Velocity kann das Plugin auch auf dem Proxy selbst laufen, für Produkte, deren Befehle Proxy-Befehle sind, zum Beispiel lpv user {player} parent add vip. Lege einen Modus für den Proxy mit einer internen Adresse an, zum Beispiel proxy, setze serverInternalIp: 'proxy' in der config.yml des Proxys und weise jedem Produkt einen Modus zu. Ohne das kann der Proxy eine für ein Backend bestimmte Bestellung übernehmen, und ein Befehl wie give existiert in der Proxy-Konsole nicht.",
      },
      {
        type: "p",
        text: "Der Proxy führt nur Bestellungen seines Modus und Bestellungen ohne Modus aus und betrachtet einen Käufer als online, wenn er auf einem beliebigen Server des Netzwerks ist. Die Backends behalten ihre Modi wie oben.",
      },
      { type: "heading", text: "Regeln, die du kennen solltest" },
      {
        type: "list",
        items: [
          "Ein Produkt ohne Modus („Kein bestimmter Modus, erscheint unter Alle“) hat keine Adresse. Seine Bestellungen gehen an das Backend, das sie zuerst übernimmt. Weise in einem Netzwerk jedem Produkt einen Modus zu, es sei denn, jeder Server kann es ausliefern.",
          "Ein Backend mit leerem serverInternalIp führt jede Bestellung aus, auch die an andere Server gerichteten. Setze es in einem Netzwerk auf jedem Backend.",
          "Ein Modus ohne interne Adresse verhält sich wie kein Modus: Seine Bestellungen liefert ein beliebiger Server aus. Nutze das, um Produkte im Shop zu gruppieren, ohne Bestellungen zu leiten.",
          "Ändert sich die Adresse eines Modus, ziehen seine wartenden Bestellungen auf die neue Adresse um, und das Dashboard nennt, wie viele es waren. Bestellungen, die das Plugin schon übernommen hat, bleiben dort, wo sie ausgeführt wurden. Setze auch serverInternalIp auf dem Server auf die neue Adresse. Nutzt ein anderer Modus noch die alte Adresse, ziehen nur Bestellungen um, die ausschließlich aus Produkten dieses Modus bestehen.",
          "Das Löschen eines Modus verschiebt seine Produkte nach „Alle“, ohne Modus.",
          "Bis zu 30 Modi pro Shop, Namen bis zu 40 Zeichen, Adressen bis zu 100.",
        ],
      },
      { type: "note", text: "Ein einzelner Server braucht nichts davon - lass „Servermodi“ und serverInternalIp leer, und jede Bestellung wird auf diesem einen Server geliefert." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Live-Spielerzahl",
    summary: "Zeige, wie viele Spieler online sind.",
    blocks: [
      {
        type: "p",
        text: "Setze in den „Einstellungen“ des Shops die „Netzwerkadresse“ - die öffentliche Adresse, über die Spieler beitreten (in einem Netzwerk dein Proxy, zum Beispiel play.deinserver.de). Die Shop-Seite zeigt dann, wie viele Spieler online sind, und den Button „IP kopieren“. Lass das Feld leer, um beides auszublenden.",
      },
      {
        type: "p",
        text: "Die Zahl stammt von einem öffentlichen Minecraft-Server-Statusdienst, wird etwa eine Minute zwischengespeichert und aktualisiert sich selbst, solange die Seite geöffnet ist. Ist der Server nicht erreichbar, wird die Zahl ausgeblendet und nur die Adresse bleibt sichtbar.",
      },
      { type: "note", text: "Das ist die öffentliche Adresse, nicht die interne Adresse eines Servermodus." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "API-Schlüssel",
    summary: "Was ein Schlüssel kann und welche API hinter dem Plugin steht.",
    blocks: [
      {
        type: "table",
        columns: ["Schlüssel", "Wo", "Gilt für"],
        rows: [
          ["Shop-Schlüssel", "„Einstellungen“ des Shops, „Schlüssel für diesen Shop erstellen“", "Nur diesen Shop."],
          ["Konto-Schlüssel", "„Konto“, „API-Schlüssel“, „Neuer Schlüssel“", "Jeden Shop, den du besitzt oder mitverwaltest, jetzt und künftig."],
        ],
      },
      {
        type: "list",
        items: [
          "Du kannst bis zu 10 Schlüssel haben und bis zu 10 pro Stunde erstellen. Ein Schlüssel hat 64 Zeichen; quickshop speichert nur seinen Fingerabdruck und die ersten 8 Zeichen, deshalb ist er nur einmal vollständig sichtbar.",
          "Die Seite „Konto“ listet jeden Schlüssel mit Geltungsbereich („Alle deine Shops“ oder „Nur“ und der Shop-Name) und dem Datum der letzten Nutzung auf. Ein dort gelöschter Schlüssel funktioniert sofort nicht mehr.",
          "Ein Schlüssel kann nur nicht gelieferte Bestellungen auflisten, sie übernehmen, einen fehlgeschlagenen Befehl melden und die Verbindung testen. Er ändert keine Produkte, erstattet nichts und sieht keine Auszahlungen.",
          "Der Zugriff wird bei jeder Anfrage geprüft: Ein Schlüssel funktioniert nicht mehr für einen Shop, den du verlässt. Schlüssel werden mit dem Konto gelöscht und Shop-Schlüssel mit dem Shop.",
        ],
      },
      { type: "heading", text: "Für eigene Tools" },
      { type: "p", text: "Das Plugin nutzt vier Endpunkte, und du kannst sie ebenfalls aufrufen. Sende den Schlüssel im Header x-api-key." },
      {
        type: "table",
        columns: ["Endpunkt", "Was er bewirkt"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Prüft Schlüssel und Shop-ID. Antwortet mit dem Shop-Namen."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Nicht gelieferte, nicht erstattete Bestellungen ohne Streitfall, älteste zuerst: id, product, nickname, server und actions (Befehle). Optional limit (1 bis 50), ip (nur Bestellungen für diese Adresse oder ohne Adresse sowie der Teil dieses Servers bei Bestellungen für mehrere Server) und cursor (next_cursor von der vorherigen Seite).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Übernimmt eine Bestellung: JSON { shop_id, order_id, claim_token }. Antwortet mit claimed: true, 409 already_delivered, refunded, disputed oder oversized, 404 Order not found oder 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Eine Bestellung, deren Produkte an mehrere Server gehen, wird als ein Eintrag pro Server aufgelistet, mit der ID <order id>~<part>; jeden übernimmst du wie eine normale Bestellung. Die Übernahme der reinen Bestell-ID wird mit 409 abgelehnt.",
      },
      {
        type: "p",
        text: "Fehler: 400 bei fehlender oder fehlerhafter shop_id, order_id oder claim_token, 401 Missing API key oder Invalid API key, 404 No shop with that id for this key und 429 mit dem Header Retry-After (in Sekunden), wenn ein Shop zu oft fragt: 20 Tests, 180 Bestelllisten und 300 Übernahmen pro Minute, gemeinsam für alle Server des Shops. Letzte Nutzung und letzter Kontakt ändern sich nur bei Anfragen, die die Prüfung von Schlüssel und Limit bestehen.",
      },
      { type: "heading", text: "Berichte neuerer Plugins" },
      { type: "p", text: "Neuere Plugin-Versionen können quickshop etwas mehr mitteilen. Das ist alles optional: Plugin-Versionen vor 1.10.0 senden nichts davon und funktionieren unverändert. Die Bestellabfrage kann diese Parameter anhängen; quickshop speichert sie höchstens einmal pro Minute und Server und zeigt sie auf der Seite „Server“ des Shops. Einen Wert, den quickshop nicht lesen kann, verwirft es, und die Abfrage antwortet trotzdem wie gewohnt." },
      {
        type: "table",
        columns: ["Parameter", "Wert"],
        rows: [
          ["players", "Spieler online, eine ganze Zahl bis 100.000."],
          ["max_players", "Spielerplätze, eine ganze Zahl bis 100.000. Ist players höher, wird players verworfen."],
          ["platform", "Die Server-Software, zum Beispiel Paper 1.21.4: bis zu 40 Buchstaben, Ziffern, Leerzeichen und . _ ( ) + / -"],
          ["version", "Die Plugin-Version: bis zu 32 Buchstaben, Ziffern und . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail meldet, dass das Ausführen einer Bestellung fehlgeschlagen ist: JSON { shop_id, order_id, claim_token, error }, wobei order_id auch ein Eintrag <order id>~<part> sein kann. Mit dem Token der Übernahme einer Bestellung oder eines Teils gilt die Bestellung mit dem Fehler wieder als nicht geliefert und wird nicht erneut ausgeführt, bis der Verkäufer die Lieferung wiederholt oder sie als geliefert markiert. Ohne Token bleibt eine noch nicht übernommene Bestellung offen, das Plugin versucht sie also bei einer späteren Abfrage erneut. Der Verkäufer sieht den Fehler auf der Seite der Bestellung als „LETZTER FEHLER“ und in ihrem Verlauf. Derselbe Fehler wird bei erneuter Meldung nur einmal festgehalten. Die Antwort ist recorded: true oder false, 409 already_delivered, refunded oder disputed oder 404 Order not found; erlaubt sind 120 Meldungen pro Minute und Shop." },
    ],
  },

  {
    section: "Bestellungen und Geld",
    slug: "orders",
    title: "Bestellungen",
    summary: "Verfolge jeden Verkauf von der Zahlung bis zur Lieferung.",
    blocks: [
      {
        type: "p",
        text: "Öffne im Shop „Bestellungen“, um seine Bestellungen von den neuesten an zu sehen, oder „Letzte Bestellungen“ auf der Startseite des Dashboards für alle deine Shops. Es werden 100 auf einmal geladen; „Ältere Bestellungen laden“ am Ende der Liste holt die nächsten 100. Suche nach Produkt, Spieler oder Bestell-ID und filtere nach Status, innerhalb der geladenen Bestellungen. Die Kacheln zählen die Bestellungen der Liste, und „Behaltener Umsatz in dieser Liste“ summiert die nicht erstatteten, getrennt für jede Währung.",
      },
      {
        type: "table",
        columns: ["Status", "Bedeutung"],
        rows: [
          ["„Wartet“", "Bezahlt, wartet auf die Lieferung durch das Plugin."],
          ["„Ausgeliefert“", "Das Plugin hat die Bestellung übernommen und führt ihre Befehle im Spiel aus."],
          ["„Fehlgeschlagen“", "Ein Befehl ist auf dem Server fehlgeschlagen. Behebe die Ursache und nutze dann „Auslieferung wiederholen“ oder markiere die Bestellung als geliefert."],
          ["„Zurückgehalten“", "Angehalten, weil die Zahlung im Streitfall ist. Das Plugin liefert sie nicht, bis Stripe den Streitfall schließt."],
          ["„Erstattet“", "Das Geld ging an den Käufer zurück. Zählt nicht in die Summen und wird nie geliefert."],
        ],
      },
      {
        type: "p",
        text: "Die Bestellseite zeigt den Spielernamen, die Stripe-E-Mail des Käufers, die Summe, Bestell- und Lieferzeit, den Server, an den die Bestellung geleitet wird, die Bestell-ID und die Lieferbefehle. Kostenlose Bestellungen mit einem 100%-Code oder Gutschein haben die Summe 0 und keine E-Mail.",
      },
      { type: "heading", text: "Als geliefert markieren" },
      {
        type: "p",
        text: "Der Shop-Inhaber kann eine wartende Bestellung von Hand abschließen: wenn er die Items selbst ausgegeben hat oder das Plugin sie nicht liefern kann (zu groß für das Plugin oder eine Bestellung für mehrere Server aus der Zeit vor der Aufteilung von Bestellungen). „Als ausgeliefert markieren“ fragt nach einer Bestätigung und speichert die Bestellung dann als „Von Hand ausgeliefert“, mit Datum und Person. Das Plugin führt sie danach nie aus, auch wenn es sie schon in der Warteschlange hatte, und die Bestellung blockiert das Löschen des Shops nicht mehr. Das lässt sich nicht rückgängig machen, und erstattete Bestellungen sowie Bestellungen mit offenem Streitfall lassen sich so nicht markieren.",
      },
      { type: "note", text: "Einer Bestellung, die als „Wartet“ hängt, ist ein Abschnitt in der [Fehlerbehebung](#troubleshooting) gewidmet." },
    ],
  },
  {
    section: "Bestellungen und Geld",
    slug: "refunds-disputes",
    title: "Erstattungen und Streitfälle",
    summary: "Gib Geld zurück und bearbeite Rückbuchungen.",
    blocks: [
      {
        type: "p",
        text: "Auf der Bestellseite erstattet „Bestellung erstatten“ dem Käufer den vollen Betrag von deinem Stripe-Konto, und quickshop gibt dir seine Gebühr auf diesen Betrag zurück. Das lässt sich nicht rückgängig machen. Eine nicht gelieferte Bestellung wird nie mehr geliefert; im Spiel ausgegebene Items werden nicht automatisch entzogen, entferne sie also bei Bedarf selbst.",
      },
      {
        type: "list",
        items: [
          "Eine volle Erstattung im Stripe-Dashboard markiert die Bestellung hier ebenfalls als erstattet, gibt aber die Plattformgebühr nicht zurück; erstatte über quickshop, um die Gebühr zurückzubekommen. Eine teilweise Erstattung in Stripe lässt die Bestellung unverändert.",
          "Nach einer vollen Erstattung bekommt der Käufer eine E-Mail, dass das Geld zu ihm zurückkehrt. Hat die Zahlung eine Rechnung, erhält jede Erstattung eine Gutschriftsrechnung, auch eine teilweise und eine im Stripe-Dashboard ausgelöste, und die E-Mail verlinkt sie.",
          "Kostenlose Bestellungen haben keine Zahlung, daher gibt es nichts zu erstatten.",
          "Lehnt Stripe ab, wird nichts erstattet, und die Meldung nennt den Grund, zum Beispiel einen Zahlungsstreit oder ein zu niedriges Stripe-Guthaben.",
          "Teammitglieder können Bestellungen der Shops erstatten, die sie mitverwalten.",
        ],
      },
      { type: "heading", text: "Streitfälle" },
      {
        type: "p",
        text: "Bestreitet ein Käufer die Zahlung bei seiner Bank, hat die Bestellung den Status „Angefochten“ und wird, falls noch nicht geliefert, angehalten, damit nichts ausgegeben wird, solange das Geld im Streit ist. Antworte im Stripe-Dashboard vor der Frist von Stripe. Gewinnst du oder wird der Fall als Anfrage geschlossen, wird die angehaltene Bestellung freigegeben und geliefert; verlierst du, zählt die Bestellung als erstattet. Eine gelieferte Bestellung bleibt in beiden Fällen geliefert.",
      },
      { type: "note", text: "Du bist der Verkäufer von allem, was dein Shop verkauft, daher bearbeitest du Erstattungen und Rückbuchungen selbst, auf deinem eigenen Stripe-Konto." },
    ],
  },
  {
    section: "Bestellungen und Geld",
    slug: "fees-and-payouts",
    title: "Gebühren und Auszahlungen",
    summary: "Was du zahlst und wie du an dein Geld kommst.",
    blocks: [
      {
        type: "p",
        text: `Einen Shop zu eröffnen ist kostenlos. quickshop erhebt auf jeden Verkauf eine Plattformgebühr, die vom Tarif des Shop-Inhabers abhängt: ${FEE} bei Free, ${PRO_FEE} bei Pro und ${PLANS.NETWORK.feePercent === 0 ? "keine" : NETWORK_FEE} bei Network. Stripe berechnet zusätzlich seine Bearbeitungsgebühr, die von deinem Stripe-Guthaben abgezogen wird. Die Seite „Guthaben“ zeigt die für dich geltende Gebühr, auch einen individuellen Satz, falls er mit dir vereinbart wurde.`,
      },
      {
        type: "p",
        text: "Stripe zieht die Plattformgebühr im Moment des Verkaufs ab, später ist also nichts zu zahlen. Die Erstattung einer Bestellung über quickshop gibt dir die Gebühr zurück. Kostenlose Bestellungen haben keine Gebühren. Jeden Monat bekommst du ein Dokument mit den Gebühren, die du im Vormonat gezahlt hast; siehe [Rechnungen und Belege](#invoices).",
      },
      {
        type: "p",
        text: "Stripe zahlt das Guthaben automatisch nach seinem üblichen Zeitplan auf dein Bankkonto aus. Es gibt keine Auszahlungsanträge und kein Warten auf quickshop. „Guthaben“ zeigt deinen Umsatz in jeder Währung nach Erstattungen und deine letzten 30 Tage.",
      },
      { type: "note", text: "Du bist der Verkäufer von allem, was dein Shop verkauft, daher erledigst du Steuern, Erstattungen und Rückbuchungen auf deiner Seite und in deinem Stripe-Dashboard." },
    ],
  },
  {
    section: "Bestellungen und Geld",
    slug: "invoices",
    title: "Rechnungen und Belege",
    summary: "Welche Dokumente du und deine Käufer bekommen.",
    blocks: [
      {
        type: "p",
        text: "Dokumente gibt es für drei Arten von Zahlungen: das, was Spieler an deine Shops zahlen, wo du der Verkäufer bist, und das, was du für den Tarif und für Gebühren auf deine Verkäufe zahlst, wo quickshop der Verkäufer ist.",
      },
      { type: "heading", text: "Belege für Käufer" },
      {
        type: "list",
        items: [
          "Jede bezahlte Bestellung bekommt von quickshop eine Bestätigungs-E-Mail an die Adresse, die der Käufer bei Stripe angegeben hat: Artikel, Summe, Bestell-ID und ein Link zum Stripe-Beleg, der den Namen deiner Firma und die öffentlichen Angaben aus deinem Stripe-Konto zeigt.",
          "Stripe kann auch einen eigenen Beleg senden. Schalte im Stripe-Dashboard „Successful payments“ und „Refunds“ unter „Settings“, „Customer emails“ ein und stelle Branding und öffentliche Firmenangaben ein; das sehen die Käufer.",
          "Kostenlose Bestellungen haben keine Zahlung und daher keinen Beleg.",
        ],
      },
      { type: "heading", text: "Rechnungen für Käufer" },
      { type: "p", text: "Standardmäßig aus. Schalte „RECHNUNGEN FÜR KÄUFER“ auf der Seite „Guthaben“ ein, und Stripe stellt von deinem Stripe-Konto aus zu jeder Zahlung eine bezahlte Rechnung aus." },
      {
        type: "list",
        items: [
          "Die Zahlung fragt dann nach einer Rechnungsadresse und erlaubt den Kauf als Firma, mit Firmenname und USt-IdNr., die auf die Rechnung kommen.",
          "Die Rechnung nutzt deine Rechnungseinstellungen bei Stripe: Nummerierung und Präfix, Fußzeile, Branding und deine Steuernummer. Stelle sie im Stripe-Dashboard unter „Settings“, „Billing“, „Invoices“ ein, bevor du das einschaltest.",
          "Die Bestätigungs-E-Mail verlinkt das PDF der Rechnung. Stripe sendet die Rechnung auch selbst, wenn „Successful payments“ aktiv ist.",
          "Stripe berechnet für jede so ausgestellte Rechnung eine Gebühr, die von deinem Stripe-Guthaben abgezogen wird.",
          "Diese Einstellung gehört zu deinem Stripe-Konto und gilt daher auch für Verkäufe in quickpay, und sie wirkt für Zahlungen, die eine Minute nach der Änderung beginnen.",
          "Ist sie aus, bittet ein Käufer, der eine Rechnung braucht, dich darum, und du stellst sie in deiner Buchhaltungssoftware oder im Stripe-Dashboard aus. Die Bestellung zeigt seine E-Mail-Adresse.",
        ],
      },
      { type: "heading", text: "Erstattungen und Gutschriftsrechnungen" },
      {
        type: "p",
        text: "Eine volle Erstattung sendet dem Käufer eine E-Mail, dass das Geld zu ihm zurückkehrt, mit dem Stripe-Beleg. Hat die Zahlung eine Rechnung, stellt quickshop auf deinem Stripe-Konto zu jeder Erstattung eine Gutschriftsrechnung aus, auch zu Erstattungen aus dem Stripe-Dashboard, und die Erstattungs-E-Mail verlinkt sie. Teilerstattungen bekommen eine Gutschriftsrechnung über den erstatteten Betrag, ohne E-Mail. Eine Gutschriftsrechnung, die sich nicht ausstellen ließ, kommt ins Log und kann über die Rechnung im Stripe-Dashboard ausgestellt werden.",
      },
      { type: "heading", text: "Rechnungen für deinen Tarif" },
      {
        type: "list",
        items: [
          "Jede Zahlung für Pro oder Network bekommt eine Rechnung in der beim Bezahlen gewählten Währung: PLN, EUR oder USD. „Konto“, „Rechnungen“ listet sie mit PDF und Link zur Stripe-Rechnungsseite auf, dazu eine Gutschriftsrechnung für jeden erstatteten Betrag, auch einen teilweisen.",
          "Einen Wechsel zwischen Pro und Network rechnet Stripe anteilig ab, und die Rechnung zeigt das.",
          "Die Zahlung fragt nach Vor- und Nachname und Rechnungsadresse. Firmenname und Steuernummer sind optional: Als Privatperson lässt du sie leer, und die Dokumente zeigen nur deinen Namen und deine Adresse. „Rechnungsdaten“ öffnet die Abrechnungsseite von Stripe, wo du sie für künftige Dokumente änderst.",
        ],
      },
      { type: "heading", text: "Dokumente mit Plattformgebühren" },
      {
        type: "list",
        items: [
          "Am zweiten Tag jedes Monats bekommt jeder Verkäufer, der im Vormonat Gebühren gezahlt hat, ein Dokument, das sie getrennt für jede App, quickshop und quickpay, und jede Währung auflistet.",
          "Die Gebühren wurden schon bei jedem Verkauf abgezogen, daher wird das Dokument als bezahlt ausgestellt. Es ist nichts zu zahlen.",
          "Ein Stripe-Dokument umfasst eine Währung, daher bekommst du bei Verkäufen in mehreren Währungen ein Dokument pro Währung.",
          "Du siehst sie unter „Rechnungen“ auf der Seite „Konto“, unter den Tarifrechnungen, mit PDF.",
        ],
      },
      {
        type: "p",
        text: "Tarifrechnungen, Gebührendokumente und die zugehörigen Gutschriftsrechnungen enthalten Name und Adresse des Ausstellers sowie den Hinweis, dass der Aussteller nach Art. 113 Abs. 1 des polnischen Mehrwertsteuergesetzes von der Mehrwertsteuer befreit ist, daher weisen sie keine Mehrwertsteuer aus und sie wird nicht berechnet.",
      },
      {
        type: "note",
        text: "Du bist der Verkäufer in deinen Shops, daher liegen Mehrwertsteuer und andere Steuern auf deine Verkäufe bei dir, und quickshop schlägt keine Steuer auf deine Zahlungen auf. Die Plattformgebühr ist bei jeder Zahlung im Stripe-Dashboard als Anwendungsgebühr (application fee) sichtbar.",
      },
    ],
  },
  {
    section: "Bestellungen und Geld",
    slug: "analytics",
    title: "Verkäufe und Statistiken",
    summary: "So liest du die Verkaufsdiagramme.",
    blocks: [
      {
        type: "p",
        text: "Die Shop-Seite zeigt ein Verkaufsdiagramm der letzten 7, 30, 90 oder 365 Tage, mit Umsatz, Zahl der Bestellungen (einschließlich kostenloser) und der Veränderung beider gegenüber der gleichen Zahl vorheriger Tage. Erstattete Bestellungen werden überall ausgelassen.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Verkaufsdiagramme", `${ANALYTICS_DAYS.BASIC} Tage`, `${ANALYTICS_DAYS.PRO} Tage`, `${ANALYTICS_DAYS.NETWORK} Tage`],
          ["Zeiträume", "7d und 30d", "7d, 30d und 90d", "7d, 30d, 90d und 365d"],
          ["Vergleich mit dem Vorzeitraum", "7d", "7d und 30d", "7d, 30d und 90d"],
        ],
      },
      {
        type: "p",
        text: "Die Kacheln unter dem Diagramm - letzte 24 Stunden, 7 Tage, 30 Tage und Gesamtumsatz - hängen nicht vom Tarif ab. Die Startseite des Dashboards summiert die Shops, die dir gehören, ohne die mit dir geteilten: Zahl der Shops, verkaufte Produkte (nicht erstattete Bestellungen), Umsatz und deine letzten 30 Tage. Der Verlauf begrenzt nur die Diagramme; kein Tarif löscht Bestellungen.",
      },
    ],
  },
  {
    section: "Bestellungen und Geld",
    slug: "payment-methods",
    title: "Zahlungsmethoden",
    summary: "Welche Zahlungsmethoden Käufer sehen und wie du weitere hinzufügst.",
    blocks: [
      {
        type: "p",
        text: "Die Zahlung läuft auf deinem eigenen Stripe-Konto, und Stripe wählt die Methoden, die es jedem Käufer zeigt: die auf deinem Konto aktivierten, die zum Land des Käufers, zur Währung des Shops und zum Betrag passen. Karten, Apple Pay und Google Pay funktionieren fast überall. Lokale Methoden wie BLIK, Przelewy24, iDEAL, Bancontact und EPS erscheinen dort, wo sie passen.",
      },
      {
        type: "p",
        text: "Die Seite „Guthaben“ listet die auf deinem Konto aktiven Methoden auf sowie die, die eingeschaltet sind, aber noch auf Stripe warten. „Mehr in Stripe einschalten“ öffnet das Stripe-Dashboard unter „Settings“, „Payment methods“. Manche Methoden verlangen zusätzliche Angaben von dir, bevor Stripe sie aktiviert.",
      },
      {
        type: "table",
        columns: ["Methode", "Währung des Shops", "Gut zu wissen"],
        rows: [
          ["Karten, Apple Pay, Google Pay, Link", "Beliebig", "Apple Pay und Google Pay erscheinen auf Geräten und in Browsern, in denen der Käufer sie eingerichtet hat."],
          ["BLIK", "PLN", "Käufer in Polen bestätigen die Zahlung mit einem Code aus der Banking-App."],
          ["Przelewy24", "PLN oder EUR", "Schnelle Online-Überweisungen in Polen."],
          ["iDEAL", "EUR", "Online-Banking-Zahlungen in den Niederlanden."],
          ["Bancontact", "EUR", "Karten- und App-Zahlungen in Belgien."],
          ["EPS", "EUR", "Online-Banking-Zahlungen in Österreich."],
          [
            "SEPA-Lastschrift und andere Lastschriften",
            "Je nach Methode",
            "Die Zahlung wird erst nach einigen Tagen abgerechnet. Die Bestellung wird erst dann erfasst und geliefert. Die Zahlung blendet diese Methoden aus, wenn ein Rabattcode mit Nutzungslimit verwendet wurde.",
          ],
        ],
      },
      { type: "heading", text: "Nicht verfügbar" },
      {
        type: "list",
        items: [
          "PayPal. Über Stripe ist PayPal nur für Marktplätze verfügbar, die Zahlungen selbst annehmen. Stripe bietet es Plattformen wie quickshop nicht an, bei denen jeder Verkäufer Zahlungen direkt auf sein eigenes Konto annimmt.",
          "paysafecard. Stripe unterstützt paysafecard nicht. Es würde einen eigenen Vertrag mit paysafecard und einen Zahlungsweg außerhalb von Stripe erfordern, den quickshop nicht hat.",
        ],
      },
      { type: "heading", text: "Erstattungen" },
      {
        type: "p",
        text: "Eine Erstattung geht auf die Methode zurück, mit der der Käufer bezahlt hat. Bei anderen Methoden als Karten braucht Stripe ein ausreichendes verfügbares Guthaben auf deinem Konto, sonst schlägt die Erstattung fehl, statt zu warten. BLIK, Przelewy24, iDEAL, Bancontact und EPS bestätigen die Zahlung sofort, daher ist die Lieferung genauso schnell wie bei einer Karte.",
      },
    ],
  },
  {
    section: "Verkäufer-Ratgeber",
    slug: "healthy-stripe-account",
    title: "Halte dein Stripe-Konto gesund",
    summary: "Kleine Einstellungen, damit Auszahlungen fließen und es wenige Streitfälle gibt.",
    blocks: [
      {
        type: "p",
        text: "Stripe beobachtet Konten, die digitale Güter verkaufen, genau. Die meisten Probleme beginnen mit einem Käufer, der eine Zahlung nicht erkennt oder dich nicht erreichen kann. Diese Einstellungen dauern im Stripe-Dashboard ein paar Minuten und verhindern die meisten davon.",
      },
      {
        type: "list",
        items: [
          "Abrechnungsbeschreibung. Stelle unter „Settings“, „Business details“ einen Namen ein, den deine Spieler kennen, zum Beispiel den Servernamen. Käufer sehen ihn auf dem Kontoauszug, und ein Name, den niemand erkennt, ist ein häufiger Grund für Streitfälle.",
          "Kontakt-E-Mail und Website. Füge den öffentlichen Angaben eine Kontakt-E-Mail, wenn vorhanden eine Telefonnummer und den Link zu deinem Shop hinzu. Stripe zeigt sie auf Belegen. Die Richtlinien von Mojang verlangen außerdem, dass Käufer dich anders als über einen Chat oder einen Forenlink erreichen können.",
          "Klare Produkte. Schreibe genau, was ein Paket bringt, auf welchem Server und für wie lange. „30 Tage VIP auf Survival: /hat und goldener Name“ ist besser als „VIP“.",
          "Erstattungsregeln. Veröffentliche sie im Shop und in den Serverregeln und halte dich daran. Siehe [Minderjährige und Erstattungen](#minors-and-refunds).",
          "Lieferprotokoll. Jede Bestellung speichert den Spielernamen, die E-Mail des Käufers, den Lieferzeitpunkt und die ausgeführten Befehle. Bewahre auch die Serverlogs auf. Das sind deine Beweise, wenn eine Zahlung in einen Streitfall gerät.",
          "Antworte Stripe. Bittet Stripe um Dokumente oder Angaben, antworte schnell. Die Seite „Guthaben“ zeigt, wann Stripe auf etwas wartet.",
          "Halte Streitfälle selten. Kartenorganisationen nehmen Firmen mit vielen Streitfällen in Überwachungsprogramme auf. Erstatte Geld bei einem ehrlichen Fehler, bevor der Käufer zur Bank geht.",
        ],
      },
      { type: "note", text: "Das Stripe-Konto gehört dir, und die Bedingungen von Stripe gelten direkt für es. quickshop kann eine Einschränkung, die Stripe darauf legt, nicht aufheben." },
    ],
  },
  {
    section: "Verkäufer-Ratgeber",
    slug: "disputes",
    title: "Streitfälle und Rückbuchungen",
    summary: "Was passiert, wenn ein Käufer zur Bank geht, und wie du antwortest.",
    blocks: [
      {
        type: "p",
        text: "Ein Streitfall, also eine Rückbuchung (Chargeback), beginnt, wenn ein Käufer seine Bank bittet, eine Kartenzahlung rückgängig zu machen. Stripe zieht den Streitbetrag und eine eventuelle Streitgebühr sofort von deinem Guthaben ab und informiert dich dann. Danach akzeptierst du den Streitfall oder schickst vor der Frist Beweise, meist 7 bis 21 Tage je nach Kartenorganisation. Entscheiden tut die Bank des Käufers.",
      },
      {
        type: "p",
        text: "Käufer können einen Streitfall meist bis etwa 120 Tage nach der Zahlung melden. quickshop markiert die Bestellung als „Angefochten“ und hält sie, falls noch nicht geliefert, an, bis Stripe den Streitfall schließt.",
      },
      { type: "heading", text: "So antwortest du auf einen Streitfall" },
      {
        type: "steps",
        items: [
          "Öffne den Streitfall im Stripe-Dashboard und notiere Grund und Frist.",
          "Öffne die Bestellung in quickshop. Notiere Spielername, E-Mail des Käufers, Bestell- und Lieferzeit und die ausgeführten Befehle.",
          "Füge Beweise hinzu, dass der Spieler den Kauf bekommen hat: Serverlogs mit den Befehlen, dass der Spieler nach dem Kauf auf den Server kam und nutzte, was er gekauft hat.",
          "Füge deine Erstattungsregeln und den Schriftwechsel mit dem Käufer hinzu.",
          "Schreibe eine kurze, sachliche Zusammenfassung und sende sie ab. Stripe nimmt nur eine Antwort an, hänge also alles auf einmal an.",
        ],
      },
      {
        type: "table",
        columns: ["Grund", "Was hilft"],
        rows: [
          [
            "Betrug (Fraudulent)",
            "Beweise, dass der Spieler des Karteninhabers gekauft hat: Derselbe Spieler war vor und nach dem Kauf auf dem Server, nutzte die Items oder hatte schon früher problemlos gekauft. Wurde die Zahlung per 3D Secure bestätigt, fügt Stripe das für dich bei.",
          ],
          ["Produkt nicht erhalten (Product not received)", "Lieferzeit und Befehle von der Bestellseite sowie Serverlogs, die zeigen, dass die Items angekommen sind."],
          ["Produkt nicht akzeptabel (Product unacceptable)", "Die Produktbeschreibung zum Kaufzeitpunkt und das, was der Spieler bekommen hat."],
          ["Nicht erkannte Zahlung (Unrecognized)", "Deine Abrechnungsbeschreibung, die Bestätigungs-E-Mail und die Bestelldaten. Oft hat der Käufer den Namen einfach nicht erkannt."],
          ["Duplikat (Duplicate)", "Beweise, dass jede Zahlung eine eigene Bestellung war, oder die Erstattung des Duplikats."],
          ["Erstattung nicht verarbeitet (Credit not processed)", "Deine Erstattungsregeln und der Grund, warum diese Bestellung nicht infrage kam, oder der Beleg einer Erstattung."],
        ],
      },
      { type: "heading", text: "Anfragen" },
      {
        type: "p",
        text: "Manche Streitfälle beginnen mit einer Anfrage, also einer Bitte um Informationen vor der Rückbuchung. Beantworte sie immer. Eine ignorierte Anfrage wird meist zu einer Rückbuchung, die sich nicht gewinnen lässt.",
      },
      { type: "heading", text: "Wann du akzeptieren solltest" },
      {
        type: "p",
        text: "Hat der Käufer recht oder ist der Betrag deine Zeit nicht wert, akzeptiere den Streitfall. Ein verlorener Streitfall zählt hier als Erstattung, und eine angehaltene Bestellung wird dann nie geliefert. Eine Erstattung, bevor der Käufer den Streitfall meldet, vermeidet die Streitgebühr ganz.",
      },
    ],
  },
  {
    section: "Verkäufer-Ratgeber",
    slug: "minors-and-refunds",
    title: "Minderjährige und Erstattungen",
    summary: "Viele Spieler sind unter 18. Bereite dich darauf vor.",
    blocks: [
      {
        type: "p",
        text: "Viele Minecraft-Spieler sind Kinder oder Jugendliche, und manche zahlen ungefragt mit der Karte eines Elternteils. Sieht das Elternteil die Abbuchung, ruft es oft die Bank an, und du bekommst einen Betrugsstreitfall, der schwer zu gewinnen ist. Klare Regeln und eine schnelle Erstattung kosten weniger als ein verlorener Streitfall.",
      },
      {
        type: "list",
        items: [
          "Schreibe Erstattungsregeln auf und zeige sie im Shop und in den Serverregeln. Schreibe, wann du erstattest, zum Beispiel bei einer Zahlung ohne Zustimmung des Karteninhabers, bei einer Bestellung, die nie ankam, oder bei einem Duplikat.",
          "Schreibe, dass Spieler unter 18 vor dem Kauf die Zustimmung eines Elternteils oder Erziehungsberechtigten brauchen.",
          "Erzählt dir ein Elternteil von einem Kauf, dem es nicht zugestimmt hat, erstatte die Bestellung und entferne dann die Items im Spiel. Eine schnelle Erstattung beendet den Streitfall meist.",
          "Beantworte Erstattungsanfragen schnell, per E-Mail. Die Richtlinien von Mojang verlangen außerdem, dass Käufer Zugang zum Verlauf ihrer Zahlungen und Käufe haben; die Seite „Bestellungen“ findet jede Bestellung eines Spielers über den Spielernamen.",
          "In manchen Ländern haben Verbraucher das Recht, einen Online-Kauf zu widerrufen, mit besonderen Regeln für sofort gelieferte digitale Inhalte. Was gilt, hängt davon ab, wo du und deine Käufer seid, prüfe also die örtlichen Verbraucherschutzvorschriften.",
        ],
      },
      {
        type: "note",
        text: "„Bestellung erstatten“ auf der Bestellseite erstattet dem Käufer den vollen Betrag, und quickshop gibt dir seine Gebühr zurück. Das lässt sich nicht rückgängig machen, und bereits gelieferte Items bleiben im Spiel, es sei denn, du entfernst sie.",
      },
    ],
  },
  {
    section: "Verkäufer-Ratgeber",
    slug: "fraud",
    title: "Betrug, Radar und 3D Secure",
    summary: "Halte gestohlene Karten aus deinem Shop fern.",
    blocks: [
      {
        type: "p",
        text: "Digitale Items, die in Sekunden geliefert werden, ziehen gestohlene Karten an. Ein Betrugsstreitfall kostet dich die Zahlung, die Items und eine Gebühr, daher lohnt es sich, Betrug früh zu stoppen.",
      },
      { type: "heading", text: "Was Stripe tut" },
      {
        type: "list",
        items: [
          "Radar, das Betrugserkennungssystem von Stripe, prüft Kartenzahlungen und blockiert die riskantesten. Zahlungen in quickshop laufen direkt auf deinem Konto, daher gelten deine eigenen Radar-Einstellungen und -Regeln.",
          "3D Secure bittet den Käufer, die Zahlung bei seiner Bank zu bestätigen, meist in der Banking-App. Die Zahlung nutzt es, wenn die Bank oder Vorschriften wie die europäische starke Kundenauthentifizierung (SCA) es verlangen und wenn Radar darum bittet.",
          "Gerät eine per 3D Secure bestätigte Zahlung später als Betrug in einen Streitfall, geht der Verlust meist auf die Bank des Karteninhabers über. Stripe garantiert das für keine einzelne Zahlung.",
          "Mit Radar for Fraud Teams, einem kostenpflichtigen Zusatz von Stripe, kannst du eigene Regeln schreiben, zum Beispiel 3D Secure ab einem bestimmten Betrag verlangen oder Länder blockieren, in die du nie verkaufst.",
        ],
      },
      { type: "heading", text: "Anzeichen einer gestohlenen Karte" },
      {
        type: "list",
        items: [
          "Mehrere Bestellungen hintereinander für einen Spieler, jede mit einer anderen Karte oder E-Mail-Adresse.",
          "Ein ganz neuer Spieler, der sofort die teuersten Pakete kauft.",
          "Viele kleine Zahlungen, was bedeuten kann, dass jemand Karten testet.",
          "Eine E-Mail-Adresse, die nichts mit dem Spieler zu tun hat, oder eine Wegwerfadresse.",
        ],
      },
      { type: "heading", text: "Was zu tun ist" },
      {
        type: "list",
        items: [
          "Erstatte eine Zahlung, die du für Betrug hältst, bevor sie in einen Streitfall gerät, und entferne die Items. Eine Erstattung kostet weniger als ein Streitfall.",
          "Sieh dir von Radar markierte Zahlungen im Stripe-Dashboard an.",
          "Banne Spieler, die es weiter versuchen. Eine Bestellung im Streitfall, die noch nicht geliefert wurde, bleibt angehalten, bis Stripe den Streitfall schließt.",
        ],
      },
    ],
  },
  {
    section: "Verkäufer-Ratgeber",
    slug: "minecraft-rules",
    title: "Was Minecraft-Server verkaufen dürfen",
    summary: "Die Richtlinien von Mojang in einfachen Worten.",
    blocks: [
      {
        type: "p",
        text: "Verkaufst du irgendetwas auf einem Minecraft-Server, gelten für dich die Minecraft Usage Guidelines von Mojang, und Mojang entscheidet, ob eine Einnahmequelle mit ihnen vereinbar ist. Das hier ist eine kurze Zusammenfassung. Lies die vollständigen Richtlinien auf minecraft.net/usage-guidelines, denn sie ändern sich hin und wieder.",
      },
      { type: "heading", text: "Das darfst du verkaufen" },
      {
        type: "list",
        items: [
          "Serverzugang, zum selben Preis für alle und mit demselben Zugang für jeden, der bezahlt.",
          "Kosmetik wie Hüte, Haustiere, Partikel, Chatfarben oder Namensschilder. Keine Umhänge und nichts, was wie ein Minecraft-Umhang aussieht.",
          "Extras, die das Spiel beeinflussen, solange sie anderen Spielern das Spiel nicht verderben und keinen Vorteil im Wettbewerb geben.",
          "Spielwährung, wenn sie sich nicht auszahlen, auf andere Server übertragen oder in echtes Geld tauschen lässt und nicht wie Minecoins aussieht.",
          "Spenden, solange der Spender nichts bekommt, was nur er nutzen kann. Belohnungen für den ganzen Server, wenn ein Spendenziel erreicht ist, sind in Ordnung.",
        ],
      },
      { type: "heading", text: "Das darfst du nicht" },
      {
        type: "list",
        items: [
          "Vorteile gegenüber anderen Spielern verkaufen, also so genanntes Pay-to-win: zum Beispiel stärkere Waffen, Rüstungen oder PvP-Kits oder Fortschritt, den andere ohne Bezahlung nicht erreichen.",
          "Umhänge oder etwas verkaufen, das sie nachahmen soll.",
          "Etwas verkaufen, das nicht für alle Altersgruppen geeignet ist. Die Richtlinien nennen Glücksspiel als ungeeignet, überlege es dir also gut, bevor du bezahlte Zufallsbelohnungen wie Crate-Keys verkaufst.",
          "Den Serverzugang vom Besitz eines anderen Produkts oder Dienstes abhängig machen.",
          "Den Shop offiziell oder mit Mojang oder Microsoft verbunden aussehen lassen.",
        ],
      },
      { type: "heading", text: "Das musst du zeigen" },
      {
        type: "list",
        items: [
          "Einen Hinweis wie „NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT“ im Shop, auf der Website und in Ankündigungen. Der quickshop-Shop zeigt ihn in der Fußzeile; füge ihn auch auf deinen eigenen Seiten hinzu.",
          "Wer den Server betreibt und die Items verkauft und wie man dich zu Käufen erreicht. Ein Link zu einem Chat oder Forum genügt nicht, gib also eine E-Mail-Adresse an.",
          "Alle Inhalte und Preise, bevor ein Spieler den Server betritt oder sich registriert.",
          "Den Zahlungs- und Kaufverlauf für jeden, der dich bezahlt hat. Das leisten die Bestätigungs-E-Mails und deine Seite „Bestellungen“.",
          "Dass du für die Daten und die Privatsphäre deiner Spieler verantwortlich bist.",
        ],
      },
    ],
  },
  {
    section: "Verkäufer-Ratgeber",
    slug: "taxes",
    title: "Steuern und deine Rolle als Verkäufer",
    summary: "Du bist der Verkäufer. Was das bedeutet, in groben Zügen.",
    blocks: [
      {
        type: "p",
        text: "quickshop gibt dir einen Shop, die Zahlung und die Lieferung, aber der Verkäufer bist du. Zahlungen laufen auf deinem eigenen Stripe-Konto, Käufer kaufen bei dir, und Steuern auf deine Verkäufe liegen bei dir. quickshop schlägt keine Steuer auf deine Zahlungen auf und meldet oder rechnet nichts für dich ab.",
      },
      { type: "heading", text: "Verkaufen als Privatperson" },
      {
        type: "p",
        text: "Viele Serverbetreiber starten ohne Firma, und Stripe erlaubt die Registrierung als Privatperson. In vielen Ländern ist regelmäßiger Verkauf mit Gewinnabsicht aber ein Gewerbe, auch wenn er klein ist. Das kann Anmeldung, Buchführung, Einkommensteuer auf den Gewinn oder die Berechnung von Mehrwertsteuer oder Umsatzsteuer bedeuten. In manchen Ländern gibt es Schwellen, unter denen ein Teil dieser Pflichten entfällt, und bei digitalen Gütern können die Regeln davon abhängen, wo der Käufer wohnt.",
      },
      {
        type: "list",
        items: [
          "Ob regelmäßiger Verkauf dich dort, wo du wohnst, zum Unternehmer macht und ob du dich anmelden musst.",
          "Wie dein Gewinn besteuert wird und welche Aufzeichnungen du führen musst. Dabei helfen die Berichte von Stripe und deine Seite „Bestellungen“.",
          "Ob du Mehrwertsteuer, GST oder Umsatzsteuer berechnen musst, ab welchem Betrag und für welche Käufer.",
          "Ob Käufer eine Rechnung oder einen Beleg in bestimmter Form bekommen müssen. „RECHNUNGEN FÜR KÄUFER“ auf der Seite „Guthaben“ sorgt dafür, dass Stripe die Rechnungen für dich ausstellt.",
          "Bist du unter 18, sprich zuerst mit einem Elternteil oder Erziehungsberechtigten. Ob du ein Stripe-Konto haben oder ein Gewerbe betreiben darfst, hängt von den Bedingungen von Stripe und dem örtlichen Recht ab.",
        ],
      },
      {
        type: "note",
        text: "Das sind allgemeine Informationen, keine Rechts- oder Steuerberatung, und die Vorschriften unterscheiden sich von Land zu Land. Frage vor dem Verkauf beim örtlichen Finanzamt oder bei einem Steuerberater nach und bewahre die Antwort schriftlich auf.",
      },
    ],
  },

  {
    section: "Konto",
    slug: "plans",
    title: "Tarife: Free, Pro und Network",
    summary: "Starte kostenlos und steige auf, wenn du wächst.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Preis pro Monat", "Kostenlos, für immer", planPrices("PRO"), planPrices("NETWORK")],
          ["Plattformgebühr auf Verkäufe", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Bearbeitungsgebühren von Stripe", "Gehen an Stripe", "Gehen an Stripe", "Gehen an Stripe"],
          ["Deine Shops", ...planCount("shops", "Unbegrenzt")],
          ["Server pro Shop", ...planCount("serversPerShop", "Unbegrenzt")],
          ["Sichtbare Produkte pro Shop", ...planCount("activeProductsPerShop", "Unbegrenzt")],
          ["Teammitglieder pro Shop", ...planSeats("Nur Inhaber", "{n}, mit Rollen")],
          ["Verkaufsdiagramme", `${ANALYTICS_DAYS.BASIC} Tage`, `${ANALYTICS_DAYS.PRO} Tage`, `${ANALYTICS_DAYS.NETWORK} Tage`],
          ["Produkte, Zahlung, Lieferung per Plugin, Gutscheine und Rabattcodes", "Ja", "Ja", "Ja"],
          ["Varianten, Bundles und Lagerbestand", ...planHas("advancedProducts", "Ja", "Nein")],
          ["Geplante Aktionen und Veröffentlichungen", ...planHas("scheduledPromotions", "Ja", "Nein")],
          ["Erweiterte Rabattcodes", ...planHas("advancedCoupons", "Ja", "Nein")],
          ["Premium-Themes", ...planHas("premiumThemes", "Ja", "Nein")],
          ...(DOMAINS ? [["Eigene Domain", DOMAINS_ON_BASIC ? "Ja" : "Nein", "Ja", "Ja"]] : []),
          ["Shop-Widgets und erweitertes Aussehen", ...planHas("advancedAppearance", "Ja", "Nein")],
          ["„Powered by quickshop“ ausblenden", ...planHas("branding", "Ja", "Nein")],
          ["Erweiterte Berichte, CSV-Exporte und Shop-Backup", ...planHas("exports", "Ja", "Nein")],
          ["Eigenes CSS", ...planHas("customCss", "Ja", "Nein")],
          ["Teamrollen", ...planHas("advancedRoles", "Ja", "Nein")],
          ["REST-API mit reinem Lesezugriff", ...planHas("apiAccess", "Ja", "Nein")],
          ["Übersicht aller Shops und Server", ...planHas("networkManagement", "Ja", "Nein")],
          ["Prioritäts-Support", ...planHas("prioritySupport", "Ja", "Nein")],
        ],
      },
      {
        type: "p",
        text: "Unbegrenzt heißt: kein Limit durch den Tarif, im Rahmen fairer Nutzung. Sichtbare Produkte sind die nicht ausgeblendeten, ein Server ist eine interne Adresse in deinen Servermodi, und zu den Teammitgliedern zählen auch offene Einladungen. Die Bearbeitungsgebühren von Stripe gehören zu keinem Tarif: Stripe zieht sie von deinem eigenen Stripe-Guthaben ab.",
      },
      { type: "heading", text: "Was jeder Tarif enthält" },
      {
        type: "p",
        text: `Mit Free eröffnest du ${FREE_LIMITS.shops} Shop mit ${FREE_LIMITS.serversPerShop} Server und bis zu ${FREE_LIMITS.activeProductsPerShop} sichtbaren Produkten. Du verkaufst Ränge, Kits und Keys, die das Plugin ausliefert, vergibst Rabattcodes mit Prozentrabatt, Nutzungslimit und Enddatum, nutzt die Standard-Themes, eine Ankündigungsleiste und ein Community-Widget und siehst Verkaufsdiagramme für ${ANALYTICS_DAYS.BASIC} Tage. Jeder Tarif hat die Seite „Server“ und bei jeder Bestellung einen Lieferverlauf, von der Zahlung bis zum Server, der sie ausgeführt hat. Nur du verwaltest den Shop.`,
      },
      {
        type: "p",
        text: `Pro ist für wachsende Server: bis zu ${PRO_LIMITS.shops} Shops, ${PRO_LIMITS.serversPerShop} Server und ${PRO_LIMITS.activeProductsPerShop} sichtbare Produkte pro Shop, ${PRO_LIMITS.teamMembers} Teammitglieder pro Shop, Verkaufsdiagramme für ${ANALYTICS_DAYS.PRO} Tage und eine Plattformgebühr von ${PRO_FEE}. Dazu kommen:`,
      },
      {
        type: "list",
        items: [
          "Varianten und Bundles: VIP für 30, 90 und 365 Tage als Optionen eines Produkts verkaufen, Produkte bündeln und den Verkauf beim festgelegten Lagerbestand stoppen.",
          "Geplante Aktionen und Veröffentlichungen: Eine Aktion oder ein neues Produkt startet und endet zu den Zeiten, die du wählst.",
          "Erweiterte Rabattcodes: ein fester Betrag, ein Startdatum, ein Mindestwarenkorb, Codes nur für bestimmte Produkte oder Kategorien und ein Limit pro Spieler.",
          DOMAINS
            ? "Premium-Themes, eine eigene Domain, Shop-Widgets für ein Verkaufsziel und letzte Käufe sowie erweiterte Einstellungen für das Aussehen."
            : "Premium-Themes, Shop-Widgets für ein Verkaufsziel und letzte Käufe sowie erweiterte Einstellungen für das Aussehen.",
          "Erweiterte Berichte, CSV-Exporte deiner Bestellungen und Verkäufe und ein Backup des ganzen Shops.",
          "Einstellungen fürs Branding, zum Beispiel „Powered by quickshop“ in deinem Shop ausblenden.",
        ],
      },
      {
        type: "p",
        text: `Network ist für Netzwerke mit vielen Servern und großem Team: keine Plattformgebühr (${NETWORK_FEE}), kein Tariflimit für Shops, Server oder Produkte, ${NETWORK_LIMITS.teamMembers} Teammitglieder pro Shop und Verkaufsdiagramme für ${ANALYTICS_DAYS.NETWORK} Tage. Es enthält alles aus Pro und dazu:`,
      },
      {
        type: "list",
        items: [
          "Teamrollen, damit Support-Leute Bestellungen und Lieferungen bearbeiten können, ohne Produkte oder Auszahlungen anzufassen.",
          "Eine REST-API mit reinem Lesezugriff für deine eigenen Tools und Dashboards.",
          "Eigenes CSS über jedem Theme.",
          "Eine Übersicht aller deiner Shops und Server.",
          "Prioritäts-Support.",
        ],
      },
      {
        type: "p",
        text: "Ein Administrator kann einem Konto auch Pro oder Network gewähren, mit oder ohne Enddatum. Die Seite „Konto“ zeigt den Tarif dann als gewährt und bis wann; du bekommst den höheren aus dem Tarif, den du bezahlst, und dem gewährten, und endet die Gewährung, gilt wieder der Tarif, den du bezahlst.",
      },
      {
        type: "p",
        text: "Für einen kostenpflichtigen Tarif zahlst du in PLN, EUR oder USD. Die Zahlung schlägt anhand der Browsersprache eine Währung vor, und du kannst sie ändern; das Abo und seine Rechnungen bleiben in dieser Währung. Die Bearbeitungsgebühren von Stripe gelten in jedem Tarif, und eine mit dir vereinbarte individuelle Gebühr ersetzt den Satz des Tarifs.",
      },
      {
        type: "p",
        text: "Zahlung, Auszahlungen, Plugin, Servermodi, Gutscheine, MOTD und die Look-Seite funktionieren in jedem Tarif gleich. Kein Tarif löscht Bestellungen; der Diagrammverlauf begrenzt nur, was die Diagramme zeigen.",
      },
      { type: "heading", text: "Tarif wechseln" },
      {
        type: "p",
        text: "Öffne „Konto“, dann „Pläne ansehen“ oder „Plan verwalten“. Von Free aus öffnet die Wahl von Pro oder Network die Stripe-Zahlung, die nach einer Rechnungsadresse fragt; Firmenname und Steuernummer sind optional. Der Tarif ändert sich nach der Zahlungsbestätigung und verlängert sich jeden Monat, bis du kündigst.",
      },
      {
        type: "p",
        text: "In einem kostenpflichtigen Tarif öffnet „Zu Pro wechseln“ oder „Zu Network wechseln“ eine Stripe-Seite, die vor der Bestätigung den anteiligen Betrag für den Rest des Abrechnungszeitraums zeigt. Das Abo behält seine Währung; um in einer anderen zu zahlen, kündige den Tarif und beginne einen neuen, wenn der alte endet.",
      },
      { type: "p", text: "„Zu Free wechseln“ öffnet die Abrechnungsseite von Stripe, wo du den Tarif kündigst. Der Tarif läuft bis zum Ende des bezahlten Zeitraums, und die Seite „Konto“ zeigt, bis wann." },
      { type: "p", text: "Jede Zahlung bekommt eine Rechnung, sichtbar unter „Rechnungen“ auf der Seite „Konto“ mit PDF. Siehe [Rechnungen und Belege](#invoices)." },
      {
        type: "p",
        text: `Ein Wechsel in einen kleineren Tarif löscht nichts. Shops, Server, Produkte und Teammitglieder über den neuen Limits laufen weiter; du kannst nur nichts hinzufügen, solange du über einem Limit bist. Nach der Rückkehr zu Free haben neue Verkäufe die Gebühr ${FEE}, längere Verkaufsdiagramme werden gesperrt${DOMAINS && !DOMAINS_ON_BASIC ? ", eigene Domains öffnen den Shop nicht mehr, bleiben aber gespeichert" : ""}, Shops mit einem Premium-Theme wechseln zum Standard-Aussehen, und eigenes CSS wird nicht mehr angewendet. Geplante Aktionen, die du schon angelegt hast, laufen weiter.`,
      },
      { type: "note", text: "quickshop und quickpay teilen ein Konto, daher gilt ein Tarif für beide." },
    ],
  },
  {
    section: "Konto",
    slug: "api",
    title: "REST-API",
    summary: "Lies Bestellungen, Produkte und Verkäufe mit deinen eigenen Tools aus.",
    blocks: [
      { type: "p", text: "Der Tarif Network enthält eine REST-API mit reinem Lesezugriff für die Shops, die dir gehören. Damit versorgst du einen Discord-Bot, eine Tabelle oder dein eigenes Dashboard. Sie ändert nie etwas in deinen Shops." },
      { type: "heading", text: "API-Schlüssel" },
      { type: "p", text: `Öffne „Konto“ im Dashboard und suche „Network-API“. Wähle „Alle deine Shops“ oder einen einzelnen Shop und klicke dann auf „Neuer API-Schlüssel“. Der Schlüssel beginnt mit qsa_ und wird nur einmal vollständig angezeigt, kopiere ihn also sofort. Du kannst bis zu ${MAX_API_KEYS} API-Schlüssel haben, siehst, wann jeder zuletzt genutzt wurde, und kannst jeden davon widerrufen.` },
      { type: "note", text: "API-Schlüssel und Plugin-Schlüssel sind getrennt. Ein Plugin-Schlüssel funktioniert nie mit der REST-API, und ein API-Schlüssel funktioniert nie im Plugin. Behandle API-Schlüssel wie Passwörter." },
      { type: "p", text: "Nur der Inhaber eines Shops kann einen Schlüssel dafür erstellen. Shops, die du nur als Teammitglied mitverwaltest, gehören nicht zur API. Der Schlüssel prüft deinen Tarif bei jeder Anfrage: Enthält dein Tarif keinen API-Zugriff mehr, werden Anfragen mit 403 und dem Code plan_feature abgelehnt, bis du wieder Network hast. Widerrufen funktioniert in jedem Tarif." },
      { type: "heading", text: "Anfragen senden" },
      { type: "p", text: "Sende den Schlüssel im Header Authorization als Bearer-Token. Jede Antwort ist JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpunkt", "Was er liefert"],
        rows: [
          ["GET /api/v1/shops", "Die Shops, die der Schlüssel lesen darf, älteste zuerst: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Bestellungen, neueste zuerst. limit (1 bis ${ORDER_PAGE_MAX}, Standard ${ORDER_PAGE_DEFAULT}), cursor (der next_cursor der vorherigen Seite) und since (ein Datum nach ISO 8601 oder Unix-Sekunden; Bestellungen, die zu diesem Zeitpunkt oder danach erstellt wurden).`],
          ["GET /api/v1/shops/{id}/products", `Alle Produkte, auch ausgeblendete, in fester Reihenfolge. limit (1 bis ${ORDER_PAGE_MAX}, Standard ${ORDER_PAGE_DEFAULT}) und cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Umsatz und Anzahl der Bestellungen pro UTC-Tag für die letzten days Tage, heute eingeschlossen, ohne erstattete Bestellungen. days von 1 bis ${PLANS.NETWORK.analyticsDays}, Standard 30.`],
        ],
      },
      { type: "p", text: "Bestellungen und Produkte kommen seitenweise als { \"data\": [...], \"next_cursor\": \"...\" }. Sende next_cursor als cursor zurück, um die nächste Seite zu holen; ist er null, gibt es keine weiteren. Shops kommen als { \"data\": [...] } und Verkäufe als ein einziges Objekt { \"data\": {...} }. Zeiten sind Unix-Sekunden, Verkaufstage sind Daten im Format YYYY-MM-DD, und Beträge sind einfache Zahlen." },
      {
        type: "list",
        items: [
          "Eine Bestellung hat id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed und created_at. E-Mail-Adressen der Käufer sind nie Teil der API.",
          "Ein Produkt hat id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at und updated_at.",
          "Verkäufe haben currency, days, revenue, orders und series, mit einem Eintrag { day, revenue, orders } pro Tag.",
        ],
      },
      { type: "heading", text: "Fehler und Limits" },
      { type: "p", text: "Ein Fehler ist JSON mit error: true und einer message, und die meisten Fehler haben auch einen code." },
      {
        type: "table",
        columns: ["Status", "Bedeutung"],
        rows: [
          ["400", "Ein Parameter ist ungültig (Code bad_request), zum Beispiel ein Wert für cursor, since oder days. Die Meldung sagt, welcher."],
          ["401", "Der Schlüssel fehlt, ist falsch, widerrufen oder kein API-Schlüssel (Code unauthorized)."],
          ["403", "Dein Tarif enthält keinen API-Zugriff (Code plan_feature)."],
          ["404", "Kein Shop mit dieser ID für diesen Schlüssel (Code not_found): Er gehört dir nicht, oder der Schlüssel gilt für einen anderen Shop."],
          ["429", `Zu viele Anfragen. Jeder Schlüssel darf ${API_REQUESTS_PER_MINUTE} Anfragen pro Minute stellen; warte die Sekunden aus Retry-After ab.`],
        ],
      },
    ],
  },
  {
    section: "Konto",
    slug: "account",
    title: "Dein Konto",
    summary: "Anmeldung, Schlüssel, Datenexport und Kontolöschung.",
    blocks: [
      {
        type: "p",
        text: "Du meldest dich über Discord an; es gibt kein Passwort. Die Seite „Konto“ enthält deinen Tarif, Tarifrechnungen, Gebührendokumente und Gutschriftsrechnungen unter „Rechnungen“, API-Schlüssel unter „API-Schlüssel“, „Deine Daten anfordern“ und „Konto löschen“.",
      },
      { type: "heading", text: "Rechnungen" },
      {
        type: "p",
        text: "„Rechnungen“ listet deine neuesten Dokumente auf, bis zu 24 Rechnungen und 24 Gutschriftsrechnungen: Tarifrechnungen mit Nummer, Datum, Summe und Status („Bezahlt“, „Fällig“, „Storniert“ oder „Unbezahlt“), die monatlichen Dokumente unter „PLATTFORMGEBÜHREN“ und darunter die Gutschriftsrechnungen, jeweils mit PDF. „Rechnungsdaten“ öffnet die Abrechnungsseite von Stripe, wo du Vor- und Nachnamen oder Firmennamen, Adresse, Steuernummer oder E-Mail-Adresse auf künftigen Dokumenten änderst; Firmenname und Steuernummer sind optional. Der Button erscheint, wenn du schon ein Abrechnungsprofil hast, also nach der ersten Tarifzahlung oder dem ersten Gebührendokument.",
      },
      { type: "heading", text: "Deine Daten herunterladen" },
      {
        type: "p",
        text: "„Meine Daten per E-Mail senden“ sendet an deine Discord-E-Mail-Adresse eine Datei mit allem, was in quickshop und quickpay über dein Konto gespeichert ist - Shops, Produkte, Bestellungen, Server, Seiten, Verkäufe und Käufe. Du kannst das zweimal pro Stunde anfordern.",
      },
      { type: "heading", text: "Konto löschen" },
      {
        type: "p",
        text: "quickshop und quickpay teilen ein Konto, daher schließt das Löschen beide und lässt sich nicht rückgängig machen. Die nächste Seite listet alles auf, was zuerst geklärt werden muss, und bittet dich, zur Bestätigung eine Phrase einzugeben.",
      },
      {
        type: "list",
        items: [
          "Lösche zuerst deine Shops. Das löscht ihre Bestellungen dauerhaft, lade also vorher deine Daten herunter.",
          "Kündige den Tarif Pro oder Network und warte, bis das Abo endet.",
          "Dinge in quickpay, wie Auszahlungen von Discord-Servern, Seiten-Abos, offene Streitfälle und ausstehende Auszahlungsanträge, klärst du in quickpay.",
        ],
      },
      {
        type: "p",
        text: "Sofort gelöscht werden: die Anmeldung über Discord, alle Sitzungen, Plugin-API-Schlüssel, deine Mitgliedschaften in Shops anderer, an dich gesendete Einladungen sowie dein Name, deine E-Mail-Adresse, dein Avatar und dein Discord-Benutzername. Ohne deinen Namen und deine E-Mail-Adresse bleiben: die quickpay-Verkaufsdaten, die Buchhaltungsvorschriften und die Regeln zu Rückbuchungen verlangen. Das Stripe-Konto selbst wird nicht gelöscht - du verwaltest es bei Stripe. Eine erneute Anmeldung später legt ein neues, leeres Konto an.",
      },
    ],
  },
  {
    section: "Konto",
    slug: "legal",
    title: "AGB, Datenschutz und Cookies",
    summary: "Dokumente und Entscheidungen, die dich und deine Käufer betreffen.",
    blocks: [
      {
        type: "p",
        text: "Die AGB, die Verkäuferbedingungen, die Auftragsverarbeitungsvereinbarung, die Datenschutzerklärung und die Cookie-Richtlinie sind auf Polnisch und auf Englisch veröffentlicht. Beim Erstellen eines Shops, beim Verbinden von Stripe und beim Kauf eines Tarifs wirst du gebeten, die aktuellen Fassungen zu akzeptieren, wenn sie sich geändert haben.",
      },
      { type: "p", text: "Du bist der Verkäufer: Deine Käufer kaufen bei dir, und quickshop wickelt die Zahlung auf deinem Stripe-Konto ab. Der Shop sagt das den Käufern neben dem Zahlungs-Button." },
      {
        type: "p",
        text: "quickshop nutzt notwendige Cookies, damit die Anmeldung funktioniert. Das Zählen von Besuchen mit Vercel Analytics wird erst nach einem Klick auf „Analyse erlauben“ eingeschaltet; „Analyse ablehnen“ lässt es aus. Deine Wahl änderst du jederzeit mit dem Button „Cookie settings“ auf der Seite der Cookie-Richtlinie.",
      },
      {
        type: "note",
        text: "quickshop ist kein offizielles Minecraft-Produkt und weder von Mojang oder Microsoft genehmigt noch mit ihnen verbunden. Stelle sicher, dass das, was du verkaufst, mit der Minecraft-EULA und den Richtlinien von Mojang zur kommerziellen Nutzung vereinbar ist.",
      },
    ],
  },

  {
    section: "Hilfe",
    slug: "troubleshooting",
    title: "Fehlerbehebung",
    summary: "Häufige Probleme und was du dagegen tun kannst.",
    blocks: [
      { type: "heading", text: "Eine Bestellung hängt als „Wartet“" },
      {
        type: "list",
        items: [
          "Läuft der Server, und zeigen die „Einstellungen“ des Shops „Plugin verbunden“? Wenn nicht, prüfe shopId und apiKey und gib /quickshop test ein, auf Velocity /quickshopv test.",
          "Öffne die Seite „Server“ des Shops: Sie listet jeden Server, dessen Plugin abfragt, wann er sich zuletzt gemeldet hat und welche Bestellungen auf ihn warten. Die Seite der Bestellung selbst zeigt ihren Lieferverlauf (gesendet, geliefert, erneut versucht oder von Hand markiert), den letzten Fehler, den ein neueres Plugin gemeldet hat, und, wenn es passt, „Auslieferung wiederholen“.",
          "Im Netzwerk: Passt der SERVER der Bestellung genau zu serverInternalIp eines Backends, mit derselben Groß- und Kleinschreibung und demselben Port? Ein Backend bekommt nur Bestellungen für seine Adresse, daher lässt eine Abweichung die Bestellung als „Wartet“ zurück, ohne eine Zeile im Log. Das Ändern der Adresse eines Modus verschiebt dessen wartende Bestellungen, setze also auch serverInternalIp auf die neue Adresse.",
          "Steht deliverToOfflinePlayers auf false, und ist der Käufer offline? Die Bestellung wird geliefert, wenn er den Server betritt.",
          "Ist die Bestellung „Zurückgehalten“? Eine Zahlung im Streitfall wartet auf Stripe.",
          "Sieh ins Serverlog. Das Plugin schreibt einmal ins Log, wenn es eine Bestellung mit ungültigem Spielernamen oder eine für die API zu große Bestellung überspringt (führe ihre Befehle selbst aus, dann „Als ausgeliefert markieren“). Für Offline-Käufer angehaltene Bestellungen kommen nur mit debug: true ins Log.",
          "Sagt die Bestellseite „VON HAND AUSLIEFERN“? Die Bestellung umfasst mehrere Server und wurde erfasst, bevor Bestellungen aufgeteilt wurden. Führe ihre Befehle auf den richtigen Servern aus, dann „Als ausgeliefert markieren“.",
        ],
      },
      { type: "heading", text: "Meldungen, die Spieler sehen" },
      { type: "p", text: "Spieler sehen die Meldungen in der Sprache des Shops. Unten stehen sie in der deutschen Fassung." },
      {
        type: "table",
        columns: ["Meldung", "Warum", "Was zu tun ist"],
        rows: [
          ["Dieser Shop ist noch nicht geöffnet", "Der Shop hat noch kein Theme.", "Installiere ein Theme darauf."],
          ["Dieser Shop kann noch keine Zahlungen annehmen", "Stripe ist nicht verbunden oder nicht bereit.", "Schließe Stripe auf der Seite „Guthaben“ ab."],
          ["Der Mindestbestellwert beträgt ...", "Die Summe nach Rabattcodes liegt unter dem Stripe-Minimum der Währung.", "Füge Artikel hinzu. Kostenlose Artikel funktionieren über einen 100%-Code oder Gutschein."],
          [
            "Diese Bestellung liegt unter der kleinsten Zahlung, die dieser Shop annehmen kann",
            "Nach der Umrechnung in die Währung der Auszahlungen liegt die Summe unter dem Minimum dieser Währung.",
            "Füge Artikel hinzu oder lege die Shop-Preise in der Währung der Auszahlungen fest.",
          ],
          ["Dieser Shop ist geschlossen", "Gutschein eines Shops, dessen Inhaber sein Konto gelöscht hat oder gerade löscht.", "Nichts zu tun; der Shop gibt keine Items mehr aus."],
          ["Nicht mehr verfügbar und aus deinem Warenkorb entfernt", "Ein Produkt wurde versteckt oder gelöscht, nachdem die Seite geladen war.", "Nichts; der Rest lässt sich weiter kaufen."],
          ["Gib deinen Spielernamen ein: 3 bis 16 Buchstaben, Ziffern oder Unterstriche", "Der Spielername ist kein Java-Edition-Name.", "Nutze den genauen Minecraft-Namen."],
          ["Dieser Code ist ungültig / Dieser Code ist aufgebraucht", "Falscher Code oder keine Nutzungen mehr übrig.", "Prüfe ihn auf der Seite „Rabattcodes“."],
          ["Du hast bereits eine offene Zahlung mit diesem Code", "Eine Nutzung ist für eine nicht abgeschlossene Zahlung reserviert.", "Schließe sie ab oder warte etwa 30 Minuten."],
          ["Dieser Gutscheincode ist ungültig / Dieser Gutschein wurde bereits eingelöst", "Falscher Code oder schon früher benutzt.", "Prüfe ihn auf der Seite „Gutscheine“."],
          ["Die Zahlung konnte nicht gestartet werden", "Stripe hat die Zahlung abgelehnt.", "Versuche es noch einmal oder prüfe dein Stripe-Konto."],
          ["Too many requests (immer auf Englisch)", "Zu viele Versuche innerhalb einer Minute.", "Warte eine Minute."],
        ],
      },
      { type: "heading", text: "Meldungen, die du siehst" },
      {
        type: "table",
        columns: ["Meldung", "Was zu tun ist"],
        rows: [
          [
            "„Couldn't connect. Check your shopId and apiKey.“ (im Spiel)",
            "Kopiere beide noch einmal aus den „Einstellungen“. Ein gelöschter Schlüssel oder ein Shop-Schlüssel, der für einen anderen Shop genutzt wird, funktioniert ebenfalls nicht. Sind beide richtig, hat quickshop mit einem Fehler geantwortet: Versuche es etwas später noch einmal.",
          ],
          ["„quickshop is rate limiting this shop right now. Try again in ...“ (im Spiel)", "Mehr als 20 Tests pro Minute für diesen Shop. Warte so lange, wie angegeben."],
          ["„Noch kein Plugin verbunden“", "Noch kein Plugin hat sich für diesen Shop mit quickshop verbunden. Prüfe die Konfiguration, lade neu, dann teste."],
          ["„... includes up to ... stores. ... raises the limit.“", "Das Shop-Limit deines Tarifs. Deine Shops laufen weiter; lösche einen, den du nicht mehr brauchst, oder wechsle unter „Konto“ zu einem größeren Tarif."],
          ["„Der heutige Wechselkurs konnte nicht geladen werden, daher wurde nichts geändert“", "Zum Speichern einer neuen Währung wird ein Kurs gebraucht. Versuche es in ein paar Minuten noch einmal."],
          ["„... have an open Stripe dispute / are not delivered yet / are still open“", "Der Shop lässt sich noch nicht löschen. Siehe [Shop-Einstellungen](#shop-settings)."],
          ["„Dieses Design gehört zu den Plänen Pro und Network“", "Premium-Themes brauchen Pro oder Network auf dem Konto des Shop-Inhabers."],
          ["„Nur der Shop-Inhaber kann das Design ändern“", "Bitte den Inhaber, es zu installieren."],
          ["„You can keep at most 10 credentials“", "Lösche einen ungenutzten Schlüssel auf der Seite „Konto“."],
        ],
      },
      { type: "p", text: "Es lädt nichts? Die Statusseite zeigt, ob quickshop, seine API und eigene Domains laufen: https://status.kotelek.dev" },
      { type: "p", text: "Es funktioniert immer noch nicht? Frage im quickshop-Discord: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
