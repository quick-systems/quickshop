import { faCoins, faCreditCard, faCrown, faFileImport, faKey, faNetworkWired } from "@fortawesome/free-solid-svg-icons";

import { CheckoutDemo, PluginDemo } from "@/components/marketing/HomeSections";
import { CardGrid, CheckList, Code, Cta, Faq, Hero, MarketingShell, Related, Section, Steps } from "@/components/marketing/parts";
import StoreDemo from "@/components/marketing/StoreDemo";
import { CURRENCY_COUNT, FEES_PL, LANGUAGE_COUNT, SHOP_LIMIT, THEMES, planPrices } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("pl-server-store");

export const metadata = marketingMetadata(PAGE);

const SELL = [
  { icon: faCrown, title: "Rangi", text: "Na stałe albo na 30 dni, nadawane jedną komendą LuckPerms, gdy tylko płatność przejdzie." },
  { icon: faKey, title: "Klucze do skrzynek i zestawy", text: "Działa każda komenda z konsoli: klucze ExcellentCrates, kity EssentialsX, zwykłe give. Do 64 sztuk w jednym zamówieniu albo z limitem." },
  { icon: faCoins, title: "Waluta w grze", text: "eco give {player} 1000 i monety są na koncie gracza. Mojang na to pozwala, jeśli waluty nie da się wypłacić ani przenieść na inne serwery." },
];

const WHY = [
  { icon: faCreditCard, title: "BLIK i Przelewy24", text: "Sklep w złotówkach pokazuje graczom BLIK i Przelewy24, obok kart, Apple Pay i Google Pay. Płatność potwierdza się od razu, więc zakup trafia do gry tak szybko jak po płatności kartą." },
  { icon: faNetworkWired, title: "Sieci serwerów", text: "SkyBlock, BedWars, survival za jednym proxy? Każdy tryb serwera dostaje swoje produkty, a zamówienie wykonuje się tylko na serwerze, do którego należy. Działa z BungeeCord, Waterfall i Velocity." },
  { icon: faFileImport, title: "Przeprowadzka z Tebex lub CraftingStore", text: "Importer kopiuje pakiety jako ukryte produkty: nazwy, ceny, opisy i obrazki. Ty dopisujesz komendy i włączasz je w sklepie." },
];

const FAQ = [
  { q: "Ile to kosztuje?", a: `Założenie sklepu jest darmowe i nie wymaga karty. quickshop pobiera prowizję platformy od każdej sprzedaży: ${FEES_PL}. Plan Pro kosztuje ${planPrices("PRO", ["PLN", "EUR", "USD"])} miesięcznie, Network ${planPrices("NETWORK", ["PLN", "EUR", "USD"])}. Opłaty Stripe są osobno. [Cennik](/pl/cennik).` },
  { q: "Czy potrzebuję własnego konta Stripe?", a: "Tak. Płatności powstają bezpośrednio na twoim koncie Stripe, a Stripe wypłaca pieniądze na twoje konto bankowe. quickshop nigdy nie trzyma twoich pieniędzy i nie ma wypłat do zlecania. Konto Stripe może założyć także osoba prywatna." },
  { q: "Na jakich serwerach działa plugin?", a: "Minecraft Java Edition: Spigot i Paper od 1.8.8, Folia od 1.20.1 oraz sieci BungeeCord, Waterfall i Velocity. Jeden plik jar obsługuje wszystkie. Nicki z Bedrocka nie są przyjmowane." },
  { q: "Czy mogę przyjmować PayPal albo paysafecard?", a: "Nie. Płatności idą przez twoje konto Stripe, a Stripe nie oferuje PayPala platformom takim jak quickshop i nie obsługuje paysafecard. Gracze płacą BLIK-iem, Przelewy24, kartą, Apple Pay, Google Pay i innymi metodami, które ma twoje konto Stripe." },
  { q: "Czy sklep może działać na mojej domenie?", a: "W planach Pro i Network tak, na przykład sklep.twojserwer.pl, z certyfikatem HTTPS wystawianym automatycznie. Wystarczą dwa rekordy DNS." },
  { q: "W jakim języku i walucie płacą gracze?", a: `Sklep mówi w jednym z ${LANGUAGE_COUNT} języków i pobiera płatność w jednej z ${CURRENCY_COUNT} walut, w tym PLN. Regulamin i polityka prywatności quickshop są dostępne po polsku.` },
  { q: "Kto odpowiada za podatki i zwroty?", a: "Ty, jako sprzedawca. Sprzedaż odbywa się na twoim koncie Stripe, więc podatki, zwroty i obciążenia zwrotne obsługujesz w swoim panelu Stripe. Zanim zaczniesz sprzedawać regularnie, sprawdź lokalne przepisy." },
  { q: "Ile sklepów mogę mieć?", a: `Do ${SHOP_LIMIT} w planach Free i Pro, bez limitu w Network. Zwykle jeden sklep przypada na jeden serwer lub sieć.` },
];

