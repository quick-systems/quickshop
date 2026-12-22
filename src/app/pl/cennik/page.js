import { PricingCalculator } from "@/components/marketing/HomeSections";
import { Cta, Faq, Hero, MarketingShell, PlanStrip, Related, Section, Table } from "@/components/marketing/parts";
import { FEE, PLANS, planPrices } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("pl-pricing");

export const metadata = marketingMetadata(PAGE);

const PLN_FIRST = ["PLN", "EUR", "USD"];
const shops = (id) => (PLANS[id].maxShops == null ? "Bez limitu" : `Do ${PLANS[id].maxShops}`);
const yes = (value) => (value ? "Tak" : "Nie");

const ROWS = [
  ["Cena miesięcznie", "Za darmo", planPrices("PRO", PLN_FIRST), planPrices("NETWORK", PLN_FIRST)],
  ["Prowizja platformy od sprzedaży", FEE.BASIC, FEE.PRO, PLANS.NETWORK.feePercent === 0 ? "Brak" : FEE.NETWORK],
  ["Twoje sklepy", shops("BASIC"), shops("PRO"), shops("NETWORK")],
  ["Wykresy sprzedaży", `${PLANS.BASIC.analyticsDays} dni`, `${PLANS.PRO.analyticsDays} dni`, `${PLANS.NETWORK.analyticsDays} dni`],
  ["Motywy premium", yes(PLANS.BASIC.proThemes), yes(PLANS.PRO.proThemes), yes(PLANS.NETWORK.proThemes)],
  ["Własna domena", yes(PLANS.BASIC.customDomain), yes(PLANS.PRO.customDomain), yes(PLANS.NETWORK.customDomain)],
  ["Priorytetowe wsparcie", yes(PLANS.BASIC.prioritySupport), yes(PLANS.PRO.prioritySupport), yes(PLANS.NETWORK.prioritySupport)],
  ["Produkty, płatność, plugin, tryby serwera, kody rabatowe, vouchery, ekipa", "Tak", "Tak", "Tak"],
];

const FAQ = [
  { q: "Czym jest prowizja platformy?", a: `To część każdej sprzedaży dla quickshop: ${FEE.BASIC} w planie Free, ${FEE.PRO} w Pro i ${FEE.NETWORK} w Network. Stripe pobiera ją w chwili sprzedaży, więc nie ma nic do zapłacenia później, a zwrot zamówienia z poziomu quickshop oddaje ci też prowizję.` },
  { q: "Czy opłaty Stripe są wliczone?", a: "Nie. Stripe pobiera własną opłatę za obsługę płatności w każdym planie, z twojego salda Stripe. Zależy ona od metody płatności i kraju kupującego." },
  { q: "Kiedy opłaca się Pro albo Network?", a: "Ustaw suwak powyżej na swoją miesięczną sprzedaż: kalkulator dodaje cenę planu i prowizję, a najtańszy plan oznacza. Przy małej sprzedaży najtańszy jest Free; im więcej sprzedajesz, tym bardziej niższa prowizja przeważa nad abonamentem." },
  { q: "W jakiej walucie płacę za plan?", a: "W PLN, EUR lub USD. Płatność proponuje walutę na podstawie języka przeglądarki i możesz ją zmienić; subskrypcja i faktury zostają w tej walucie." },
  { q: "Czy mogę zmienić lub anulować plan?", a: "W każdej chwili. Zmianę między Pro i Network Stripe rozlicza proporcjonalnie. Po anulowaniu plan działa do końca opłaconego okresu, potem do nowych sprzedaży stosuje się prowizja planu Free." },
  { q: "Czy dostanę fakturę?", a: "Tak. Każda płatność za Pro lub Network ma fakturę, a co miesiąc dostajesz jeden dokument z zapłaconymi prowizjami. Faktury są wystawiane bez VAT na podstawie art. 113 ust. 1 ustawy o VAT." },
  { q: "Czy jeden plan obejmuje też quickpay?", a: "Tak. quickshop i quickpay mają wspólne konto, więc jeden plan obejmuje oba." },
];

export default function CennikPage() {
  return (
    <MarketingShell page={PAGE} ld={[softwareApplicationLd("pl")]}>
      <Hero
        eyebrow="Cennik"
        title="Cennik sklepu"
        accent="dla serwera Minecraft."
        sub="W każdym planie sprzedajesz, wydajesz zakupy i dostajesz wypłaty tak samo. Plany obniżają prowizję i dodają sklepy, dłuższe wykresy, motywy premium i własną domenę."
        primary={{ label: "Zacznij za darmo" }}
        secondary={{ label: "Sklep serwera Minecraft", href: "/pl/sklep-serwera-minecraft" }}
      >
        <PlanStrip
          label="Plany w skrócie"
          plans={[
            { name: "Free", price: "Za darmo", fee: `${FEE.BASIC} od sprzedaży` },
            { name: "Pro", price: `${planPrices("PRO", PLN_FIRST)} / mies.`, fee: `${FEE.PRO} od sprzedaży` },
            { name: "Network", price: `${planPrices("NETWORK", PLN_FIRST)} / mies.`, fee: PLANS.NETWORK.feePercent === 0 ? "Bez prowizji platformy" : `${FEE.NETWORK} od sprzedaży` },
          ]}
        />
      </Hero>

      <PricingCalculator lang="pl" />

      <Section id="compare" eyebrow="Porównanie" title="Free, Pro i Network obok siebie.">
        <Table caption="Porównanie planów" columns={["", "Free", "Pro", "Network"]} rows={ROWS} />
      </Section>

      <Faq title="Pytania o cennik" items={FAQ} />

      <Related
        lang="pl"
        items={[
          { href: "/pl/sklep-serwera-minecraft", label: "Sklep serwera Minecraft", text: "Jak działa quickshop." },
          { href: "/docs?lang=pl#plans", label: "Plany w dokumentacji", text: "Szczegóły planów i zmiany planu." },
          { href: "/pricing", label: "English version", text: "Pricing in English." },
          { href: "/", label: "Strona główna", text: "Demo sklepu na żywo." },
        ]}
      />

      <Cta title="Otwórz sklep" accent="za darmo." sub="Bez karty. Zmień plan, gdy niższa prowizja zacznie się opłacać." primary={{ label: "Zacznij za darmo" }} secondary={{ label: "Dokumentacja", href: "/docs?lang=pl" }} />
    </MarketingShell>
  );
}
