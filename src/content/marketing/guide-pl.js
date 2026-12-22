// The Polish guide "Jak zrobić itemshop Minecraft": the answer to the search Polish server owners
// make most ("jak zrobić itemshop minecraft za darmo"), where Google shows only videos today.
// The same facts as the English guide (blog.js, how-to-create-a-minecraft-server-store); the
// dashboard labels are the Polish ones from src/content/i18n/pl. Fees come from plans.js.
//
// Blocks: { type: "p" | "h2" | "list" | "steps" | "code" | "note" | "table" }, links as [label](href).

import { CURRENCIES } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { formatPercent, planCatalog } from "@/lib/plans";

const PLANS = planCatalog();
const FREE_FEE = formatPercent(PLANS.BASIC.feePercent);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);

export const GUIDE_PL_PUBLISHED = "2026-12-22";

export const GUIDE_PL = {
  title: "Jak zrobić itemshop Minecraft za darmo, krok po kroku",
  summary: "Od pustego panelu do itemshopu, który przyjmuje BLIK i sam wydaje zakupy w grze. Sześć kroków, bez abonamentu.",
  minutes: 7,
  blocks: [
    { type: "p", text: "Itemshop to trzy elementy: strona, na której gracz wybiera rangę albo klucz, operator płatności, który przyjmuje pieniądze, i coś na serwerze, co wydaje zakup. W quickshop to twój sklep, twoje własne konto Stripe i plugin quickshop. Ten poradnik prowadzi przez wszystko w kolejności, w której nic cię nie zablokuje." },
    { type: "note", text: `Za darmo znaczy tu: bez abonamentu i bez karty przy rejestracji. W planie Free płacisz tylko prowizję od sprzedaży (${FREE_FEE}), a Stripe pobiera swoje opłaty za płatności. Gdy serwer urośnie, plan Pro obniża prowizję do ${PRO_FEE} i dodaje więcej sklepów, warianty, planowane promocje i miejsca dla ekipy, a Network znosi prowizję (${NETWORK_FEE}) i limity planu.` },
    { type: "note", text: "Potrzebujesz konta Discord do logowania, konta Stripe, które może przyjmować płatności w twoim kraju, i serwera Minecraft Java Edition, na którym możesz instalować pluginy (Spigot lub Paper od 1.8.8, Folia od 1.20.1 albo sieć BungeeCord, Waterfall lub Velocity)." },
    { type: "h2", text: "1. Załóż sklep" },
    { type: "p", text: `Zaloguj się przez Discord, otwórz panel i kliknij Nowy sklep. Kreator pyta o nazwę, grę, walutę i język, a obok widać podgląd na żywo. Wybierz PLN, jeśli grają u ciebie głównie Polacy: wtedy gracze zobaczą BLIK i Przelewy24. Do wyboru jest ${CURRENCIES.length} walut i ${LOCALES.length} języków, a oba ustawienia zmienisz później w Ustawieniach.` },
    { type: "h2", text: "2. Połącz Stripe" },
    { type: "p", text: "Otwórz Portfel i kliknij Połącz Stripe. Stripe poprosi o dane firmy lub osoby prywatnej i konto bankowe na swoich stronach, a potem odeśle cię z powrotem. Bez tego nic nie sprzedasz, bo płatności powstają bezpośrednio na twoim koncie: pieniądze nie przechodzą przez quickshop. Weryfikacja zwykle trwa do jednego dnia." },
    { type: "h2", text: "3. Wybierz motyw" },
    { type: "p", text: "Nowy sklep nie jest jeszcze otwarty: dopóki nie zainstalujesz motywu, jego strona odpowiada, że nie istnieje. Otwórz Motywy, przetestuj dowolny na żywo i zainstaluj go w sklepie. W zakładce Wygląd zmienisz kolory, karty, przyciski i baner, w każdym planie." },
    { type: "h2", text: "4. Dodaj produkty i komendy" },
    { type: "p", text: "Otwórz Produkty i dodaj to, co sprzedajesz: nazwę, cenę, opcjonalnie obrazek i opis oraz komendy z konsoli, które wydają zakup. {player} zamienia się w nick kupującego, więc ranga to jedna komenda LuckPerms:" },
    { type: "code", text: "lp user {player} parent add vip" },
    { type: "p", text: "Klucze do skrzynek, kity i waluta w grze działają tak samo: każda komenda z konsoli. Ustaw Limit na zamówienie na 1 dla rzeczy, które gracz potrzebuje raz, a Cena pierwotna pokaże promocję. Przenosisz się z Tebex lub CraftingStore? Importer skopiuje pakiety jako ukryte produkty." },
    { type: "h2", text: "5. Zainstaluj plugin" },
    { type: "steps", items: [
      "Pobierz plik jar (z panelu sklepu albo z wydań pluginu na GitHubie), wrzuć go do folderu plugins i uruchom serwer raz.",
      "W Ustawieniach sklepu utwórz klucz API (pokazuje się tylko raz) i skopiuj ID sklepu.",
      "Wklej oba do plugins/quickshop/config.yml jako shopId i apiKey, potem wpisz /quickshop reload.",
      "Wpisz /quickshop test. Komunikat \"Connected to the API successfully.\" oznacza, że serwer jest połączony.",
    ] },
    { type: "p", text: "Masz sieć serwerów? Plugin działa za BungeeCord, Waterfall i Velocity, a każde zamówienie wykonuje się tylko na serwerze, do którego należy produkt." },
    { type: "h2", text: "6. Przetestuj zakup i udostępnij link" },
    { type: "p", text: "Utwórz voucher na jeden z produktów, wykorzystaj go w swoim sklepie na swój nick i zobacz, jak komendy wykonują się w grze. Nic to nie kosztuje, a w Zamówieniach pojawi się darmowe zamówienie. Gdy działa, udostępnij link do sklepu graczom albo podepnij [własną domenę](/features/custom-domains), na przykład sklep.twojserwer.pl." },
    { type: "h2", text: "Zanim wystartujesz" },
    { type: "list", items: [
      "Przeczytaj zasady Mojang: nie wolno sprzedawać przewagi nad innymi graczami. Kosmetyki, prefiksy i rangi bez przewagi w grze są w porządku.",
      "To ty jesteś sprzedawcą. Podatki, zwroty i chargebacki ze sprzedaży są po twojej stronie, na twoim koncie Stripe.",
      `Prowizja quickshop zależy od planu: ${FREE_FEE} w Free, ${PRO_FEE} w Pro i ${NETWORK_FEE} w Network. Opłaty Stripe są osobno. Szczegóły w [cenniku](/pl/cennik).`,
    ] },
  ],
};