export default function SklepSerweraMinecraftPage() {
  return (
    <MarketingShell page={PAGE} ld={[softwareApplicationLd("pl")]}>
      <Hero
        eyebrow="Sklep serwera Minecraft"
        title="Itemshop na twój serwer Minecraft,"
        accent="z wypłatą na twoje konto Stripe."
        sub="Gracze kupują rangi, klucze i przedmioty w sklepie w stylu twojego serwera. Pieniądze trafiają prosto na twoje konto Stripe, a jeden plugin wydaje zakup w grze w kilka sekund."
        primary={{ label: "Zacznij za darmo" }}
        secondary={{ label: "Zobacz cennik", href: "/pl/cennik" }}
      >
        <div className="mt-12 sm:mt-16">
          <StoreDemo lang="pl" />
        </div>
      </Hero>

      <Section id="sell" eyebrow="Co sprzedasz" title="Wszystko, co da się wydać komendą z konsoli." sub="Każdy produkt ma komendy, które go wydają. {player} zamienia się w nick kupującego.">
        <CardGrid items={SELL} />
        <div className="mt-6 max-w-2xl">
          <Code label="Ranga i podziękowanie na czacie" text={"lp user {player} parent add vip\nbroadcast &a{player} &7kupił &a{product}&7. Dzięki!"} />
        </div>
      </Section>

      <CheckoutDemo lang="pl" />

      <Section id="start" eyebrow="Jak zacząć" title="Od rejestracji do pierwszej sprzedaży." sub="Kolejność, w której nic cię nie zablokuje po drodze.">
        <div className="grid gap-10 lg:grid-cols-2">
          <Steps
            items={[
              "Załóż sklep: nazwa, waluta (na przykład PLN) i język, z podglądem na żywo.",
              "Połącz Stripe w portfelu. Płatności trafiają prosto na twoje konto.",
              `Zainstaluj jeden z ${THEMES} motywów i dopasuj kolory oraz układ.`,
              "Dodaj produkty z komendami albo zaimportuj je z Tebex lub CraftingStore.",
              "Wrzuć plugin do folderu plugins, wklej ID sklepu i klucz API, wpisz /quickshop test.",
              "Odbierz darmowy voucher na swój nick i sprawdź, czy komendy się wykonały.",
            ]}
          />
          <CheckList
            items={[
              "Bez abonamentu na start: plan Free ma wszystkie funkcje sprzedaży.",
              "Ty jesteś sprzedawcą: zwroty, spory i wypłaty masz w swoim panelu Stripe.",
              "Kody rabatowe, vouchery na konkursy, wiadomość dnia i dostęp dla ekipy w każdym planie.",
              "Wykresy sprzedaży i e-mail z potwierdzeniem dla każdego opłaconego zamówienia.",
              "Pełna instrukcja jest w [dokumentacji po polsku](/docs?lang=pl).",
            ]}
          />
        </div>
      </Section>

      <PluginDemo lang="pl" />

      <Section id="why" band eyebrow="Dla polskich serwerów" title="Płatności, które znają twoi gracze.">
        <CardGrid items={WHY} />
      </Section>

      <Section id="rules" eyebrow="Zasady Mojang" title="Co serwer może sprzedawać." width="max-w-4xl">
        <CheckList
          items={[
            "Wolno: kosmetyki (bez peleryn), rangi z kosmetycznymi bonusami, dostęp do serwera w jednej cenie dla wszystkich, walutę w grze bez możliwości wypłaty.",
            "Nie wolno: przewagi nad innymi graczami (pay-to-win), peleryn ani niczego, co udaje oficjalny produkt Mojang lub Microsoft.",
            "Sklep quickshop ma w stopce wymaganą informację, że nie jest oficjalnym produktem Minecraft. Pełne zasady: [minecraft.net/pl-pl/usage-guidelines](https://www.minecraft.net/pl-pl/usage-guidelines).",
          ]}
        />
      </Section>

      <Faq title="Najczęstsze pytania" items={FAQ} />

      <Related
        lang="pl"
        items={[
          { href: "/pl/cennik", label: "Cennik", text: "Plany Free, Pro i Network." },
          { href: "/docs?lang=pl", label: "Dokumentacja", text: "Wszystko krok po kroku, po polsku." },
          { href: "/minecraft-server-store", label: "English version", text: "The same page in English." },
          { href: "/", label: "Strona główna", text: "Motywy, płatność i plugin na żywo." },
        ]}
      />

      <Cta title="Twój sklep może działać" accent="jeszcze dziś." sub="Za darmo. Bez karty." primary={{ label: "Zacznij za darmo" }} secondary={{ label: "Przeczytaj dokumentację", href: "/docs?lang=pl" }} />
    </MarketingShell>
  );
}
