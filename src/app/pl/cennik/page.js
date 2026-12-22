import { PlanComparison } from "@/components/marketing/HomeSections";
import { Cta, Faq, Hero, MarketingShell, PlanStrip, Related } from "@/components/marketing/parts";
import { FEE, PLANS, planPrices } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata, softwareApplicationLd } from "@/lib/marketing-seo";

const PAGE = marketingPage("pl-pricing");

export const metadata = marketingMetadata(PAGE);

const PLN_FIRST = ["PLN", "EUR", "USD"];
const FAQ = [
  { q: "Czym jest prowizja platformy?", a: `To część każdej sprzedaży dla quickshop: ${FEE.BASIC} w planie Free, ${FEE.PRO} w Pro i ${FEE.NETWORK} w Network. Stripe pobiera ją w chwili sprzedaży, więc nie ma nic do zapłacenia później, a zwrot zamówienia z poziomu quickshop oddaje ci też prowizję.` },
  { q: "Czy opłaty Stripe są wliczone?", a: "Nie. Stripe pobiera własną opłatę za obsługę płatności w każdym planie i płacisz ją Stripe z własnego salda Stripe. Zależy ona od metody płatności i kraju kupującego. To ty jesteś sprzedawcą, pieniądze trafiają prosto na twoje konto Stripe, a quickshop nigdy ich nie przechowuje." },
  { q: "Który plan pasuje do mojego serwera?", a: `Free to jeden sklep z jednym serwerem i do ${PLANS.BASIC.limits.activeProductsPerShop} widocznych produktów. Pro pasuje do rosnącego serwera: do ${PLANS.PRO.limits.shops} sklepów, ${PLANS.PRO.limits.serversPerShop} serwerów i ${PLANS.PRO.limits.activeProductsPerShop} widocznych produktów na sklep, ${PLANS.PRO.limits.teamMembers} osoby w zespole, warianty, planowane promocje i motywy premium. Network jest dla sieci z wieloma serwerami i ekipą: bez limitów planu w ramach uczciwego użytkowania, ${PLANS.NETWORK.limits.teamMembers} osób w zespole z rolami, API i własny CSS.` },
  { q: "W jakiej walucie płacę za plan?", a: "W PLN, EUR lub USD. Płatność proponuje walutę na podstawie języka przeglądarki i możesz ją zmienić; subskrypcja i faktury zostają w tej walucie." },
  { q: "Jak działa rozliczenie?", a: "Płatny plan odnawia się co miesiąc, dopóki go nie anulujesz. Anulujesz w każdej chwili w panelu: plan działa do końca opłaconego okresu, potem do nowych sprzedaży stosuje się prowizja planu Free. Zmianę między Pro i Network Stripe rozlicza proporcjonalnie." },
  { q: "Co się stanie, gdy przejdę na mniejszy plan?", a: "Nic nie jest usuwane. Twoje sklepy, serwery, produkty i osoby w zespole działają dalej; nie dodasz tylko kolejnych ponad limity mniejszego planu. Płatne dodatki, takie jak motywy premium, własna domena i własny CSS, przestają działać, a promocje, które już zaplanowałeś, odbędą się normalnie." },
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
        sub="W każdym planie sprzedajesz, wydajesz zakupy i dostajesz wypłaty tak samo. Płatne plany obniżają prowizję i dodają sklepy, serwery, produkty, miejsca dla zespołu i narzędzia do promocji."
        primary={{ label: "Zacznij za darmo" }}
        secondary={{ label: "Itemshop Minecraft", href: "/pl/itemshop-minecraft" }}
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

      <PlanComparison lang="pl" expanded />

      <Faq title="Pytania o cennik" items={FAQ} />

      <Related
        lang="pl"
        items={[
          { href: "/pl/itemshop-minecraft", label: "Itemshop Minecraft", text: "Jak działa quickshop." },
          { href: "/docs?lang=pl#plans", label: "Plany w dokumentacji", text: "Szczegóły planów i zmiany planu." },
          { href: "/pricing", label: "English version", text: "Pricing in English." },
          { href: "/", label: "Strona główna", text: "Demo sklepu na żywo." },
        ]}
      />

      <Cta title="Otwórz sklep" accent="za darmo." sub="Bez karty. Przejdź na Pro lub Network, gdy serwer będzie potrzebował więcej." primary={{ label: "Zacznij za darmo" }} secondary={{ label: "Dokumentacja", href: "/docs?lang=pl" }} />
    </MarketingShell>
  );
}
