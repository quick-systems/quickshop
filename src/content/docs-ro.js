// Romanian documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Romanian versions show them.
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

export const CURRENCY_NAMES_RO = Object.freeze({
  PLN: "zlot polonez",
  EUR: "euro",
  USD: "dolar american",
  GBP: "liră sterlină",
  CAD: "dolar canadian",
  AUD: "dolar australian",
  CHF: "franc elvețian",
  SEK: "coroană suedeză",
  NOK: "coroană norvegiană",
  DKK: "coroană daneză",
  CZK: "coroană cehă",
  BRL: "real brazilian",
  JPY: "yen japonez",
});

export const LANGUAGE_NAMES_RO = Object.freeze({
  en: "engleză",
  pl: "poloneză",
  de: "germană",
  fr: "franceză",
  es: "spaniolă",
  it: "italiană",
  pt: "portugheză (Brazilia)",
  nl: "olandeză",
  sv: "suedeză",
  nb: "norvegiană",
  da: "daneză",
  fi: "finlandeză",
  cs: "cehă",
  sk: "slovacă",
  hu: "maghiară",
  ro: "română",
  tr: "turcă",
  uk: "ucraineană",
  ja: "japoneză",
});

export const VARIABLE_DESCRIPTIONS_RO = Object.freeze({
  player: "Numele de Minecraft al cumpărătorului",
  product: "Numele acestui produs",
  price: "Prețul unei bucăți în magazinul tău, înainte de codurile promoționale",
  currency: "Codul monedei magazinului tău",
  shop: "Numele magazinului tău",
  order_id: "ID-ul comenzii, util în loguri și când ajuți un cumpărător",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Niciunul" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_RO[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_RO[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("ro-RO");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("ro-RO")} - ${max.toLocaleString("ro-RO")}`];
});

const CUSTOM_DOMAIN = {
  section: "Vânzări",
  slug: "custom-domain",
  title: "Domeniu propriu",
  summary: "Deschide magazinul pe propriul domeniu, de exemplu shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Magazinul tău poate rula pe un domeniu pe care îl deții, de exemplu shop.example.com, în loc de linkul quickshop. Plata, pluginul și livrarea funcționează la fel: după plata prin Stripe, cumpărătorii se întorc pe domeniul tău, iar linkul quickshop continuă să funcționeze.",
    },
    { type: "heading", text: "Configurare" },
    {
      type: "steps",
      items: [
        "Deschide „Setări” al magazinului, găsește „Domeniu propriu”, scrie domeniul și apasă „Adaugă domeniul”. Panoul îți arată unde gestionezi DNS-ul acelui domeniu, de exemplu în Cloudflare.",
        DOMAIN_CONNECT
          ? "Dacă panoul îți propune „Conectează-te cu Cloudflare”, apasă, autentifică-te în Cloudflare dacă e nevoie și aprobă modificarea. Cloudflare adaugă ambele înregistrări cu setarea „DNS only” și te trimite înapoi la „Setări”, unde DNS-ul se verifică singur. Altfel, sau dacă preferi, apasă „Adaugă înregistrările manual”."
          : "Autentifică-te acolo unde gestionezi DNS-ul acelui domeniu (la registrar, în Cloudflare, OVH și așa mai departe).",
        `${DOMAIN_CONNECT ? "Ca să adaugi înregistrările manual, creează" : "Creează"} fiecare înregistrare exact ca în tabelul din panou: tip, nume, valoare și, în Cloudflare, „Proxy status” setat pe „DNS only”.`,
        "Așteaptă câteva minute și apasă „Verifică DNS”. Când ambele teste trec, domeniul are starea „Live”.",
        "Deschide domeniul. Prima vizită poate dura câteva secunde, pentru că atunci se emite certificatul HTTPS.",
      ],
    },
    { type: "heading", text: "Înregistrări" },
    {
      type: "table",
      columns: ["Domeniul tău", "Înregistrare", "Valoare", "Proxy"],
      rows: [
        ["Subdomeniu, de ex. shop.example.com", "CNAME cu numele shop", PROXY_HOST, "DNS only"],
        ["Domeniu principal, de ex. example.com", "Înregistrare A cu numele @", "Adresa IP afișată în panou", "DNS only"],
        ["Oricare", "TXT cu numele _quickshop.shop (sau _quickshop pentru domeniul principal)", "quickshop-verify= și codul afișat în panou", "Fără proxy"],
      ],
    },
    {
      type: "p",
      text: "Înregistrarea TXT confirmă că domeniul îți aparține și îl leagă de acest magazin, așa că nimeni altcineva nu îl poate conecta. Nu o șterge. Numele le scrii relativ la domeniul tău, așa cum cer majoritatea furnizorilor DNS: shop, @ sau _quickshop.shop. Dacă furnizorul tău cere numele complet, de exemplu _quickshop.shop.example.com, folosește numele gri afișat în panou sub fiecare înregistrare.",
    },
    {
      type: "note",
      text: "În Cloudflare, înregistrarea CNAME sau A trebuie să aibă „DNS only” (norul gri), niciodată „Proxied” (norul portocaliu). Norul portocaliu ascunde adresa quickshop, deci „Verifică DNS” nu trece, iar domeniul nu primește certificat HTTPS. Panoul scrie „DNS only” la fiecare înregistrare care are comutator de proxy.",
    },
    {
      type: "note",
      text: `Subdomeniul e cel mai simplu. La majoritatea furnizorilor, domeniul principal nu poate avea o înregistrare CNAME, așa că folosește o înregistrare A. ALIAS, ANAME sau aplatizarea CNAME (CNAME flattening) pe domeniul principal, cu țintă ${PROXY_HOST}, funcționează și ele. Un magazin poate folosi domeniul tău (example.com) sau un singur subdomeniu al lui (shop.example.com), nu unul mai adânc, ca a.shop.example.com.`,
    },
    { type: "heading", text: "Cât durează" },
    {
      type: "p",
      text: "Majoritatea furnizorilor publică înregistrările noi în câteva minute, unii în câteva ore, iar în cazuri rare durează până la 48 de ore. „Verifică DNS” verifică înregistrările de la zero de fiecare dată, așa că dacă testul nu trece încă, apasă-l mai târziu. O înregistrare modificată poate rămâne în cache cât a fost vechiul ei TTL, de aceea un TTL de 300 de secunde ajută pe durata configurării.",
    },
    { type: "heading", text: "Planuri și echipă" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Domeniul propriu funcționează în orice plan."
        : "Domeniul propriu există în planurile Pro și Network. Dacă proprietarul magazinului revine la Free, domeniul nu mai deschide magazinul, dar rămâne salvat și funcționează din nou imediat ce proprietarul are Pro sau Network.",
    },
    { type: "p", text: "Doar proprietarul magazinului poate adăuga, conecta, verifica sau elimina domeniul. Autentificarea, panoul și documentele legale se deschid întotdeauna pe quickshop însuși." },
    { type: "heading", text: "Eliminarea domeniului" },
    { type: "p", text: "Apasă „Elimină” în „Setări”. Magazinul nu mai funcționează imediat pe acel domeniu; apoi șterge înregistrările la furnizorul tău DNS." },
    { type: "heading", text: "Depanare" },
    {
      type: "table",
      columns: ["Ce vezi", "Soluție"],
      rows: [
        ["„Not pointing to quickshop yet: No CNAME record / No A record”", "Înregistrarea lipsește sau nu e încă publicată. Verifică-i numele și așteaptă câteva minute."],
        ["„Prin proxy Cloudflare”", "Înregistrarea are „Proxied” (norul portocaliu). În Cloudflare, editează-o și setează „Proxy status” pe „DNS only” (norul gri)."],
        ["„Indică în altă parte”", "Înregistrarea CNAME sau A are altă valoare. Schimb-o cu valoarea din panou."],
        ["„Altă înregistrare stă în cale”", "O înregistrare A în plus sau o înregistrare AAAA (IPv6) arată în altă parte, așa că o parte dintre vizitatori nu ajung la magazin. Șterge înregistrarea indicată în mesaj."],
        ["„TXT-ul de proprietate nu a fost găsit încă”", "Creează înregistrarea TXT cu numele și valoarea din panou, apoi așteaptă câteva minute."],
        ["„TXT-ul de proprietate are altă valoare”", "Copiază din nou valoarea din panou, fără ghilimele și fără spații."],
        [
          "„Acest domeniu este conectat la un alt magazin quickshop”",
          "Cineva l-a adăugat mai devreme. Dacă domeniul e al tău, adaugă înregistrarea TXT afișată, șterge orice altă înregistrare TXT quickshop-verify= cu același nume, așteaptă câteva minute și adaugă din nou domeniul: se mută la magazinul tău.",
        ],
        ["„Domeniile rădăcină nu sunt încă disponibile”", "Folosește un subdomeniu, de exemplu shop.example.com."],
        [
          "Avertisment de certificat sau de confidențialitate în browser",
          "Așteaptă un minut și reîncarcă pagina; certificatul se emite la prima vizită. Dacă avertismentul rămâne, apasă „Verifică DNS”: domeniul trebuie să aibă starea „Live”.",
        ],
        ["O pagină simplă „Nu a fost găsit” pe domeniu", "Domeniul nu are starea „Live”: nu e încă verificat, magazinul nu e încă deschis sau proprietarul nu are Pro ori Network."],
      ],
    },
  ],
};

export const DOCS_RO = [
  {
    section: "Primii pași",
    slug: "introduction",
    title: "Introducere",
    summary: "Ce este quickshop și cum funcționează vânzarea.",
    blocks: [
      {
        type: "p",
        text: "quickshop îți permite să vinzi obiecte pe serverul tău de joc - ranguri, chei, kituri și orice altceva - și le livrează automat în clipa în care jucătorul plătește. Astăzi sunt acceptate serverele Minecraft Java Edition pe Spigot și Paper de la 1.8.8, Folia de la 1.20.1 și rețelele BungeeCord, Waterfall și Velocity. Alte jocuri vor veni mai târziu. Detalii în articolul [Platforme acceptate](#platforms).",
      },
      {
        type: "p",
        text: "Sistemul are trei părți. În panou creezi magazine, produse și plăți. Pe pagina magazinului cumpără jucătorii. Pluginul quickshop de pe serverul tău primește comenzile plătite și execută comenzile lor în consolă.",
      },
      {
        type: "p",
        text: "Banii rămân la tine. Plățile se fac în propriul tău cont Stripe, quickshop nu ține niciodată soldul tău, iar Stripe virează fondurile în contul tău bancar după programul lui obișnuit. Începe gratuit și treci la Pro sau Network când îți prinde bine un comision mai mic sau mai multe magazine.",
      },
      {
        type: "note",
        text: "Ai nevoie de un cont Discord pentru autentificare, de un cont Stripe care poate primi plăți în țara ta și de un server Minecraft pe care poți instala pluginuri. Panoul este și în română; numele butoanelor apar aici între ghilimele.",
      },
      {
        type: "p",
        text: "Abia începi? Citește pe rând [Creează un magazin](#create-a-shop), [Conectează Stripe](#connect-stripe) și [Lista dinaintea lansării](#go-live). [Depanare](#troubleshooting) adună cele mai frecvente mesaje și îți spune ce să faci cu ele.",
      },
    ],
  },
  {
    section: "Primii pași",
    slug: "create-a-shop",
    title: "Creează un magazin",
    summary: "Primul tău magazin se deschide într-un minut.",
    blocks: [
      { type: "p", text: "Autentifică-te prin Discord, deschide panoul și apasă „Magazin nou”. Asistentul te întreabă cinci lucruri, iar alături arată o previzualizare live a magazinului:" },
      {
        type: "table",
        columns: ["Pas", "Ce alegi"],
        rows: [
          ["„Name”", `Numele afișat în antetul magazinului, până la ${MAX_SHOP_NAME} de caractere.`],
          ["„Joc”", "Minecraft. Alte jocuri vor veni mai târziu."],
          ["„Monedă”", "Moneda în care plătesc jucătorii. În ea îți stabilești prețurile produselor și în ea încasează Stripe. Vezi [Monede și limbi](#currencies-languages)."],
          [
            "„Limbă”",
            "Limba magazinului, a coșului, a mesajelor și a plății Stripe. La început e limba browserului tău, iar alegerea unei monede precum PLN sau JPY sugerează limba potrivită, până o alegi tu.",
          ],
          ["„Rezumat”", "Verifică totul și apasă „Creează magazinul”. „Editează” te duce înapoi la orice pas."],
        ],
      },
      { type: "p", text: "Numele, moneda și limba le poți schimba mai târziu în „Setări” al magazinului." },
      { type: "heading", text: "După creare" },
      {
        type: "p",
        text: "Ajungi pe pagina magazinului. Ea arată câștigul total, graficul vânzărilor, venitul din ultimele 24 de ore, 7 și 30 de zile și grila „Gestionează”: „Produse”, „Moduri de server”, „Coduri de reducere”, „Vouchere”, „Comenzi”, „Echipă”, „MOTD” și „Setări”. „Editează” deschide setările, iar „Vezi” deschide pagina magazinului într-un tab nou.",
      },
      {
        type: "note",
        text: "Un magazin nou nu e încă deschis. Pagina lui răspunde „not found”, iar plata e respinsă până când instalezi o temă. Bannerul „Alege o temă” te duce acolo. Vezi [Lista dinaintea lansării](#go-live).",
      },
      { type: "heading", text: "Câte magazine" },
      {
        type: "p",
        text: `Free include ${SHOP_LIMIT} magazin al tău, Pro până la ${PRO_LIMITS.shops}, iar Network nu are limită de plan, în limitele unei utilizări corecte. Magazinele pe care ți le-au dat în folosință alții nu se numără. De obicei se creează un magazin pentru fiecare server sau rețea. Magazinele pe care le ai deja continuă să funcționeze după trecerea la un plan mai mic; doar nu mai poți deschide altul.`,
      },
      {
        type: "p",
        text: "Dacă quickshop îți cere să accepți documentele actuale, citește documentele enumerate, bifează căsuța și continuă. Navigarea, exportul datelor și ștergerea contului nu cer asta niciodată.",
      },
    ],
  },
  {
    section: "Primii pași",
    slug: "connect-stripe",
    title: "Conectează Stripe",
    summary: "Configurează plățile înainte să începi să vinzi.",
    blocks: [
      {
        type: "p",
        text: "Deschide „Portofel” din meniul panoului și apasă „Conectează Stripe”. Pe paginile lui, Stripe îți cere datele firmei și ale contului bancar, apoi te trimite înapoi. Fără asta nu poți vinde nimic, pentru că plățile ajung direct în contul tău.",
      },
      {
        type: "table",
        columns: ["Stare", "Ce înseamnă"],
        rows: [
          ["„Neconectat”", "Nu ai încă un cont Stripe. Apasă „Conectează Stripe”."],
          ["„Configurare neterminată”", "Stripe mai are nevoie de date. Apasă „Termină configurarea Stripe”; pagina arată câte puncte mai așteaptă Stripe."],
          [
            "„În verificare”",
            "Datele sunt trimise, iar Stripe le verifică. De obicei durează până la o zi și nu trebuie să faci nimic. Un cont în modul de test poate rămâne aici până îl treci în modul de producție.",
          ],
          ["„Conectat”", "Poți vinde. Pagina arată țara ta și moneda plăților către tine."],
        ],
      },
      {
        type: "p",
        text: "Lista de sub stare urmărește „Datele firmei au fost trimise”, „Plăți cu cardul activate” și „Încasările în banca ta sunt activate”. „Panoul Stripe” deschide contul tău Stripe, unde vezi plăți, rambursări, dispute și viramente. După conectare, comutatorul „FACTURI PENTRU CUMPĂRĂTORI” de mai jos activează facturile Stripe pentru vânzările tale (vezi [Facturi și chitanțe](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop nu vede niciodată datele cardurilor sau cheile API Stripe. Un singur cont Stripe deservește toate magazinele tale. Magazinele pe care doar le ajuți să le conduci, ca membru al echipei, primesc plăți în contul Stripe al proprietarului lor, nu în al tău.",
      },
    ],
  },
  {
    section: "Primii pași",
    slug: "go-live",
    title: "Lista dinaintea lansării",
    summary: "Tot ce are nevoie magazinul înainte ca jucătorii să înceapă să cumpere.",
    blocks: [
      {
        type: "steps",
        items: [
          "Pagina „Portofel” arată Stripe ca „Conectat”.",
          "Magazinul are o temă. Deschide „Teme”, alege o temă și instalează-o pe magazin - asta deschide magazinul.",
          "Există cel puțin un produs cu comenzi și cu „Arată în magazin” activ.",
          "Pluginul e instalat, ID-ul magazinului și cheia API sunt în configurarea lui, iar /quickshop test răspunde „Connected to the API successfully.”",
          "„Setări” al magazinului arată „Plugin conectat” în secțiunea „CONECTAREA SERVERULUI”.",
          "Fă o livrare de probă: generează un singur voucher, revendică-l pe pagina magazinului cu numele tău și urmărește cum se execută comenzile. Nu costă nimic, iar în „Comenzi” apare ca o comandă gratuită.",
        ],
      },
      {
        type: "p",
        text: "Apoi distribuie linkul de la butonul „Vezi” de pe pagina magazinului: https://quickshop.kotelek.dev/shop/<ID-ul magazinului tău>. Previzualizările linkului pe Discord și în alte locuri arată logoul și numele magazinului tău.",
      },
    ],
  },

  {
    section: "Magazinul tău",
    slug: "shop-settings",
    title: "Setările magazinului",
    summary: "Fiecare opțiune de pe pagina „Setări”.",
    blocks: [
      {
        type: "p",
        text: "Deschide magazinul și apasă „Setări” (sau „Editează”). Modificările se adună într-o bară din josul ecranului: „Salvează modificările” (sau Ctrl+S / Cmd+S) le salvează, „Renunță” le anulează, iar dacă ieși din pagină cu modificări nesalvate, apare o întrebare.",
      },
      {
        type: "table",
        columns: ["Opțiune", "Ce face", "Limite"],
        rows: [
          ["„Numele magazinului”", "Apare în antetul magazinului și în previzualizările linkului.", `Până la ${MAX_SHOP_NAME} de caractere.`],
          ["„Logo”", "Apare în antetul magazinului și în previzualizările linkului.", "PNG, JPG, WEBP sau GIF, până la 2 MB."],
          ["„Monedă”", "Moneda în care plătesc jucătorii. Salvarea uneia noi recalculează prețurile tuturor produselor, detalii mai jos.", `Una dintre cele ${CURRENCIES.length} monede acceptate.`],
          [
            "„Limba magazinului”",
            "În această limbă văd jucătorii magazinul, coșul și plata Stripe. Numele și descrierile produselor rămân așa cum le scrii tu.",
            `Una dintre cele ${LOCALES.length} limbi acceptate.`,
          ],
          [
            "„Adresa rețelei”",
            "Adresa publică la care intră jucătorii, de exemplu play.example.net. Magazinul arată atunci numărul de jucători în timp real și butonul „Copiază IP-ul”. Lasă gol ca să le ascunzi pe amândouă.",
            `Până la ${MAX_NETWORK_ADDRESS} de caractere.`,
          ],
        ],
      },
      { type: "heading", text: "Schimbarea monedei" },
      {
        type: "p",
        text: "Salvarea unei monede noi cere confirmare, apoi recalculează prețurile tuturor produselor și prețurile inițiale (tăiate) la cursul de azi, rotunjind la subunitatea monedei (la yeni întregi pentru JPY). Jucătorii văd imediat prețurile noi. Comenzile vechi își păstrează moneda. Codurile promoționale procentuale nu necesită modificări. Se convertesc și prețurile opțiunilor, prețurile fixe de promoție, codurile cu sumă fixă, valorile minime ale coșului și obiectivul lunar.",
      },
      {
        type: "note",
        text: "Dacă cursul de azi nu poate fi obținut, nu se salvează nimic, iar panoul arată „Today's exchange rate could not be loaded, so nothing was changed.” Încearcă din nou peste câteva minute.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "Panoul „TEMĂ” arată tema instalată. Dacă tema are mai multe palete de culori, proprietarul le poate comuta aici, iar magazinul folosește imediat noile culori. „Schimbă tema” deschide magazinul de teme, iar „Personalizează aspectul” deschide pagina Look a magazinului. Vezi [Teme](#themes) și [Look](#look).",
      },
      { type: "heading", text: "Conectarea serverului" },
      {
        type: "p",
        text: "Această secțiune te duce prin configurarea pluginului: „Creează o cheie pentru acest magazin”, „Copiază ID-ul”, lipirea ambelor valori în configurarea pluginului și comanda /quickshop test. Starea de dedesubt se schimbă când pluginul se conectează la quickshop. Vezi [Instalarea pluginului](#install-plugin).",
      },
      { type: "heading", text: "Ștergerea magazinului" },
      {
        type: "p",
        text: "Doar proprietarul vede „ZONĂ PERICULOASĂ”. „Șterge magazinul” șterge definitiv magazinul împreună cu produsele, modurile de server, codurile promoționale, voucherele, comenzile și imaginile încărcate. Dacă vrei să păstrezi istoricul comenzilor, folosește mai întâi „Cere-ți datele” pe pagina „Cont”. Ștergerea e respinsă atunci când:",
      },
      {
        type: "list",
        items: [
          "o comandă are o dispută deschisă în Stripe - așteaptă să o închidă Stripe;",
          "o comandă din ultimele 120 de zile, plătită sau gratuită, nu e nici livrată, nici rambursată - livrează-o mai întâi, marchează-o ca livrată sau rambursează banii;",
          "o plată Stripe din acest magazin e încă deschisă sau așteaptă o plată amânată, de exemplu un transfer bancar - așteaptă să fie plătită sau să expire (plățile expiră după aproximativ 30 de minute).",
        ],
      },
    ],
  },
  {
    section: "Magazinul tău",
    slug: "currencies-languages",
    title: "Monede și limbi",
    summary: "În ce plătesc jucătorii și în ce limbă citesc.",
    blocks: [
      { type: "heading", text: "Monede" },
      {
        type: "p",
        text: `Magazinul are o singură monedă: ${CURRENCY_LIST}. Jucătorii plătesc mereu în ea - magazinul nu are comutator de monede. Dacă e diferită de moneda plăților tale, Stripe o convertește.`,
      },
      {
        type: "p",
        text: "Fiecare comandă plătită, după codurile promoționale, trebuie să fie de cel puțin minimul Stripe pentru acea monedă. Coșul arată minimul cât timp totalul e mai mic, iar plata răspunde „Valoarea minimă a comenzii este ...” cu suma. O comandă gratuită (cod de 100% sau voucher) nu are minim. Prețul unui singur produs se încadrează în intervalele din tabel.",
      },
      {
        type: "table",
        columns: ["Moneda", "Cea mai mică comandă plătită", "Prețul unui produs"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY nu are subdiviziuni: prețurile sunt în yeni întregi.",
          "Dacă primești plățile Stripe în altă monedă, Stripe convertește totalul, iar acesta trebuie să respecte și minimul acelei monede (de exemplu 2.00 PLN sau 15.00 CZK). Un total prea mic primește mesajul „Această comandă este sub cea mai mică plată pe care o poate accepta acest magazin. Adaugă mai multe produse.” Prețurile în moneda plăților către tine te ajută să eviți asta.",
        ],
      },
      { type: "heading", text: "Limbi" },
      { type: "p", text: `Magazinul vorbește limba setată în „Setări”: ${LANGUAGE_LIST}. Jucătorii nu o pot schimba.` },
      {
        type: "p",
        text: "Se traduc: butoanele, coșul, mesajele și erorile, plus pagina de plată Stripe (pentru ucraineană, Stripe alege singur limba). Nu se traduc: tot ce scrii tu (numele magazinului, produsele, modurile de server, MOTD), e-mailurile de confirmare și previzualizările linkului. Documentele legale există în engleză și poloneză; celelalte limbi trimit la versiunea în engleză.",
      },
    ],
  },
  {
    section: "Magazinul tău",
    slug: "team",
    title: "Invită oameni în magazin",
    summary: "Lasă echipa să administreze magazinul fără să împărțiți datele de autentificare.",
    blocks: [
      {
        type: "p",
        text: `Deschide magazinul și apasă „Echipă” (în meniul magazinului sau în grila „Gestionează”) ca să inviți pe cineva să te ajute. Inviți după adresa de e-mail sau după numele de utilizator Discord - cel cu @, cu care se face autentificarea, nu numele afișat. Locurile din echipă depind de planul proprietarului magazinului: niciunul în Free, până la ${PRO_LIMITS.teamMembers} persoane pe magazin în Pro și ${NETWORK_LIMITS.teamMembers} în Network, inclusiv invitațiile în așteptare. Cei care sunt deja în echipă rămân și după trecerea la un plan mai mic.`,
      },
      {
        type: "steps",
        items: [
          "Deschide magazinul, apoi „Echipă”.",
          "Scrie adresa de e-mail sau numele de utilizator Discord și apasă „Invită”.",
          "Persoana invitată primește un e-mail cu un link. Dacă nu are o adresă la care se poate trimite e-mail, linkul ajunge în clipboardul tău și îl trimiți tu. „Invitații în așteptare” arată fiecare link cu un buton de copiere.",
          "Persoana se autentifică prin Discord și acceptă invitația. Magazinul apare atunci în panoul ei, cu eticheta „Partajat cu tine”.",
        ],
      },
      {
        type: "p",
        text: "Invitația funcționează doar pentru persoana pe care o indică: invitația prin e-mail pentru contul Discord cu acea adresă de e-mail, invitația după nume pentru contul cu acel nume de utilizator Discord. E valabilă 7 zile, până o folosești sau o retragi. Poți trimite până la 20 de invitații pe oră.",
      },
      {
        type: "p",
        text: "În Pro, fiecare membru al echipei administrează întregul magazin: produsele, modurile de server, codurile promoționale, voucherele, MOTD, comenzile și rambursările. În Network, dai fiecărei persoane un rol care decide ce poate face, de exemplu asistență care se ocupă de comenzi și livrări, dar nu de produse. O cheie API creată de un membru al echipei funcționează și pentru acest magazin, deci el poate porni pluginul pe propriul server.",
      },
      {
        type: "note",
        text: "Doar tu, proprietarul, poți șterge magazinul, schimba tema, paleta sau Look-ul lui, marca manual comenzile ca livrate și invita sau elimina oameni - planul tău, celelalte magazine ale tale și viramentele tale Stripe rămân ale tale. Când elimini pe cineva de pe pagina „Echipă”, accesul lui, inclusiv cheile lui API pentru acest magazin, se încheie imediat. Un membru al echipei poate și să părăsească singur magazinul.",
      },
      { type: "heading", text: "Când o invitație este respinsă" },
      {
        type: "table",
        columns: ["Mesaj", "Ce faci"],
        rows: [
          ["„This invitation was sent to ...”", "Persoana e autentificată cu alt cont Discord. Să se autentifice cu cel invitat."],
          ["„Sign out and sign in with Discord again ...”", "quickshop nu a putut citi numele ei actual de utilizator Discord. O nouă autentificare îl reîmprospătează."],
          ["„Mai multe conturi se potrivesc cu acest nume de utilizator Discord”", "Invită persoana prin adresa de e-mail."],
          ["„Această invitație nu mai este valabilă”", "Invitația a expirat, a fost folosită sau a fost retrasă. Trimite una nouă."],
        ],
      },
    ],
  },
  {
    section: "Magazinul tău",
    slug: "motd",
    title: "Mesajul zilei (MOTD)",
    summary: "Noutăți și linkuri în partea de sus a magazinului.",
    blocks: [
      {
        type: "p",
        text: "Deschide magazinul și apasă „MOTD”. Activează „Arată în magazinul meu”, completează câmpurile de care ai nevoie și salvează (Ctrl+S / Cmd+S). Previzualizarea arată mesajul pe calculator și pe telefon. Nu se afișează nimic cât timp comutatorul e oprit sau toate câmpurile sunt goale.",
      },
      {
        type: "table",
        columns: ["Câmp", "Ce este", "Limită"],
        rows: [
          ["„Evidențiere”", "O linie scurtă pe banner, cu un ton: „Info”, „Succes”, „Avertisment” sau „Pericol”.", `${MOTD_LIMITS.highlight} de caractere`],
          ["„Titlu”", "Un titlu pe o singură linie.", `${MOTD_LIMITS.title} de caractere`],
          [
            "„MESAJ”",
            "Textul principal. Acceptă **bold**, *italic*, [etichetă](https://example.com) și întreruperi de rând; restul se afișează ca text simplu.",
            `${MOTD_LIMITS.body} de caractere`,
          ],
          ["„ANUNȚ”", "O notă mai mică, de exemplu orele unei întreruperi tehnice. Acceptă bold, italic și linkuri.", `${MOTD_LIMITS.notice} de caractere`],
          ["„Linkuri”", "Butoane, de exemplu Discord sau Regulament.", `Până la ${MOTD_LIMITS.links}, etichete până la ${MOTD_LIMITS.linkLabel} de caractere`],
        ],
      },
      { type: "note", text: "Se acceptă doar linkuri https://, fără nume de utilizator și parolă în adresă. Locul în care apare MOTD pe pagină depinde de temă." },
    ],
  },

  {
    section: "Vânzări",
    slug: "add-products",
    title: "Adaugă produse",
    summary: "Creează obiectele pe care le pot cumpăra jucătorii.",
    blocks: [
      { type: "p", text: `În magazin deschide „Produse” și apasă „Adaugă un produs”. Un produs are nevoie de un nume, un preț și, de obicei, de comenzile care îl livrează. Free arată până la ${FREE_LIMITS.activeProductsPerShop} de produse într-un magazin, iar Pro până la ${PRO_LIMITS.activeProductsPerShop}; Network nu are limită de plan. Produsele ascunse nu se numără.` },
      {
        type: "table",
        columns: ["Câmp", "Ce face", "Limite"],
        rows: [
          ["„Name”", "Asta vede jucătorul, de ex. „Rang VIP”.", `Obligatoriu, până la ${PRODUCT_LIMITS.name} de caractere.`],
          ["„Descriere”", "Apare sub nume în magazin. Întreruperile de rând se păstrează.", `Opțional, până la ${PRODUCT_LIMITS.description} de caractere.`],
          ["„Imaginea produsului”", "Apare lângă produs pe pagina magazinului.", "Opțional. PNG, JPG, WEBP sau GIF, până la 2 MB."],
          [
            "„Mod de server”",
            "Apare când magazinul are moduri de server. Comenzile ajung pe serverul acelui mod. Implicit „Fără un mod anume, apare în Toate”.",
            "Vezi [Moduri de server și rețele](#server-modes).",
          ],
          ["„Comenzi”", "Comenzile de consolă care livrează achiziția. Vezi [Comenzi și variabile](#commands).", `Până la ${PRODUCT_LIMITS.commands} de comenzi, în total ${PRODUCT_LIMITS.action} de caractere.`],
          [
            "„Preț”",
            "Prețul unei bucăți în moneda magazinului. Separă subunitățile cu punct, de ex. 9.99; JPY acceptă yeni întregi. Formularul avertizează când o bucată costă mai puțin decât cea mai mică comandă plătită.",
            "De la cea mai mică unitate până la aproximativ 100 000 de dolari americani în moneda ta, vezi [Monede și limbi](#currencies-languages).",
          ],
          ["„Preț inițial”", "Apare lângă preț, tăiat, la o promoție.", "Opțional, trebuie să fie mai mare decât prețul."],
          [
            "„Limită per comandă”",
            "Cel mai mare număr de bucăți din acest produs într-o comandă. Pune 1 pentru ranguri de care jucătorul are nevoie o singură dată.",
            `Opțional, de la 1 la ${PRODUCT_LIMITS.maxPerOrder}. Câmpul gol permite 64.`,
          ],
          ["„Arată în magazin”", "Dezactivat, ascunde produsul: jucătorii nu îl pot vedea și nici cumpăra, dar voucherele lui continuă să funcționeze.", "Implicit activat."],
        ],
      },
      { type: "p", text: "Un produs fără comenzi se poate vinde, dar livrarea lui nu face nimic pe server - folosește asta doar pentru lucruri pe care le dai tu manual." },
      { type: "heading", text: "Gestionarea produselor" },
      {
        type: "list",
        items: [
          "Pagina „Produse” arată fiecare produs cu preț, preț promoțional, prima comandă și etichetele „Ascuns” și „Max” (limita pe comandă). Căutarea găsește produsele după nume sau comandă.",
          "„Editează” deschide formularul. „Duplică” din partea de sus a formularului deschide o copie cu câmpurile completate și cu „ (copie)” adăugat la nume; copia se creează abia după salvare.",
          "O schimbare de preț ajunge imediat în magazin. Un jucător care are deja produsul în coș va plăti prețul nou pe pagina Stripe.",
          "Ascunderea sau ștergerea unui produs îl scoate imediat din vânzare. Un jucător care îl are în coș va vedea „Nu mai este disponibil și a fost scos din coșul tău” și poate plăti restul.",
          "Ștergerea unui produs șterge și voucherele lui. Comenzile plasate rămân, iar cele nelivrate vor fi livrate în continuare cu comenzile cu care au fost cumpărate.",
        ],
      },
    ],
  },
  {
    section: "Vânzări",
    slug: "import",
    title: "Import din Tebex sau CraftingStore",
    summary: "Mută categoriile și pachetele în câteva minute.",
    blocks: [
      {
        type: "p",
        text: "Te muți de la Tebex sau CraftingStore? Deschide „Produse” în magazin și apasă „Importă”. quickshop îți citește catalogul cu cheia ta, îți arată ce a găsit și copiază pachetele alese în magazin, ca produse ascunse.",
      },
      {
        type: "steps",
        items: [
          "Alege Tebex sau CraftingStore și lipește cheia. La Tebex este „Public token” din panoul de creator, la „Developers”, „API keys”. La CraftingStore este tokenul unuia dintre serverele tale, la „Servers” în panoul lui.",
          "Apasă „Încarcă pachetele”. Lista arată numele, prețul, descrierea și imaginea fiecărui pachet, grupate pe categorii, împreună cu ceea ce quickshop nu poate copia.",
          "Bifează pachetele dorite și apasă „Importă”. Pachetele cu același nume ca un produs deja existent în magazin sunt debifate la început.",
          "Pagina următoare arată de ce mai are nevoie fiecare produs. Deschide-le pe rând, adaugă comenzile, verifică prețul și activează „Arată în magazin”.",
        ],
      },
      { type: "heading", text: "Ce se copiază" },
      {
        type: "table",
        columns: ["În magazinul vechi", "În quickshop"],
        rows: [
          ["Numele pachetului", `Numele produsului, până la ${PRODUCT_LIMITS.name} de caractere.`],
          ["Prețul", "Același număr. Nu se convertește dacă magazinul vechi folosea altă monedă, așa că verifică-l."],
          ["Descrierea", `Text simplu, fără formatare (întreruperile de rând și buletele se păstrează), până la ${PRODUCT_LIMITS.description} de caractere.`],
          ["Imaginea", "Se copiază în quickshop când Tebex sau CraftingStore o găzduiesc la ele și este PNG, JPG, WEBP sau GIF de până la 2 MB."],
          [
            "Categoria",
            "Un mod de server cu același nume (până la 40 de caractere) și fără adresă internă, deci îl poate livra orice server. O subcategorie devine modul „Categorie / Subcategorie”, iar un mod existent cu același nume se reutilizează. Un magazin poate avea până la 30 de moduri; produsele peste această limită ajung fără mod. Dezactivează această opțiune ca să imporți fără moduri.",
          ],
          ["Cantitate dezactivată (Tebex)", "Limită pe comandă egală cu 1."],
        ],
      },
      { type: "heading", text: "Ce completezi manual" },
      {
        type: "list",
        items: [
          "Comenzile. Nici Tebex, nici CraftingStore nu dau comenzile pachetelor altor aplicații, așa că fiecare produs vine fără ele. Vezi [Comenzi și variabile](#commands); numele cumpărătorului este {player}.",
          "Abonamentele. quickshop vinde achiziții unice, așa că pachetele Tebex disponibile doar prin abonament nu se importă; pachetele vândute în ambele feluri vin ca achiziții unice.",
          "Pachetele gratuite, pachetele fără preț și prețurile din afara intervalului magazinului tău nu se importă. Dă obiectele gratuite printr-un voucher sau un cod promoțional de 100%.",
          "Opțiunile, variabilele, limitele pe jucător, promoțiile și reducerile nu se copiază.",
          "Imaginile găzduite în altă parte nu se copiază. Încarcă-le în formularul produsului.",
          "Pachetele din categoriile dinamice Tebex, pe care Tebex nu le arată altor aplicații.",
        ],
      },
      {
        type: "note",
        text: `Cheia servește doar acestui import. quickshop nu o salvează și nu o loghează și nu schimbă nimic în magazinul tău vechi. Produsele importate sunt ascunse până activezi „Arată în magazin”, așa că jucătorii nu vor vedea niciodată un produs fără comenzi. Până la ${MAX_IMPORT_PACKAGES} de pachete la un import.`,
      },
    ],
  },
  {
    section: "Vânzări",
    slug: "commands",
    title: "Comenzi și variabile",
    summary: "Ce se execută pe server când o comandă este livrată.",
    blocks: [
      {
        type: "p",
        text: `Un produs are până la ${PRODUCT_LIMITS.commands} de comenzi de consolă. Se execută de sus în jos în consola serverului, o dată pentru fiecare bucată cumpărată: un coș cu 3 chei de ladă execută comanda cheii de 3 ori. Omite slashul de la început - editorul îl semnalează și propune să-l ștergi.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variabile" },
      { type: "p", text: "Scrie { într-o comandă sau deschide „Variabile” ca să inserezi o variabilă. Sub fiecare comandă, editorul arată cum se va executa cu valori de exemplu." },
      {
        type: "table",
        columns: ["Variabilă", "Se înlocuiește cu", "Exemplu"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_RO[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} este completat de pluginul de pe serverul tău; funcționează și {{player}} și %player%. Restul le completează quickshop la plasarea comenzii, deci merg cu orice versiune de plugin. {price} are două zecimale (niciuna pentru JPY). Orice altceva între acolade se trimite exact cum l-ai scris, iar editorul te avertizează în privința asta.",
      },
      { type: "heading", text: "Șabloane" },
      {
        type: "p",
        text: "Șabloanele („Presetări”) inserează o comandă gata făcută, cu selectată partea pe care o schimbi de obicei, așa că e de ajuns să începi să scrii. Necesită pe serverul tău pluginul indicat lângă ele. Numele sunt cele din panou.",
      },
      {
        type: "table",
        columns: ["Șablon", "Plugin", "Comandă"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Scurtături în editor" },
      {
        type: "list",
        items: [
          "Enter adaugă o comandă nouă dedesubt și împarte linia în locul cursorului. Backspace într-o comandă goală o șterge.",
          "Alt+săgeată sus și Alt+săgeată jos mută comanda; butoanele cu săgeți fac același lucru.",
          "Lipirea mai multor linii creează o comandă pe linie.",
          "Ctrl+Enter sau Cmd+Enter salvează produsul.",
          "Tabulatoarele și alte caractere de control sunt respinse.",
        ],
      },
      { type: "note", text: "Comenzile se copiază în fiecare comandă în clipa plasării ei. Editarea ulterioară a produsului nu schimbă comenzile care așteaptă deja livrarea." },
    ],
  },
  {
    section: "Vânzări",
    slug: "promo-codes",
    title: "Coduri promoționale",
    summary: "Oferă reduceri cu ajutorul codurilor.",
    blocks: [
      { type: "p", text: "Deschide „Coduri de reducere” în magazin. Completează „Cod”, „Reducere %” și, dacă vrei, „Utilizări max.”, apoi creează codul. Funcționează imediat în magazin." },
      {
        type: "table",
        columns: ["Câmp", "Reguli"],
        rows: [
          ["„Cod”", `Până la ${MAX_CODE_LENGTH} de caractere, fără spații, unic în magazin. Se salvează cu majuscule; jucătorii îl pot scrie cu orice litere.`],
          ["„Reducere %”", "Un număr întreg de la 1 la 100."],
          ["„Utilizări max.”", `Gol înseamnă fără limită, altfel de la 1 la ${MAX_USES}. O utilizare se numără când pornește o plată cu codul și se întoarce dacă acea plată expiră neplătită.`],
        ],
      },
      {
        type: "p",
        text: "Fiecare cod are starea „Activ” sau „Epuizat” și o bară de utilizare. „Editează” schimbă reducerea și limita de utilizări; ștergerea dezactivează imediat codul. Un cod poate avea o dată de încheiere; dacă nu are, șterge-l când promoția s-a terminat.",
      },
      { type: "heading", text: "La plată" },
      {
        type: "list",
        items: [
          "Jucătorii scriu codul în câmpul „Cod promoțional (opțional)” din coș. Reducerea apare pe pagina de plată Stripe.",
          "Procentul se scade din fiecare produs din coș, rotunjit pe bucată. În Pro și Network, un cod poate scădea și o sumă fixă sau poate fi valabil doar pentru anumite produse sau categorii.",
          "Un cod de 100% face comanda gratuită: ocolește Stripe, nu are minim și ajunge imediat la livrare.",
          "În rest, totalul după reducere trebuie să atingă în continuare cea mai mică comandă plătită pentru moneda ta.",
        ],
      },
      { type: "heading", text: "Coduri cu număr limitat de utilizări" },
      {
        type: "p",
        text: "Când un jucător pornește o plată cu codul, o utilizare îi este rezervată aproximativ 30 de minute, deci codul nu va fi folosit niciodată mai des decât permite limita. O plată abandonată returnează utilizarea când Stripe o face să expire. La un cod cu limită, un cumpărător, recunoscut după adresa de rețea, poate porni o singură plată cu acel cod la fiecare jumătate de oră (două la codurile cu cel puțin 20 de utilizări), plătită sau nu; următoarea încercare va vedea „Ai deja o plată deschisă cu acest cod. Finalizează-o sau încearcă mai târziu.” Plățile cu un cod cu limită oferă doar metodele confirmate pe loc, fără transferuri sau bonuri care se decontează în câteva zile.",
      },
      { type: "note", text: "De aceea un cod cu 1 utilizare poate părea consumat până la o jumătate de oră, când cineva stă pe pagina Stripe și nu plătește." },
    ],
  },
  {
    section: "Vânzări",
    slug: "vouchers",
    title: "Vouchere",
    summary: "Coduri de unică folosință care dau un produs gratuit.",
    blocks: [
      { type: "p", text: "Un voucher este un cod de unică folosință care dă gratuit o bucată dintr-un produs. E util la concursuri, la evenimente și când ajuți jucătorii." },
      {
        type: "steps",
        items: [
          "Deschide „Vouchere” în magazin. Magazinul trebuie să aibă cel puțin un produs.",
          "Alege „Produs” și „Câte”, până la 50 odată, și apasă „Generează”.",
          "Copiază codul sau toate codurile noi odată și împarte-le. Codurile arată așa: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Jucătorii le revendică pe pagina magazinului tău: „Revendică un voucher”, apoi codul și numele din joc. Nu e nevoie de plată. quickshop înregistrează o comandă gratuită, iar pluginul o livrează ca pe oricare alta, executând o dată comenzile produsului.",
      },
      {
        type: "list",
        items: [
          "Fiecare cod funcționează o singură dată. Lista arată „Gata” sau „Revendicat” și de către cine; filtrează după „Toate”, „Nerevendicat” sau „Revendicat”.",
          "Voucherele funcționează și pentru produsele ascunse, deci recompensele pot rămâne în afara magazinului.",
          "Ștergerea unui voucher îl dezactivează imediat. Ștergerea unui produs șterge voucherele lui.",
          "Magazinul trebuie să fie deschis (are nevoie de o temă) ca voucherele să poată fi revendicate.",
        ],
      },
    ],
  },
  {
    section: "Vânzări",
    slug: "storefront",
    title: "Pagina magazinului tău",
    summary: "Ce văd și ce fac jucătorii în magazin.",
    blocks: [
      {
        type: "p",
        text: `Magazinul tău rulează la adresa /shop/<ID-ul magazinului tău>${DOMAINS ? " și poate rula și pe propriul tău domeniu (vezi [Domeniu propriu](#custom-domain))" : ""}. Aspectul depinde de temă. Secțiunile sunt sloganul, adresa serverului cu numărul de jucători, MOTD, produsele (cu navigare pe moduri de server, dacă le folosești) și cei mai buni cumpărători.`,
      },
      { type: "heading", text: "Cumpărarea" },
      {
        type: "steps",
        items: [
          "Jucătorul adaugă produse în coș. Butonul + se oprește la limita pe comandă a produsului respectiv.",
          "În coș scrie numele din joc și, dacă are, un cod promoțional, apoi apasă „Plătește”.",
          "Plătește pe pagina de plată Stripe, în limba și moneda magazinului tău, prin [metodele de plată](#payment-methods) pe care i le propune Stripe.",
          "La întoarcerea în magazin vede „Comanda e finalizată. Produsele vor fi livrate în joc după confirmarea plății.” Comanda se înregistrează când Stripe confirmă plata, chiar dacă jucătorul închide tabul, iar quickshop trimite cumpărătorului un e-mail de confirmare cu un link către chitanța Stripe (și către factură, când „FACTURI PENTRU CUMPĂRĂTORI” este activ).",
          "Pluginul livrează achiziția pe serverul tău, de obicei în câteva secunde. Vezi [Cum funcționează livrarea](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Numele trebuie să aibă 3 până la 16 litere, cifre sau caractere de subliniere - ca numele din Java Edition. Magazinul verifică asta înaintea plății sau a revendicării voucherului, în limba magazinului; numele Bedrock cu spații sau cu punct la început sunt respinse.",
          "Cât timp totalul coșului e mai mic decât cea mai mică comandă plătită pentru moneda ta, fereastra de plată îți spune asta.",
          "O comandă poate conține până la 20 de produse diferite și până la 64 de bucăți din fiecare.",
          "Coșul se salvează în browserul jucătorului, așa că reîncărcarea paginii nu îl golește.",
          "Când folosești moduri de server, un coș poate conține produse din moduri cu adrese de server diferite. Comanda se împarte atunci într-o parte pentru fiecare server, iar pluginul fiecărui server livrează doar partea lui, așa că setează serverInternalIp pe fiecare backend.",
          "Plățile care se confirmă în câteva zile, de exemplu debitările directe, se livrează când Stripe le confirmă.",
        ],
      },
      { type: "heading", text: "Cei mai buni cumpărători" },
      {
        type: "p",
        text: "Secțiunea „Top cumpărători” arată cinci jucători care au cheltuit cel mai mult în magazin, cu skinurile lor și cu sumele în moneda magazinului. Comenzile rambursate și comenzile plătite într-o monedă pe care magazinul nu o mai folosește nu se numără. Dacă secțiunea e vizibilă depinde de temă.",
      },
      { type: "heading", text: "Textul mic" },
      {
        type: "p",
        text: "Subsolul fiecărui magazin conține fraza „quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” (în engleză, în formularea cerută de Mojang) și linkuri către termeni, politica de confidențialitate și politica de cookie-uri. Lângă butonul de plată, jucătorul află că cumpără de la tine, proprietarul magazinului, iar quickshop se ocupă de plată.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Vânzări",
    slug: "themes",
    title: "Teme",
    summary: "Schimbă aspectul magazinului tău.",
    blocks: [
      {
        type: "p",
        text: "Deschide „Teme” din meniul panoului ca să răsfoiești magazinul de teme. Caută după nume, autor, descriere sau etichetă, filtrează după „Toate”, „Gratuite”, „Premium”, „În uz” sau etichetă și sortează după „Recomandate”, „Nume de la A la Z” sau „Cea mai nouă versiune”.",
      },
      {
        type: "p",
        text: "Deschide o temă ca să vezi capturile de ecran, previzualizarea live și comparația alăturată („Compară una lângă alta”). În „INSTALEAZĂ ÎNTR-UN MAGAZIN” alege magazinul și, dacă tema o are, paleta de culori, apoi confirmă. Magazinul se schimbă imediat; produsele, comenzile și setările rămân neschimbate.",
      },
      {
        type: "list",
        items: [
          "Instalarea primei teme deschide magazinul nou pentru jucători.",
          "Doar proprietarul magazinului poate instala o temă sau schimba paleta. Membrii echipei pot vedea previzualizarea, dar nu pot instala.",
          `O paletă este un alt set de culori pentru același aspect. O temă are o paletă implicită și până la ${MAX_PALETTES} suplimentare. Paletele le schimbi oricând în „Setări” al magazinului.`,
          "O temă marcată „Retrasă” continuă să funcționeze unde e instalată, dar după ce treci la alta nu te mai poți întoarce la ea.",
        ],
      },
      { type: "heading", text: "Teme premium" },
      {
        type: "p",
        text: "Temele marcate „Premium” în magazinul de teme, astăzi Forge, Nebula, Obsidian, Prism și Realm, sunt în planurile Pro și Network din contul proprietarului magazinului, plătite sau acordate.",
      },
      {
        type: "list",
        items: [
          "Conturile Free le pot deschide, pot vedea previzualizarea live și le pot compara, dar nu le pot instala.",
          "Niciun plan nu permite folosirea unei teme premium ca punct de plecare în „Proiectează-ți propria temă”, iar o schiță începută de la o astfel de temă nu poate fi trimisă.",
          "Look funcționează pe temele premium la fel ca pe oricare alta.",
          "Când planul plătit al proprietarului se încheie, magazinele lui păstrează tema premium, dar arată aspectul implicit până când proprietarul are din nou Pro sau Network.",
          "Același lucru se întâmplă când se încheie un Pro sau Network acordat.",
        ],
      },
      { type: "note", text: "Un magazin a cărui temă a fost retrasă de autor continuă și el cu aspectul implicit. Poți instala altă temă oricând." },
    ],
  },
  {
    section: "Vânzări",
    slug: "look",
    title: "Aspect (Look)",
    summary: "Adaptează magazinul la gustul tău pe orice temă.",
    blocks: [
      {
        type: "p",
        text: "Deschide „Aspect” din meniul magazinului sau „Personalizează aspectul” în „Setări” al magazinului. Look schimbă acel unic magazin peste temă, fără să construiești o temă proprie, și funcționează cu orice temă, inclusiv premium, în orice plan. Îl poate modifica doar proprietarul magazinului; membrii echipei îl văd doar în citire.",
      },
      {
        type: "list",
        items: [
          "„Culori”: paletele temei și propriile tale culori de accent și de evidențiere. Lângă accent se vede cât de lizibil este pe fundalul paginii.",
          "„Tipografie”: fonturile textului și ale titlurilor.",
          "„Antet”: stilul antetului, antetul fixat și stilul secțiunii de întâmpinare.",
          "„Produse”: aranjarea, numărul de coloane, stilul cardurilor, cardul produsului și insigna cu prețul.",
          "„Navigare și butoane”: navigarea pe categorii, stilul și forma butoanelor.",
          "„Secțiuni”: ordinea secțiunilor magazinului.",
          "„Subsol și mișcare”: stilul subsolului și animațiile de intrare.",
        ],
      },
      {
        type: "p",
        text: "Previzualizarea de lângă setări este magazinul tău real, cu produsele tale, pe calculator sau pe telefon. Modificările se văd acolo imediat, iar jucătorii le vor vedea abia după ce apeși „Salvează” (Ctrl+S). „Implicit al temei” de lângă o setare readuce valoarea din temă; „Resetează tot” șterge toate modificările. Dacă ieși cu modificări nesalvate, apare o întrebare.",
      },
      { type: "note", text: "Look-ul tău rămâne după schimbarea paletei și după actualizarea temei. Se aplică temei pe care o folosește acum magazinul, așa că după schimbarea temei verifică Look din nou." },
    ],
  },
  {
    section: "Vânzări",
    slug: "theme-editor",
    title: "Proiectează-ți propria temă",
    summary: "Construiește o temă și trimite-o în magazinul de teme.",
    blocks: [
      {
        type: "p",
        text: "Apasă „Proiectează-ți propria temă” în magazinul de teme. Schițele le vezi doar tu și nu schimbă niciodată un magazin activ; poți avea până la 20. Începe de la „Goală” sau de la o temă gratuită. Temele premium nu pot fi punct de plecare în niciun plan, iar o schiță începută de la o astfel de temă nu poate fi trimisă.",
      },
      {
        type: "p",
        text: "Editorul grupează toate opțiunile: „Detalii” (nume, slug, descriere, versiune, etichete), „Culori”, „Palete”, „Tipografie”, „Aspect” (antet, secțiunea de întâmpinare, aranjarea și coloanele produselor, ordinea secțiunilor), „Componente” (butoane, câmpuri, carduri, rotunjiri, mișcare), „Adaptiv” și „CSS propriu”. Previzualizarea de alături folosește produse de exemplu în lățimi de calculator, tabletă și telefon. Modificările se salvează singure, Ctrl+S / Cmd+S salvează imediat, iar „Resetează la baza” revine la tema de la care a pornit schița.",
      },
      { type: "heading", text: "Regulile pentru CSS propriu" },
      {
        type: "list",
        items: [
          "Fiecare selector începe cu .qs-store și folosește clasele magazinului însuși. Fără id, fără * și fără !important.",
          "Nepermise: url(), @import, @font-face, position fixed sau sticky, content între ghilimele și orice altceva care încarcă fișiere.",
          "@media este singura regulă @, cu cel mult 4 interogări într-o singură regulă. Regulile @ nu pot fi imbricate.",
          "Până la 64 KB de CSS. Erorile sunt listate sub editor, împreună cu ce trebuie corectat.",
        ],
      },
      { type: "heading", text: "Cum ajungi în magazinul de teme" },
      {
        type: "p",
        text: "O schiță nu poate fi instalată direct pe un magazin. Conectează GitHub („Conectează GitHub”), apoi „Trimite spre revizuire”: quickshop deschide un pull request în depozitul public quickshop-themes, sub numele tău de pe GitHub. Tema trece prin „Trimisă”, „În verificare”, „Aprobată” și „Publicată”; o respingere vine cu o notă și deblochează schița pentru modificări. După publicare este o temă gratuită din magazin, pe care o poate instala oricine, inclusiv tu. „Reîmprospătează starea” din „Trimiterile mele” verifică pull requestul; închiderea lui pe GitHub retrage trimiterea.",
      },
      {
        type: "p",
        text: "Ca să retragi o temă, șterge-o din schițe sau folosește „Solicită ștergerea” în „Trimiterile mele”. O temă publicată dispare imediat din magazinul de teme și este ștearsă după confirmarea unui administrator; magazinele care o folosesc trec la aspectul implicit.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Platforme acceptate",
    summary: "Pe ce servere, proxy-uri și versiuni rulează pluginul.",
    blocks: [
      {
        type: "p",
        text: "Un singur fișier JAR al pluginului acceptă toate platformele susținute. E construit pentru Java 8, deci se încarcă atât pe servere vechi, cât și pe cele noi; doar partea pentru Velocity cere Java 17. Se acceptă exclusiv Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Platformă", "Versiuni", "Unde îl instalezi"],
        rows: [
          ["Spigot și Paper și forkurile lor", "Minecraft 1.8.8 și mai noi", "Pe fiecare server care livrează comenzi."],
          ["Folia", "1.20.1 și mai noi", "Pe fiecare server care livrează comenzi. Pluginul detectează singur Folia și folosește schedulerele ei."],
          ["Velocity", "Construit pentru API-ul Velocity 3.4, Java 17", "Opțional, pe proxy, pentru produse ale căror comenzi sunt comenzi de proxy. Serverele backend au în continuare nevoie de plugin."],
          ["BungeeCord și Waterfall", "Fără plugin pe proxy", "Nu pe proxy. Instalează-l pe fiecare server backend."],
        ],
      },
      {
        type: "p",
        text: "Magazinul acceptă doar nume din Java Edition: de la 3 la 16 litere, cifre sau caractere de subliniere. Numele cu spații sau cu punct la început, cum au adesea jucătorii Bedrock, sunt respinse.",
      },
      { type: "heading", text: "Rețele BungeeCord și Waterfall" },
      {
        type: "steps",
        items: [
          "Lasă proxy-ul neschimbat. Nu există o versiune a pluginului pentru BungeeCord sau Waterfall.",
          "Pune același fișier JAR în folderul plugins al fiecărui server backend care trebuie să livreze comenzi, cu același shopId și aceeași cheie API pe fiecare.",
          "În magazin adaugă un mod de server pentru fiecare backend, cu adresa lui internă, și setează pe fiecare backend serverInternalIp la acea adresă.",
          "Atribuie fiecărui produs un mod, ca fiecare comandă să se execute pe backendul ei. Vezi [Moduri de server și rețele](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Comenzile se execută întotdeauna în consola serverului backend. O recompensă pentru toate serverele rețelei cere o comandă care funcționează de pe backend, de exemplu o comandă LuckPerms, când LuckPerms împarte datele între backendurile tale.",
      },
      { type: "heading", text: "Rețele Velocity" },
      {
        type: "p",
        text: "Instalează pluginul pe fiecare backend, ca mai sus. Același fișier JAR îl poți pune și pe proxy-ul Velocity, pentru produse ale căror comenzi sunt comenzi de proxy, și poți da proxy-ului un mod propriu. Vezi [Instalarea pluginului](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Instalarea pluginului",
    summary: "Conectează serverul la quickshop.",
    blocks: [
      {
        type: "p",
        text: "Pluginul rulează pe serverul tău, întreabă regulat quickshop de comenzile plătite și execută comenzile lor. Un singur fișier JAR funcționează pe Spigot, Paper și forkurile lor de la Minecraft 1.8.8, pe Folia de la 1.20.1 și pe proxy-ul Velocity (construit pentru API-ul Velocity 3.4, Java 17). La BungeeCord și Waterfall îl instalezi pe serverele backend, nu pe proxy (vezi [Platforme acceptate](#platforms)). Îl descarci cu butonul „Descarcă” de pe pagina magazinului sau din versiunile pluginului de pe GitHub.",
      },
      {
        type: "steps",
        items: [
          "Pune fișierul JAR în folderul plugins al serverului și pornește serverul o dată, ca să creeze plugins/quickshop/config.yml.",
          "Creează o cheie API: „Creează o cheie pentru acest magazin” pe pagina „Setări” a magazinului (funcționează doar pentru acel magazin) sau „Cheie nouă” pe pagina „Cont” (funcționează pentru fiecare magazin pe care îl ai sau pe care îl ajuți să-l conduci). Copiază-o imediat - se arată o singură dată.",
          "Copiază ID-ul magazinului cu butonul „Copiază ID-ul” de pe aceeași pagină „Setări”.",
          "Lipește-le pe amândouă în config.yml, ca shopId și apiKey.",
          "Scrie /quickshop reload sau repornește serverul.",
          "Scrie /quickshop test. Răspunsul „Connected to the API successfully.” înseamnă că e gata.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<cheia copiată>'" },
      {
        type: "p",
        text: "/quickshop test cere permisiunea quickshop.test, pe care operatorii o au implicit, și funcționează și din consolă. „Couldn't connect. Check your shopId and apiKey.” înseamnă că quickshop a respins perechea: cheia e greșită sau ștearsă, ID-ul magazinului are o greșeală de scriere sau cheia aparține altui magazin. Același mesaj apare când quickshop răspunde cu o eroare, deci dacă ambele sunt corecte, încearcă din nou puțin mai târziu. Peste 20 de teste pe minut pentru un magazin dau „quickshop is rate limiting this shop right now.” cu informația cât să aștepți.",
      },
      {
        type: "p",
        text: "„Setări” și pagina „Cont” arată când s-a conectat ultima dată pluginul la quickshop: „Plugin connected, last seen ...”, „Last contact ...” (acum mai bine de o zi, deci serverul e probabil oprit) sau „Niciun plugin nu s-a conectat încă”. O cheie cu eticheta „Nefolosită niciodată” nu a ajuns niciodată la quickshop.",
      },
      {
        type: "note",
        text: "Ține cheia API secretă. quickshop păstrează doar amprenta ei, de aceea cheia completă se vede o singură dată. Dacă o pierzi, șterge-o pe pagina „Cont” și creează una nouă.",
      },
      { type: "heading", text: "Pe proxy-ul Velocity" },
      {
        type: "p",
        text: "Același fișier JAR funcționează și pe proxy, pentru produse ale căror comenzi sunt comenzi de proxy, de exemplu lpv user {player} parent add vip pentru LuckPerms pe Velocity. Serverele backend își livrează în continuare comenzile, cu fișierul JAR în propriul folder plugins.",
      },
      {
        type: "steps",
        items: [
          "Pune fișierul JAR în folderul plugins al proxy-ului și pornește proxy-ul o dată, ca să creeze plugins/quickshop/config.yml.",
          "Completează shopId și apiKey la fel. Proxy-ul poate folosi aceeași cheie ca backendurile.",
          "Scrie /quickshopv reload, apoi /quickshopv test.",
        ],
      },
      { type: "p", text: "Proxy-ul execută fiecare comandă în propria consolă. Când comenzile sunt livrate și de backenduri, dă proxy-ului propriul mod de server, vezi [Moduri de server și rețele](#server-modes)." },
      {
        type: "note",
        text: "Pe Folia nu trebuie setat nimic în plus: pluginul detectează singur Folia și folosește schedulerele ei de regiuni. Folia execută fiecare comandă de consolă în regiunea globală, deci o comandă de produs care schimbă ceva la jucător trebuie să gestioneze ea însăși Folia.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Configurarea pluginului",
    summary: "Fiecare opțiune din config.yml și fiecare comandă.",
    blocks: [
      {
        type: "p",
        text: "Configurarea e în plugins/quickshop/config.yml. Cheile lipsă sau scrise greșit revin la valorile implicite la pornire și după /quickshop reload, care aplică imediat și noul interval de verificare. Pe Velocity, pluginul nu suprascrie niciodată config.yml, deci comentariile tale rămân: o cheie lipsă sau greșită este scrisă în log la pornire și după /quickshopv reload, iar pluginul folosește valoarea implicită.",
      },
      {
        type: "table",
        columns: ["Cheie", "Ce face", "Implicit"],
        rows: [
          ["shopId", "Magazinul pentru care acest server livrează comenzi. Copiază-l din „Setări” al magazinului.", "gol"],
          ["apiKey", "Cheia API a acelui magazin. Cât timp una dintre ele e goală, pluginul nu întreabă nimic.", "gol"],
          [
            "serverInternalIp",
            "Doar în rețele: adresa internă a modului acestui server, exact ca în mod, de ex. 10.0.0.5:25565, sau proxy pe proxy-ul Velocity care livrează comenzi. Pe un singur server lasă gol.",
            "gol",
          ],
          ["checkIntervalSeconds", "Cât de des se întreabă de comenzi noi, în secunde.", "5, minimum 3"],
          [
            "deliverToOfflinePlayers",
            "true livrează și când cumpărătorul e offline; false ține comanda până când cumpărătorul e online: pe Spigot, Paper și Folia pe acest server, pe Velocity pe orice server al rețelei. Vezi [Cum funcționează livrarea](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true anunță achiziția tuturor, pe Velocity fiecărui jucător din rețea; false informează doar cumpărătorul, iar dacă e offline, pe nimeni.", "true"],
          ["boughtMessage", "Liniile trimise la o achiziție. %player% este cumpărătorul, iar %item% este produsul. O listă goală nu trimite nimic.", "mesaj pe 4 linii"],
          ["debug", "Mai multe detalii în logul serverului.", "false"],
          ["update-check.enabled", "Caută o versiune mai nouă a pluginului pe GitHub. Rezultatele ajung doar în consolă.", "true"],
          ["update-check.interval-hours", "Orele dintre verificări; 0 verifică doar la pornire.", "24, în intervalul de la 1 la 720"],
          ["update-check.download", "Descarcă în plus și verifică un fișier JAR mai nou în plugins/quickshop/updates/. Îl înlocuiești manual.", "false"],
        ],
      },
      { type: "heading", text: "Comenzi" },
      {
        type: "table",
        columns: ["Comandă", "Ce face", "Permisiune"],
        rows: [
          ["/quickshop help", "Listează comenzile. /qs este un alias mai scurt pentru /quickshop.", "niciuna"],
          ["/quickshop test", "Verifică dacă shopId și apiKey formează o pereche validă.", "quickshop.test (operatori)"],
          ["/quickshop reload", "Încarcă din nou config.yml.", "quickshop.reload (operatori)"],
          ["/quickshopv help, test, reload", "Aceleași comenzi pe proxy-ul Velocity, ca să nu acopere niciodată /quickshop de pe backenduri. /qsv este un alias mai scurt.", "aceleași permisiuni"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin le dă pe amândouă. Velocity nu are operatori, așa că acordă-le acolo printr-un plugin de permisiuni, de exemplu LuckPerms; consola proxy-ului poate rula oricând aceste comenzi. Pluginul se conectează întotdeauna la https://quickshop.kotelek.dev; nu există o adresă de setat. Vechea cheie apiBaseUrl este ignorată, iar Spigot, Paper și Folia o elimină în plus din configurare.",
      },
      { type: "heading", text: "Actualizări" },
      {
        type: "p",
        text: "Când update-check.enabled este activ, pluginul întreabă GitHub de cea mai nouă versiune a pluginului quickshop, ignorând versiunile de test, și doar scrie în consolă când există una mai nouă. Nimic nu se schimbă de la sine.",
      },
      {
        type: "p",
        text: "Cu update-check.download: true, pluginul descarcă în plus noul fișier JAR în plugins/quickshop/updates/ și îl verifică: SHA-256 cu suma de control pe care GitHub o publică pentru versiune (omis când versiunea nu o are), dimensiunea și dacă este un adevărat fișier de plugin. Nu înlocuiește niciodată fișierul JAR care rulează. Ca să actualizezi, oprește serverul, înlocuiește fișierul JAR din folderul plugins și pornește serverul din nou.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Cum funcționează livrarea",
    summary: "Ce se întâmplă după o achiziție.",
    blocks: [
      {
        type: "p",
        text: "Când Stripe confirmă plata, quickshop înregistrează comanda împreună cu comenzile ei. La câteva secunde (checkIntervalSeconds), pluginul întreabă de comenzile nelivrate, preia fiecare comandă (quickshop o marchează imediat ca livrată, deci niciun alt server n-o va lua), apoi îi execută comenzile în consolă. O comandă plătită ajunge de obicei în joc în câteva secunde.",
      },
      {
        type: "list",
        items: [
          "Server oprit în clipa achiziției: comanda așteaptă în quickshop și va fi livrată când pluginul întreabă data viitoare.",
          "Cumpărător offline: implicit comanda se livrează oricum. Vezi mai jos „Când cumpărătorul e offline”.",
          "Fiecare comandă a fiecărui produs se execută o dată pentru fiecare bucată cumpărată, pe rând, cel mult 50 de comenzi pe tick al serverului. O comandă care eșuează ajunge în log, iar restul se execută oricum.",
          "După achiziție, pluginul trimite boughtMessage tuturor sau doar cumpărătorului.",
          "Pe proxy-ul Velocity, comenzile se execută una după alta în consola proxy-ului, iar o comandă care durează mai mult de 30 de secunde este scrisă în log înainte să pornească următoarea.",
          "O comandă al cărei nume nu este un nume valid de Minecraft nu se execută niciodată și rămâne nelivrată; ajunge în log o singură dată.",
          "Comenzile rambursate nu se livrează niciodată. O comandă cu dispută deschisă este oprită până când Stripe închide disputa.",
        ],
      },
      { type: "heading", text: "Când cumpărătorul e offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, setarea implicită, execută comenzile chiar și când cumpărătorul nu e online. O comandă care cere un jucător în joc, de exemplu give, nu va merge când e offline, deci folosește comenzi care merg pentru jucători offline, de exemplu comenzile LuckPerms.",
          "Cu false, pluginul verifică asta înainte de preluare: comanda unui cumpărător offline rămâne în quickshop ca „În așteptare” și este verificată la următoarele interogări, iar livrată când pluginul dă de ea cât cumpărătorul e online.",
          "Pe Spigot, Paper și Folia, online înseamnă pe acest server, deci într-o rețea cumpărătorul trebuie să fie pe backendul care livrează comanda. Pe proxy-ul Velocity înseamnă pe orice server al rețelei.",
          "Această setare e separată pentru fiecare server, în config.yml-ul lui, și cuprinde fiecare comandă pe care o livrează acel server. Nu se poate seta pentru un singur produs.",
          "Dacă cumpărătorul iese între preluare și executarea comenzilor, comanda așteaptă în jurnalul de livrări al pluginului, deși panoul arată deja „Livrată”, și se execută când se întoarce. Când 256 de astfel de comenzi umplu jurnalul, cele mai vechi sunt livrate oricum, cu un avertisment în consolă.",
        ],
      },
      { type: "heading", text: "Preluate o singură dată" },
      {
        type: "p",
        text: "Fiecare preluare are un token pe care pluginul îl scrie în plugins/quickshop/delivery-journal.json înainte să întrebe. Dacă răspunsul la preluare se pierde pe drum, pluginul preia comanda din nou cu același token. Dacă serverul cade în mijlocul unei comenzi, pluginul continuă de la ultima comandă scrisă, iar comanda în curs de execuție la momentul căderii nu se mai execută: apare în logul serverului, ca să o poți verifica și rula manual. O comandă al cărei jurnal se pierde după preluare este marcată ca livrată, dar nu se execută, de aceea ține plugins/quickshop pe un disc care supraviețuiește unei reporniri. Un alt server sau o preluare fără token primește răspunsul că comanda a fost deja livrată. Nu edita jurnalul cât timp serverul rulează.",
      },
      {
        type: "note",
        text: "Pluginul citește comenzile pe pagini de cel mult 50 de bucăți și cel mult 512 KiB. O comandă prea mare pentru o pagină este listată fără comenzi și nu este preluată niciodată: execută-i singur comenzile, apoi folosește „Marchează ca livrată” în comandă. Comenzile de după ea se livrează normal.",
      },
      { type: "p", text: "Pagina comenzii din panou arată „Livrată” cu ora sau „Nelivrată”, serverul spre care e îndreptată comanda și exact comenzile pe care le conține." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Moduri de server și rețele",
    summary: "Îndreptarea comenzilor într-o rețea BungeeCord, Waterfall sau Velocity.",
    blocks: [
      {
        type: "p",
        text: "Ai o rețea cu mai multe servere backend - SkyBlock, BedWars și așa mai departe - în spatele BungeeCord, Waterfall sau Velocity? Deschide „Moduri de server” în magazin și adaugă un mod pentru fiecare: logo, „Numele modului” și „Adresă internă” al acelui server backend.",
      },
      {
        type: "steps",
        items: [
          "Adaugă un mod pentru fiecare server backend, fiecare cu adresa lui internă, de exemplu 10.0.0.5:25565.",
          "Instalează pluginul pe fiecare server backend, cu același shopId.",
          "În configurarea fiecărui server setează serverInternalIp la adresa acelui server. Trebuie să se potrivească exact cu modul - același text, aceleași majuscule, același port.",
          "Atribuie fiecărui produs un „Mod de server”.",
        ],
      },
      {
        type: "p",
        text: "Fiecare comandă este îndreptată spre adresa modului produselor ei, iar backendul execută doar comenzile îndreptate spre el. În magazin, jucătorii aleg un mod și văd produsele lui; modurile fără produse nu se arată. Un coș poate conține produse din mai multe moduri; comanda se împarte atunci într-o parte pentru fiecare server.",
      },
      {
        type: "p",
        text: "Dacă un mod se schimbă în mijlocul plății, o comandă plătită poate conține produse pentru mai multe servere. quickshop o împarte atunci: fiecare server primește doar comenzile produselor lui, ca livrare separată, iar comanda are starea „Livrată” când fiecare parte a fost livrată. Pagina comenzii listează părțile la „LIVRĂRI”. Funcționează cu orice versiune de plugin.",
      },
      { type: "heading", text: "Livrarea pe proxy-ul Velocity" },
      {
        type: "p",
        text: "Pe Velocity, pluginul poate rula și pe proxy-ul însuși, pentru produse ale căror comenzi sunt comenzi de proxy, de exemplu lpv user {player} parent add vip. Adaugă un mod pentru proxy cu o adresă internă, de exemplu proxy, setează serverInternalIp: 'proxy' în config.yml al proxy-ului și atribuie modul fiecărui produs. Fără asta, proxy-ul poate prelua o comandă destinată unui backend, iar o comandă precum give nu există în consola proxy-ului.",
      },
      {
        type: "p",
        text: "Proxy-ul execută doar comenzile modului său și comenzile fără mod, iar cumpărătorul îl consideră online când e pe orice server al rețelei. Backendurile își păstrează modurile ca mai sus.",
      },
      { type: "heading", text: "Reguli bune de știut" },
      {
        type: "list",
        items: [
          "Un produs fără mod („Fără un mod anume, apare în Toate”) nu are adresă. Comenzile lui ajung la backendul care le preia primul. Într-o rețea, atribuie fiecărui produs un mod, afară de cazul în care îl poate livra orice server.",
          "Un backend cu serverInternalIp gol execută fiecare comandă, inclusiv pe cele îndreptate spre alte servere. Într-o rețea, setează-l pe fiecare backend.",
          "Un mod fără adresă internă se comportă ca lipsa unui mod: comenzile lui le livrează orice server. Folosește asta ca să grupezi produsele în magazin fără să îndrepți comenzile.",
          "Schimbarea adresei unui mod mută comenzile lui în așteptare la noua adresă, iar panoul spune câte au fost. Comenzile pe care pluginul le-a preluat deja rămân unde s-au executat. Setează și serverInternalIp pe server la noua adresă. Dacă un alt mod folosește încă vechea adresă, se mută doar comenzile formate exclusiv din produsele acelui mod.",
          "Ștergerea unui mod îi mută produsele la „Toate”, fără mod.",
          "Până la 30 de moduri pe magazin, nume până la 40 de caractere, adrese până la 100.",
        ],
      },
      { type: "note", text: "Un singur server nu are nevoie de nimic din asta - lasă „Moduri de server” gol și serverInternalIp gol, iar fiecare comandă va fi livrată pe acel unic server." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Contor de jucători în timp real",
    summary: "Arată câți jucători sunt online.",
    blocks: [
      {
        type: "p",
        text: "În „Setări” al magazinului setează „Adresa rețelei” - adresa publică la care intră jucătorii (într-o rețea, proxy-ul tău, de exemplu play.serverultau.ro). Pagina magazinului va arăta atunci câți jucători sunt online și butonul „Copiază IP-ul”. Lasă gol ca să le ascunzi pe amândouă.",
      },
      {
        type: "p",
        text: "Numărul vine de la un serviciu public de stare a serverelor Minecraft, este ținut minte aproximativ un minut și se reîmprospătează singur cât pagina e deschisă. Când serverul nu poate fi atins, numărul se ascunde și se vede doar adresa.",
      },
      { type: "note", text: "Aceasta e adresa publică, nu adresa internă a unui mod de server." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Chei API",
    summary: "Ce poate o cheie și ce API stă în spatele pluginului.",
    blocks: [
      {
        type: "table",
        columns: ["Cheie", "Unde", "Funcționează pentru"],
        rows: [
          ["Cheia magazinului", "„Setări” al magazinului, „Creează o cheie pentru acest magazin”", "Doar acel magazin."],
          ["Cheia contului", "„Cont”, „Chei API”, „Cheie nouă”", "Fiecare magazin pe care îl ai sau pe care îl ajuți să-l conduci, acum și în viitor."],
        ],
      },
      {
        type: "list",
        items: [
          "Poți avea până la 10 chei și poți crea până la 10 pe oră. O cheie are 64 de caractere; quickshop păstrează doar amprenta ei și primele 8 caractere, de aceea o vezi în întregime o singură dată.",
          "Pagina „Cont” listează fiecare cheie cu domeniul ei („Toate magazinele tale” sau „Doar” și numele magazinului) și data ultimei folosiri. O cheie ștearsă acolo nu mai funcționează imediat.",
          "O cheie poate doar să listeze comenzile nelivrate, să le preia, să raporteze o comandă de consolă eșuată și să testeze conexiunea. Nu schimbă produse, nu face rambursări și nu vede viramentele.",
          "Accesul se verifică la fiecare cerere: o cheie nu mai funcționează pentru un magazin pe care îl părăsești. Cheile se șterg odată cu contul, iar cheile magazinului odată cu magazinul.",
        ],
      },
      { type: "heading", text: "Pentru propriile unelte" },
      { type: "p", text: "Pluginul folosește patru endpointuri și le poți apela și tu. Trimite cheia în antetul x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Ce face"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Verifică cheia și ID-ul magazinului. Răspunde cu numele magazinului."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Comenzile nelivrate, nerambursate și fără dispută, de la cele mai vechi: id, product, nickname, server și actions (comenzile). Opțional limit (de la 1 la 50), ip (doar comenzile pentru acea adresă sau fără adresă și partea acelui server din comenzile pe mai multe servere) și cursor (next_cursor din pagina anterioară).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Preia o comandă: JSON { shop_id, order_id, claim_token }. Răspunde claimed: true, 409 already_delivered, refunded, disputed sau oversized, 404 Order not found ori 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "O comandă ale cărei produse ajung pe mai multe servere este listată ca o intrare pe server, cu ID-ul <order id>~<part>; le preiei pe fiecare ca pe o comandă obișnuită. Preluarea ID-ului simplu al comenzii este respinsă cu codul 409.",
      },
      {
        type: "p",
        text: "Erori: 400 pentru shop_id, order_id sau claim_token lipsă sau greșit, 401 Missing API key sau Invalid API key, 404 No shop with that id for this key și 429 cu antetul Retry-After (în secunde), când magazinul întreabă prea des: 20 de teste, 180 de liste de comenzi și 300 de preluări pe minut, în comun pentru toate serverele magazinului. Ultima folosire și ultimul contact se schimbă doar pentru cererile care trec de verificarea cheii și a limitei.",
      },
      { type: "heading", text: "Rapoarte de la pluginurile mai noi" },
      { type: "p", text: "Versiunile mai noi ale pluginului pot transmite quickshop ceva mai multe informații. Totul este opțional: versiunile pluginului mai vechi de 1.10.0 nu trimit nimic din acestea și funcționează neschimbat. Interogarea comenzilor poate adăuga acești parametri, pe care quickshop îi salvează cel mult o dată pe minut pentru fiecare server și îi afișează pe pagina „Servere” a magazinului. O valoare pe care nu o poate citi este ignorată, iar interogarea răspunde ca de obicei." },
      {
        type: "table",
        columns: ["Parametru", "Valoare"],
        rows: [
          ["players", "Jucătorii online, un număr întreg de până la 100.000."],
          ["max_players", "Locurile pentru jucători, un număr întreg de până la 100.000. Când players este mai mare, players este ignorat."],
          ["platform", "Software-ul serverului, de exemplu Paper 1.21.4: până la 40 de litere, cifre, spații și . _ ( ) + / -"],
          ["version", "Versiunea pluginului: până la 32 de litere, cifre și . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail raportează că rularea unei comenzi a eșuat: JSON { shop_id, order_id, claim_token, error }, unde order_id poate fi o intrare <order id>~<part>. Cu tokenul preluării unei comenzi sau a unei părți, comanda revine la nelivrată, cu eroarea, și nu mai este rulată până când vânzătorul reîncearcă livrarea sau o marchează ca livrată. Fără token, o comandă care nu a fost încă preluată rămâne în așteptare, așa că pluginul o încearcă din nou la o interogare ulterioară. Vânzătorul vede eroarea pe pagina comenzii ca „ULTIMA EROARE” și în istoricul ei. Aceeași eroare raportată din nou este înregistrată o singură dată. Răspunde recorded: true sau false, 409 already_delivered, refunded sau disputed ori 404 Order not found și permite 120 de rapoarte pe minut pentru fiecare magazin." },
    ],
  },

  {
    section: "Comenzi și bani",
    slug: "orders",
    title: "Comenzi",
    summary: "Urmărește fiecare vânzare de la plată până la livrare.",
    blocks: [
      {
        type: "p",
        text: "Deschide „Comenzi” în magazin ca să vezi comenzile lui, începând cu cele mai noi, sau „Ultimele comenzi” pe pagina principală a panoului pentru toate magazinele tale. Se încarcă 100 odată; „Încarcă comenzi mai vechi” de la sfârșitul listei aduce încă 100. Caută după produs, jucător sau ID-ul comenzii și filtrează după stare, în cadrul comenzilor încărcate. Casetele numără comenzile din listă, iar „Venit păstrat în această listă” le însumează pe cele nerambursate, separat pentru fiecare monedă.",
      },
      {
        type: "table",
        columns: ["Stare", "Semnificație"],
        rows: [
          ["„În așteptare”", "Plătită, așteaptă să fie livrată de plugin."],
          ["„Livrată”", "Pluginul a preluat comanda și îi execută comenzile în joc."],
          ["„Eșuată”", "O comandă de consolă a eșuat pe server. Remediază cauza, apoi folosește „Reia livrarea” sau marchează comanda ca livrată."],
          ["„Blocată”", "Oprită, pentru că plata este în dispută. Pluginul n-o va livra până când Stripe închide disputa."],
          ["„Rambursată”", "Banii s-au întors la cumpărător. Nu intră în totaluri și nu va fi livrată niciodată."],
        ],
      },
      {
        type: "p",
        text: "Pagina comenzii arată numele din joc, e-mailul cumpărătorului de la Stripe, totalul, ora comenzii și a livrării, serverul spre care e îndreptată comanda, ID-ul comenzii și comenzile de livrare. Comenzile gratuite dintr-un cod de 100% sau dintr-un voucher au totalul 0 și nu au e-mail.",
      },
      { type: "heading", text: "Marchează ca livrată" },
      {
        type: "p",
        text: "Proprietarul magazinului poate închide manual o comandă în așteptare: când a dat el însuși obiectele sau când pluginul nu o poate livra (prea mare pentru plugin sau o comandă pe mai multe servere de dinainte ca împărțirea comenzilor să existe). „Marchează ca livrată” cere confirmare, apoi salvează comanda ca „Livrată manual”, cu data și persoana. Pluginul nu o va executa niciodată după aceea, chiar dacă o avea deja în coadă, iar comanda nu mai blochează ștergerea magazinului. Nu se poate anula, iar comenzile rambursate și cele cu dispută deschisă nu pot fi marcate așa.",
      },
      { type: "note", text: "O comandă blocată ca „În așteptare” are o secțiune dedicată în [Depanare](#troubleshooting)." },
    ],
  },
  {
    section: "Comenzi și bani",
    slug: "refunds-disputes",
    title: "Rambursări și dispute",
    summary: "Returnează banii și gestionează retragerile de fonduri.",
    blocks: [
      {
        type: "p",
        text: "Pe pagina comenzii, „Rambursează comanda” returnează cumpărătorului întreaga sumă din contul tău Stripe, iar quickshop îți restituie comisionul lui din acea sumă. Nu se poate anula. O comandă nelivrată nu va mai fi livrată niciodată; obiectele deja date în joc nu se retrag automat, așa că, dacă e nevoie, scoate-le singur.",
      },
      {
        type: "list",
        items: [
          "O rambursare integrală făcută în panoul Stripe marchează și aici comanda ca rambursată, dar nu restituie comisionul platformei; rambursează din quickshop ca să-ți recuperezi comisionul. O rambursare parțială făcută în Stripe lasă comanda neschimbată.",
          "După o rambursare integrală, cumpărătorul primește un e-mail că banii i se întorc. Când plata are o factură, fiecare rambursare primește o factură corectivă, inclusiv cea parțială și cea făcută în panoul Stripe, iar e-mailul trimite la ea.",
          "Comenzile gratuite nu au plată, deci nu e nimic de rambursat.",
          "Dacă Stripe refuză, nu se returnează nimic, iar mesajul dă motivul, de exemplu o dispută la plată sau un sold Stripe prea mic.",
          "Membrii echipei pot rambursa comenzile magazinelor pe care le ajută să le conducă.",
        ],
      },
      { type: "heading", text: "Dispute" },
      {
        type: "p",
        text: "Când un cumpărător contestă plata la banca lui, comanda are starea „Disputată” și, dacă nu a fost încă livrată, este oprită ca nimic să nu fie dat cât timp banii sunt în dispută. Răspunde în panoul Stripe înainte de termenul Stripe. Câștigarea sau închiderea ca simplă întrebare deblochează comanda oprită și o livrează; pierderea face ca ea să conteze ca rambursată. O comandă livrată rămâne livrată în ambele cazuri.",
      },
      { type: "note", text: "Tu ești vânzătorul a tot ce vinde magazinul tău, deci rambursările și retragerile de fonduri le gestionezi singur, în propriul tău cont Stripe." },
    ],
  },
  {
    section: "Comenzi și bani",
    slug: "fees-and-payouts",
    title: "Comisioane și viramente",
    summary: "Cât plătești și cum îți primești banii.",
    blocks: [
      {
        type: "p",
        text: `Deschiderea unui magazin e gratuită. quickshop ia din fiecare vânzare un comision al platformei, în funcție de planul proprietarului magazinului: ${FEE} în Free, ${PRO_FEE} în Pro și ${PLANS.NETWORK.feePercent === 0 ? "niciunul" : NETWORK_FEE} în Network. Stripe adaugă propriul comision de procesare, luat din soldul tău Stripe. Pagina „Portofel” arată comisionul care ți se aplică, inclusiv o rată individuală, dacă s-a convenit una cu tine.`,
      },
      {
        type: "p",
        text: "Stripe reține comisionul platformei în clipa vânzării, deci nu rămâne nimic de plătit după aceea. Rambursarea unei comenzi din quickshop ți-l restituie. Comenzile gratuite nu au comisioane. În fiecare lună primești un document cu comisioanele plătite în luna precedentă; vezi [Facturi și chitanțe](#invoices).",
      },
      {
        type: "p",
        text: "Stripe virează automat soldul în contul tău bancar, după programul lui obișnuit. Nu există cereri de viramente și nu aștepți după quickshop. „Portofel” arată câștigul tău în fiecare monedă după rambursări și ultimele tale 30 de zile.",
      },
      { type: "note", text: "Tu ești vânzătorul a tot ce vinde magazinul tău, deci impozitele, rambursările și retragerile de fonduri le rezolvi tu, în panoul tău Stripe." },
    ],
  },
  {
    section: "Comenzi și bani",
    slug: "invoices",
    title: "Facturi și chitanțe",
    summary: "Ce documente primești tu și cumpărătorii tăi.",
    blocks: [
      {
        type: "p",
        text: "Trei feluri de plăți primesc documente: ce plătesc jucătorii magazinelor tale, unde vânzător ești tu, și ce plătești tu pentru plan și pentru comisioanele luate din vânzările tale, unde vânzător este quickshop.",
      },
      { type: "heading", text: "Chitanțe pentru cumpărători" },
      {
        type: "list",
        items: [
          "Fiecare comandă plătită primește de la quickshop un e-mail de confirmare, la adresa pe care cumpărătorul a dat-o în Stripe: obiectele, totalul, ID-ul comenzii și un link către chitanța Stripe, care arată numele firmei tale și datele publice din contul tău Stripe.",
          "Stripe poate trimite și propria chitanță. În panoul Stripe activează „Successful payments” și „Refunds” în „Settings”, „Customer emails” și setează brandingul și datele publice ale firmei; asta văd cumpărătorii.",
          "Comenzile gratuite nu au plată, deci nu au chitanță.",
        ],
      },
      { type: "heading", text: "Facturi pentru cumpărători" },
      { type: "p", text: "Implicit dezactivat. Activează „FACTURI PENTRU CUMPĂRĂTORI” pe pagina „Portofel”, iar Stripe emite din contul tău Stripe o factură plătită pentru fiecare plată." },
      {
        type: "list",
        items: [
          "Plata cere atunci o adresă de facturare și permite cumpărarea ca firmă, cu numele firmei și un cod de TVA care ajung pe factură.",
          "Factura folosește setările tale de facturi din Stripe: numerotarea și prefixul, subsolul, brandingul și codul tău fiscal. Setează-le în panoul Stripe la „Settings”, „Billing”, „Invoices”, înainte să activezi asta.",
          "E-mailul de confirmare trimite la PDF-ul facturii. Stripe trimite factura și el însuși, când „Successful payments” este activ.",
          "Stripe percepe un comision pentru fiecare factură emisă astfel, din soldul tău Stripe.",
          "Această setare aparține contului tău Stripe, deci cuprinde și vânzările din quickpay, și se aplică plăților pornite la un minut după modificare.",
          "Când este dezactivată, un cumpărător care are nevoie de factură ți-o cere ție, iar tu o emiți în programul tău de contabilitate sau în panoul Stripe. Comanda arată e-mailul lui.",
        ],
      },
      { type: "heading", text: "Rambursări și facturi corective" },
      {
        type: "p",
        text: "O rambursare integrală trimite cumpărătorului un e-mail că banii i se întorc, cu chitanța Stripe. Când plata are o factură, quickshop emite în contul tău Stripe o factură corectivă pentru fiecare rambursare, inclusiv pentru cele făcute în panoul Stripe, iar e-mailul despre rambursare trimite la ea. Rambursările parțiale primesc o factură corectivă pentru suma rambursată, fără e-mail. O factură corectivă care nu a putut fi emisă ajunge în log și poate fi emisă din factură, în panoul Stripe.",
      },
      { type: "heading", text: "Facturi pentru planul tău" },
      {
        type: "list",
        items: [
          "Fiecare plată pentru Pro sau Network primește o factură în moneda aleasă la plată: PLN, EUR sau USD. „Cont”, „Facturi” le listează cu PDF și cu un link către pagina facturii Stripe, plus o factură corectivă pentru fiecare sumă rambursată, inclusiv parțială.",
          "Trecerea între Pro și Network este calculată proporțional de Stripe, iar factura arată asta.",
          "Plata cere numele și prenumele și adresa de facturare. Numele firmei și codul fiscal sunt opționale: ca persoană fizică le lași goale, iar documentele arată doar numele, prenumele și adresa ta. „Date de facturare” deschide pagina de facturare Stripe, unde le modifici pentru documentele următoare.",
        ],
      },
      { type: "heading", text: "Documente cu comisioanele platformei" },
      {
        type: "list",
        items: [
          "În a doua zi a fiecărei luni, fiecare vânzător care a plătit comisioane în luna precedentă primește un document care le listează separat pentru fiecare aplicație, quickshop și quickpay, și pentru fiecare monedă.",
          "Comisioanele au fost deja reținute din fiecare vânzare, deci documentul este emis ca plătit. Nu e nimic de plătit.",
          "Un document Stripe cuprinde o singură monedă, deci la vânzări în mai multe monede primești câte un document pentru fiecare.",
          "Le vezi în „Facturi” pe pagina „Cont”, sub facturile pentru plan, cu PDF.",
        ],
      },
      {
        type: "p",
        text: "Facturile pentru plan, documentele cu comisioane și facturile corective aferente conțin numele și adresa emitentului și mențiunea că emitentul este scutit de TVA în temeiul art. 113 alin. 1 din legea poloneză a TVA (ustawa o VAT), deci nu arată TVA și acesta nu se calculează.",
      },
      {
        type: "note",
        text: "Tu ești vânzătorul în magazinele tale, deci TVA-ul și alte impozite pe vânzările tale sunt în sarcina ta, iar quickshop nu adaugă impozit la plățile tale. Comisionul platformei este vizibil la fiecare plată în panoul Stripe, ca taxă de aplicație (application fee).",
      },
    ],
  },
  {
    section: "Comenzi și bani",
    slug: "analytics",
    title: "Vânzări și statistici",
    summary: "Cum citești graficele de vânzări.",
    blocks: [
      {
        type: "p",
        text: "Pagina magazinului arată un grafic al vânzărilor din ultimele 7, 30, 90 sau 365 de zile, cu venitul, numărul de comenzi (inclusiv cele gratuite) și schimbarea ambelor față de același număr de zile dinainte. Comenzile rambursate sunt omise peste tot.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Grafice de vânzări", `${ANALYTICS_DAYS.BASIC} de zile`, `${ANALYTICS_DAYS.PRO} de zile`, `${ANALYTICS_DAYS.NETWORK} de zile`],
          ["Intervale", "7z și 30z", "7z, 30z și 90z", "7z, 30z, 90z și 365z"],
          ["Comparație cu perioada anterioară", "7z", "7z și 30z", "7z, 30z și 90z"],
        ],
      },
      {
        type: "p",
        text: "Casetele de sub grafic - ultimele 24 de ore, 7 zile, 30 de zile și câștigul total - nu depind de plan. Pagina principală a panoului însumează magazinele al căror proprietar ești, fără cele date ție în folosință: numărul de magazine, produsele vândute (comenzile care nu au fost rambursate), câștigul și ultimele tale 30 de zile. Istoricul limitează doar graficele; niciun plan nu șterge comenzi.",
      },
    ],
  },
  {
    section: "Comenzi și bani",
    slug: "payment-methods",
    title: "Metode de plată",
    summary: "Ce metode de plată văd cumpărătorii și cum adaugi altele.",
    blocks: [
      {
        type: "p",
        text: "Plata rulează în propriul tău cont Stripe, iar Stripe alege metodele pe care le arată fiecărui cumpărător: cele activate în contul tău care se potrivesc cu țara cumpărătorului, moneda magazinului și suma. Cardurile, Apple Pay și Google Pay funcționează aproape peste tot. Metodele locale, precum BLIK, Przelewy24, iDEAL, Bancontact și EPS, apar acolo unde se potrivesc.",
      },
      {
        type: "p",
        text: "Pagina „Portofel” listează metodele active în contul tău și pe cele activate, dar care încă așteaptă Stripe. „Activează mai multe în Stripe” deschide panoul Stripe la „Settings”, „Payment methods”. Unele metode cer de la tine date suplimentare înainte ca Stripe să le activeze.",
      },
      {
        type: "table",
        columns: ["Metodă", "Moneda magazinului", "Bine de știut"],
        rows: [
          ["Carduri, Apple Pay, Google Pay, Link", "Oricare", "Apple Pay și Google Pay apar pe dispozitivele și în browserele în care cumpărătorul le-a configurat."],
          ["BLIK", "PLN", "Cumpărătorii din Polonia confirmă plata cu un cod din aplicația băncii."],
          ["Przelewy24", "PLN sau EUR", "Transferuri bancare online rapide în Polonia."],
          ["iDEAL", "EUR", "Plăți bancare online în Țările de Jos."],
          ["Bancontact", "EUR", "Plăți cu cardul și prin aplicație în Belgia."],
          ["EPS", "EUR", "Plăți bancare online în Austria."],
          [
            "Debitare directă SEPA și alte debitări directe",
            "Depinde de metodă",
            "Plata se decontează în câteva zile. Comanda se înregistrează și se livrează abia atunci. Plata ascunde aceste metode când s-a folosit un cod promoțional cu număr limitat de utilizări.",
          ],
        ],
      },
      { type: "heading", text: "Indisponibile" },
      {
        type: "list",
        items: [
          "PayPal. Prin Stripe, PayPal este disponibil doar pentru marketplace-urile care primesc singure plățile. Stripe nu îl oferă platformelor ca quickshop, unde fiecare vânzător primește plățile direct în contul lui.",
          "paysafecard. Stripe nu acceptă paysafecard. Ar fi nevoie de un contract separat cu paysafecard și de un flux de plată în afara Stripe, pe care quickshop nu îl are.",
        ],
      },
      { type: "heading", text: "Rambursări" },
      {
        type: "p",
        text: "O rambursare se întoarce pe metoda cu care a plătit cumpărătorul. La metodele altele decât cardurile, Stripe are nevoie de un sold disponibil suficient în contul tău, altfel rambursarea eșuează, în loc să aștepte. BLIK, Przelewy24, iDEAL, Bancontact și EPS confirmă plata pe loc, deci livrarea e la fel de rapidă ca la card.",
      },
    ],
  },
  {
    section: "Ghidul vânzătorului",
    slug: "healthy-stripe-account",
    title: "Ține în ordine contul Stripe",
    summary: "Setări mici prin care viramentele curg, iar disputele sunt rare.",
    blocks: [
      {
        type: "p",
        text: "Stripe urmărește atent conturile care vând obiecte digitale. Majoritatea problemelor încep cu un cumpărător care nu recunoaște plata sau nu poate da de tine. Aceste setări durează câteva minute în panoul Stripe și previn cele mai multe dintre ele.",
      },
      {
        type: "list",
        items: [
          "Descrierea din extras. În „Settings”, „Business details” setează numele pe care îl știu jucătorii tăi, de exemplu numele serverului. Cumpărătorii îl văd în extrasul bancar, iar un nume pe care nu-l recunoaște nimeni e un motiv frecvent de dispute.",
          "E-mailul de contact și site-ul. Adaugă în datele publice un e-mail de contact, un număr de telefon, dacă ai, și linkul către magazin. Stripe le arată pe chitanțe. Ghidurile Mojang cer și ca cumpărătorii să te poată contacta altfel decât printr-un chat sau un link către un forum.",
          "Produse clare. Scrie exact ce dă un pachet, pe ce server și pentru cât timp. „VIP pe 30 de zile pe Survival: /hat și nume auriu” e mai bine decât „VIP”.",
          "Regulile de rambursare. Pune-le în magazin și în regulamentul serverului și respectă-le. Vezi [Minori și rambursări](#minors-and-refunds).",
          "Evidența livrărilor. Fiecare comandă păstrează numele jucătorului, e-mailul cumpărătorului, ora livrării și comenzile executate. Păstrează și logurile serverului. Acestea sunt dovezile tale când o plată ajunge în dispută.",
          "Răspunde-i lui Stripe. Când Stripe cere documente sau date, răspunde repede. Pagina „Portofel” arată când așteaptă Stripe ceva.",
          "Menține disputele rare. Organizațiile de carduri supun firmele cu multe dispute unor programe de monitorizare. Rambursează banii pentru o greșeală cinstită înainte ca cumpărătorul să meargă la bancă.",
        ],
      },
      { type: "note", text: "Contul Stripe e al tău și îl obligă direct termenii Stripe. quickshop nu poate ridica o restricție pe care Stripe o pune pe el." },
    ],
  },
  {
    section: "Ghidul vânzătorului",
    slug: "disputes",
    title: "Dispute și retrageri de fonduri",
    summary: "Ce se întâmplă când un cumpărător merge la bancă și cum răspunzi.",
    blocks: [
      {
        type: "p",
        text: "O dispută, adică o retragere de fonduri (chargeback), începe când un cumpărător cere băncii să anuleze o plată cu cardul. Stripe scade imediat din soldul tău suma disputată și eventuala taxă de dispută, apoi te anunță. Atunci accepți disputa sau trimiți dovezi înainte de termen, de obicei între 7 și 21 de zile, în funcție de organizația de carduri. Decide banca cumpărătorului.",
      },
      {
        type: "p",
        text: "Cumpărătorii pot de obicei deschide o dispută până la aproximativ 120 de zile după plată. quickshop marchează comanda ca „Disputată” și, dacă nu a fost încă livrată, o oprește până când Stripe închide disputa.",
      },
      { type: "heading", text: "Cum răspunzi la o dispută" },
      {
        type: "steps",
        items: [
          "Deschide disputa în panoul Stripe și notează motivul și termenul ei.",
          "Deschide comanda în quickshop. Notează numele jucătorului, e-mailul cumpărătorului, ora comenzii și a livrării și comenzile executate.",
          "Adaugă dovezi că jucătorul a primit achiziția: logurile serverului cu comenzile, intrarea jucătorului pe server după achiziție și folosirea a ceea ce a cumpărat.",
          "Adaugă regulile tale de rambursare și mesajele schimbate cu cumpărătorul.",
          "Scrie un rezumat scurt și concret și trimite-l. Stripe acceptă un singur răspuns, așa că atașează totul odată.",
        ],
      },
      {
        type: "table",
        columns: ["Motiv", "Ce ajută"],
        rows: [
          [
            "Fraudă (Fraudulent)",
            "Dovada că a cumpărat jucătorul proprietarului cardului: același jucător a intrat pe server înainte și după achiziție, a folosit obiectele sau a mai cumpărat înainte fără probleme. Dacă plata a fost confirmată prin 3D Secure, Stripe atașează asta în locul tău.",
          ],
          ["Produs nelivrat (Product not received)", "Ora livrării și comenzile de pe pagina comenzii, plus logurile serverului în care se vede că obiectele au ajuns."],
          ["Produs inacceptabil (Product unacceptable)", "Descrierea produsului din momentul achiziției și ce a primit jucătorul."],
          ["Plată nerecunoscută (Unrecognized)", "Descrierea ta din extras, e-mailul de confirmare și datele comenzii. Adesea cumpărătorul pur și simplu n-a recunoscut numele."],
          ["Duplicat (Duplicate)", "Dovada că fiecare plată a fost o comandă separată sau rambursarea duplicatului."],
          ["Credit neprocesat (Credit not processed)", "Regulile tale de rambursare și motivul pentru care acea comandă nu era eligibilă sau dovada rambursării."],
        ],
      },
      { type: "heading", text: "Întrebări" },
      {
        type: "p",
        text: "Unele dispute încep cu o întrebare, adică o cerere de informații înainte de retragerea de fonduri. Răspunde-le mereu. O întrebare ignorată se transformă de obicei într-o retragere de fonduri pe care nu o poți câștiga.",
      },
      { type: "heading", text: "Când accepți" },
      {
        type: "p",
        text: "Dacă cumpărătorul are dreptate sau suma nu merită timpul tău, acceptă disputa. O dispută pierdută se numără aici ca rambursare, iar o comandă oprită nu va mai fi livrată niciodată. O rambursare făcută înainte ca cumpărătorul să deschidă disputa te scutește complet de taxa de dispută.",
      },
    ],
  },
  {
    section: "Ghidul vânzătorului",
    slug: "minors-and-refunds",
    title: "Minori și rambursări",
    summary: "Mulți jucători au sub 18 ani. Pregătește-te pentru asta.",
    blocks: [
      {
        type: "p",
        text: "Mulți jucători Minecraft sunt copii sau adolescenți, iar unii plătesc cu cardul părintelui fără să întrebe. Când părintele vede tranzacția, sună adesea la bancă, iar tu primești o dispută pentru fraudă, greu de câștigat. Regulile clare și o rambursare rapidă costă mai puțin decât o dispută pierdută.",
      },
      {
        type: "list",
        items: [
          "Scrie regulile de rambursare și arată-le în magazin și în regulamentul serverului. Spune când returnezi banii, de exemplu pentru o plată fără acordul proprietarului cardului, pentru o comandă care n-a ajuns niciodată sau pentru un duplicat.",
          "Spune că jucătorii sub 18 ani au nevoie, înainte să cumpere, de acordul unui părinte sau tutore.",
          "Când un părinte îți spune de o achiziție la care nu și-a dat acordul, rambursează comanda, apoi scoate obiectele din joc. O rambursare rapidă oprește de obicei disputa.",
          "Răspunde rapid la cererile de rambursare, prin e-mail. Ghidurile Mojang cer și ca cumpărătorii să aibă acces la istoricul plăților și al achizițiilor lor; pagina „Comenzi” găsește fiecare comandă a unui jucător după nume.",
          "În unele țări, consumatorii au dreptul să se retragă dintr-o achiziție online, cu reguli speciale pentru conținutul digital livrat imediat. Ce se aplică depinde de locul unde ești tu și unde sunt cumpărătorii tăi, așa că verifică legislația locală privind consumatorii.",
        ],
      },
      {
        type: "note",
        text: "„Rambursează comanda” pe pagina comenzii returnează cumpărătorului întreaga sumă, iar quickshop îți restituie comisionul lui. Nu se poate anula, iar obiectele deja livrate rămân în joc, dacă nu le scoți.",
      },
    ],
  },
  {
    section: "Ghidul vânzătorului",
    slug: "fraud",
    title: "Fraudă, Radar și 3D Secure",
    summary: "Ține cardurile furate departe de magazin.",
    blocks: [
      {
        type: "p",
        text: "Obiectele digitale livrate în câteva secunde atrag cardurile furate. O dispută pentru fraudă te costă plata, obiectele și o taxă, deci merită să oprești frauda din timp.",
      },
      { type: "heading", text: "Ce face Stripe" },
      {
        type: "list",
        items: [
          "Radar, sistemul Stripe de detectare a fraudelor, verifică plățile cu cardul și le blochează pe cele mai riscante. Plățile din quickshop se fac direct în contul tău, deci se aplică propriile tale setări și reguli Radar.",
          "3D Secure îi cere cumpărătorului să confirme plata la bancă, de obicei în aplicația băncii. Plata îl folosește când îl cere banca sau legea, precum autentificarea puternică a clientului (SCA) din Europa, și când îl cere Radar.",
          "Când o plată confirmată prin 3D Secure ajunge ulterior într-o dispută pentru fraudă, pierderea trece de obicei la banca cardului. Stripe nu garantează asta pentru nicio plată în parte.",
          "Cu Radar for Fraud Teams, un supliment plătit de la Stripe, poți scrie reguli proprii, de exemplu să ceri 3D Secure peste o anumită sumă sau să blochezi țările în care nu vinzi niciodată.",
        ],
      },
      { type: "heading", text: "Semne ale unui card furat" },
      {
        type: "list",
        items: [
          "Mai multe comenzi la rând pentru același jucător, fiecare cu alt card sau alt e-mail.",
          "Un jucător complet nou care cumpără imediat cele mai scumpe pachete.",
          "Multe plăți mici, ceea ce poate însemna că cineva testează carduri.",
          "Un e-mail care nu are nicio legătură cu jucătorul sau o adresă de unică folosință.",
        ],
      },
      { type: "heading", text: "Ce faci" },
      {
        type: "list",
        items: [
          "Rambursează o plată pe care o consideri fraudă înainte să ajungă în dispută și scoate obiectele. O rambursare costă mai puțin decât o dispută.",
          "Verifică în panoul Stripe plățile marcate de Radar.",
          "Dă ban jucătorilor care continuă să încerce. O comandă în dispută care nu a fost încă livrată rămâne oprită până când Stripe închide disputa.",
        ],
      },
    ],
  },
  {
    section: "Ghidul vânzătorului",
    slug: "minecraft-rules",
    title: "Ce pot vinde serverele Minecraft",
    summary: "Ghidurile Mojang pe înțelesul tuturor.",
    blocks: [
      {
        type: "p",
        text: "Dacă vinzi orice pe un server Minecraft, te obligă Minecraft Usage Guidelines ale Mojang, iar Mojang decide dacă un mod de a câștiga bani se încadrează în ele. Acesta e un rezumat scurt. Citește ghidurile complete la minecraft.net/usage-guidelines, pentru că se schimbă din când în când.",
      },
      { type: "heading", text: "Poți vinde" },
      {
        type: "list",
        items: [
          "Acces pe server, la același preț pentru toți și cu același acces pentru oricine plătește.",
          "Cosmetice, precum pălării, animale de companie, particule, culori de chat sau insigne de nume. Nu pelerine și nimic care arată ca o pelerină din Minecraft.",
          "Suplimente care influențează jocul, atât timp cât nu strică jocul altor jucători și nu dau un avantaj în competiție.",
          "Monedă din joc, dacă nu poate fi retrasă, transferată pe alte servere sau schimbată pe bani reali și nu seamănă cu Minecoins.",
          "Donații, atât timp cât donatorul nu primește nimic ce poate folosi doar el. Recompensele pentru tot serverul, după atingerea unei ținte de strângere de fonduri, sunt în regulă.",
        ],
      },
      { type: "heading", text: "Nu poți" },
      {
        type: "list",
        items: [
          "Să vinzi avantaje față de alți jucători, adică ceea ce se numește pay-to-win: de exemplu arme, armuri sau kituri de PvP mai puternice ori un progres pe care ceilalți nu îl obțin fără să plătească.",
          "Să vinzi pelerine sau orice ar trebui să le semene.",
          "Să vinzi ceva nepotrivit pentru toate grupele de vârstă. Ghidurile enumeră jocurile de noroc ca nepotrivite, deci gândește-te bine înainte să vinzi recompense aleatorii plătite, precum cheile de ladă.",
          "Să condiționezi accesul pe server de deținerea unui alt produs sau serviciu.",
          "Să faci magazinul să pară oficial sau legat de Mojang ori Microsoft.",
        ],
      },
      { type: "heading", text: "Ce trebuie să arăți" },
      {
        type: "list",
        items: [
          "O mențiune de tipul „NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” în magazin, pe site și în anunțuri. Magazinul quickshop o arată în subsol; adaug-o și pe paginile tale.",
          "Cine conduce serverul și vinde obiectele și cum poate fi contactat pentru achiziții. Un link către un chat sau un forum nu ajunge, deci dă un e-mail.",
          "Tot conținutul și toate prețurile, înainte ca jucătorul să intre pe server sau să se înregistreze.",
          "Istoricul plăților și al achizițiilor pentru oricine ți-a plătit. E-mailurile de confirmare și pagina ta „Comenzi” asigură asta.",
          "Că răspunzi de datele și de confidențialitatea jucătorilor tăi.",
        ],
      },
    ],
  },
  {
    section: "Ghidul vânzătorului",
    slug: "taxes",
    title: "Impozite și rolul vânzătorului",
    summary: "Tu ești vânzătorul. Ce înseamnă asta, în linii mari.",
    blocks: [
      {
        type: "p",
        text: "quickshop îți dă un magazin, plata și livrarea, dar vânzătorul ești tu. Plățile se fac în propriul tău cont Stripe, cumpărătorii cumpără de la tine, iar impozitele pe vânzările tale sunt în sarcina ta. quickshop nu adaugă impozit la plățile tale și nu declară și nu decontează nimic în locul tău.",
      },
      { type: "heading", text: "Vânzarea ca persoană fizică" },
      {
        type: "p",
        text: "Mulți proprietari de servere încep fără firmă, iar Stripe permite înregistrarea ca persoană fizică. În multe țări însă, vânzarea regulată în scop de câștig este o activitate economică, chiar și când e mică. Asta poate însemna înregistrare, ținerea unei evidențe, plata impozitului pe venit din câștiguri sau calcularea TVA ori a unui impozit pe vânzări. În unele țări există sume sub care o parte din aceste obligații nu se aplică, iar la obiectele digitale regulile pot depinde de locul unde locuiește cumpărătorul.",
      },
      {
        type: "list",
        items: [
          "Dacă vânzarea regulată te face întreprinzător acolo unde locuiești și dacă trebuie să te înregistrezi.",
          "Cum sunt impozitate câștigurile tale și ce evidență trebuie să ții. Te ajută rapoartele Stripe și pagina ta „Comenzi”.",
          "Dacă trebuie să calculezi TVA, GST sau un impozit pe vânzări, de la ce sumă și pentru ce cumpărători.",
          "Dacă cumpărătorii trebuie să primească o factură sau o chitanță într-o anumită formă. „FACTURI PENTRU CUMPĂRĂTORI” de pe pagina „Portofel” face ca facturile să fie emise în locul tău de Stripe.",
          "Dacă ai sub 18 ani, vorbește mai întâi cu un părinte sau tutore. Dacă poți avea un cont Stripe sau desfășura o activitate depinde de termenii Stripe și de legea locală.",
        ],
      },
      {
        type: "note",
        text: "Acestea sunt informații generale, nu un sfat juridic sau fiscal, iar legile diferă de la o țară la alta. Înainte să începi să vinzi, întreabă la administrația fiscală locală sau la un contabil și păstrează răspunsul în scris.",
      },
    ],
  },

  {
    section: "Cont",
    slug: "plans",
    title: "Planuri: Free, Pro și Network",
    summary: "Începe gratuit și treci mai sus când crești.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Preț pe lună", "Gratuit, pentru totdeauna", planPrices("PRO"), planPrices("NETWORK")],
          ["Comisionul platformei la vânzări", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Comisioane de procesare Stripe", "Se plătesc către Stripe", "Se plătesc către Stripe", "Se plătesc către Stripe"],
          ["Magazinele tale", ...planCount("shops", "Fără limită")],
          ["Servere pe magazin", ...planCount("serversPerShop", "Fără limită")],
          ["Produse vizibile pe magazin", ...planCount("activeProductsPerShop", "Fără limită")],
          ["Membri ai echipei pe magazin", ...planSeats("Doar proprietarul", "{n}, cu roluri")],
          ["Grafice de vânzări", `${ANALYTICS_DAYS.BASIC} de zile`, `${ANALYTICS_DAYS.PRO} de zile`, `${ANALYTICS_DAYS.NETWORK} de zile`],
          ["Produse, plată, livrare prin plugin, vouchere și coduri de reducere", "Da", "Da", "Da"],
          ["Variante, pachete și stoc", ...planHas("advancedProducts", "Da", "Nu")],
          ["Promoții și publicare programate", ...planHas("scheduledPromotions", "Da", "Nu")],
          ["Coduri de reducere avansate", ...planHas("advancedCoupons", "Da", "Nu")],
          ["Teme premium", ...planHas("premiumThemes", "Da", "Nu")],
          ...(DOMAINS ? [["Domeniu propriu", DOMAINS_ON_BASIC ? "Da" : "Nu", "Da", "Da"]] : []),
          ["Widgeturi în magazin și aspect avansat", ...planHas("advancedAppearance", "Da", "Nu")],
          ["Ascunderea „Powered by quickshop”", ...planHas("branding", "Da", "Nu")],
          ["Rapoarte avansate, exporturi CSV și backup al magazinului", ...planHas("exports", "Da", "Nu")],
          ["CSS personalizat", ...planHas("customCss", "Da", "Nu")],
          ["Roluri în echipă", ...planHas("advancedRoles", "Da", "Nu")],
          ["REST API doar pentru citire", ...planHas("apiAccess", "Da", "Nu")],
          ["Privire de ansamblu asupra tuturor magazinelor și serverelor", ...planHas("networkManagement", "Da", "Nu")],
          ["Suport prioritar", ...planHas("prioritySupport", "Da", "Nu")],
        ],
      },
      {
        type: "p",
        text: "Fără limită înseamnă fără limită de plan, în limitele unei utilizări corecte. Produsele vizibile sunt cele care nu sunt ascunse, un server este o adresă internă din modurile de server, iar membrii echipei includ invitațiile în așteptare. Comisioanele de procesare Stripe nu fac parte din niciun plan: Stripe le reține din propriul tău sold Stripe.",
      },
      { type: "heading", text: "Ce include fiecare plan" },
      {
        type: "p",
        text: `Free deschide ${FREE_LIMITS.shops} magazin cu ${FREE_LIMITS.serversPerShop} server și până la ${FREE_LIMITS.activeProductsPerShop} de produse vizibile. Vinzi ranguri, kituri și chei pe care le livrează pluginul, oferi coduri de reducere cu procent, limită de utilizări și dată de sfârșit, folosești temele standard, bara de anunțuri și widgetul de comunitate și vezi grafice de vânzări pe ${ANALYTICS_DAYS.BASIC} de zile. Fiecare plan are pagina „Servere” și, la fiecare comandă, o cronologie a livrării, de la plată până la serverul care a executat-o. Doar tu administrezi magazinul.`,
      },
      {
        type: "p",
        text: `Pro este pentru servere în creștere: până la ${PRO_LIMITS.shops} magazine, ${PRO_LIMITS.serversPerShop} servere și ${PRO_LIMITS.activeProductsPerShop} de produse vizibile pe magazin, ${PRO_LIMITS.teamMembers} membri ai echipei pe magazin, grafice de vânzări pe ${ANALYTICS_DAYS.PRO} de zile și un comision de platformă de ${PRO_FEE}. Adaugă:`,
      },
      {
        type: "list",
        items: [
          "Variante și pachete: VIP pe 30, 90 și 365 de zile ca opțiuni ale aceluiași produs, produse grupate în pachete și vânzări care se opresc la stocul pe care îl setezi.",
          "Promoții și publicare programate: o promoție sau un produs nou începe și se încheie la ora pe care o alegi.",
          "Coduri de reducere avansate: o reducere cu sumă fixă, o dată de început, un coș minim, coduri doar pentru anumite produse sau categorii și o limită pe jucător.",
          DOMAINS
            ? "Teme premium, domeniu propriu, widgeturi în magazin pentru un obiectiv de vânzări și achizițiile recente și setări avansate de aspect."
            : "Teme premium, widgeturi în magazin pentru un obiectiv de vânzări și achizițiile recente și setări avansate de aspect.",
          "Rapoarte avansate, exporturi CSV ale comenzilor și vânzărilor și un backup al întregului magazin.",
          "Setări de branding, de exemplu ascunderea „Powered by quickshop” din magazin.",
        ],
      },
      {
        type: "p",
        text: `Network este pentru rețele cu multe servere și echipă: fără comision de platformă (${NETWORK_FEE}), fără limită de plan pentru magazine, servere sau produse, ${NETWORK_LIMITS.teamMembers} membri ai echipei pe magazin și grafice de vânzări pe ${ANALYTICS_DAYS.NETWORK} de zile. Include tot ce are Pro și adaugă:`,
      },
      {
        type: "list",
        items: [
          "Roluri în echipă, ca asistența să se ocupe de comenzi și livrări fără acces la produse sau viramente.",
          "Un REST API doar pentru citire, pentru propriile tale unelte și panouri.",
          "CSS personalizat peste orice temă.",
          "O privire de ansamblu asupra tuturor magazinelor și serverelor tale.",
          "Suport prioritar.",
        ],
      },
      {
        type: "p",
        text: "Un administrator poate acorda unui cont și Pro sau Network, cu dată de încheiere sau fără. Pagina „Cont” arată atunci planul ca acordat și până când; primești planul mai mare dintre cel pe care îl plătești și cel acordat, iar când acordarea se încheie, se aplică din nou planul pe care îl plătești.",
      },
      {
        type: "p",
        text: "Pentru un plan plătit plătești în PLN, EUR sau USD. Plata sugerează moneda după limba browserului, iar tu o poți schimba; abonamentul și facturile lui rămân în acea monedă. Comisioanele de procesare Stripe se aplică în orice plan, iar un comision individual convenit cu tine înlocuiește rata planului.",
      },
      {
        type: "p",
        text: "Plata, viramentele, pluginul, modurile de server, voucherele, MOTD și pagina Look funcționează la fel pe orice plan. Niciun plan nu șterge comenzi; istoricul graficelor limitează doar ce arată graficele.",
      },
      { type: "heading", text: "Schimbarea planului" },
      {
        type: "p",
        text: "Deschide „Cont”, apoi „Vezi planurile” sau „Gestionează planul”. Din Free, alegerea Pro sau Network deschide o plată Stripe care cere o adresă de facturare; numele firmei și codul fiscal sunt opționale. Planul se schimbă după confirmarea plății și se reînnoiește lunar până îl anulezi.",
      },
      {
        type: "p",
        text: "Pe un plan plătit, „Treci la Pro” sau „Treci la Network” deschide o pagină Stripe care, înainte de confirmare, arată suma proporțională cu restul perioadei de facturare. Abonamentul își păstrează moneda; ca să plătești în alta, anulează planul și începe unul nou când cel vechi se încheie.",
      },
      { type: "p", text: "„Treci la Free” deschide pagina de facturare Stripe, unde anulezi planul. Planul funcționează până la sfârșitul perioadei plătite, iar pagina „Cont” arată până când." },
      { type: "p", text: "Fiecare plată primește o factură, vizibilă în „Facturi” pe pagina „Cont”, cu PDF. Vezi [Facturi și chitanțe](#invoices)." },
      {
        type: "p",
        text: `Trecerea la un plan mai mic nu șterge nimic. Magazinele, serverele, produsele și membrii echipei peste noile limite continuă să funcționeze; doar nu mai poți adăuga altele cât timp ești peste o limită. După revenirea la Free, vânzările noi au comisionul ${FEE}, graficele de vânzări mai lungi se blochează${DOMAINS && !DOMAINS_ON_BASIC ? ", domeniile proprii nu mai deschid magazinul, dar rămân salvate" : ""}, magazinele cu temă premium trec la aspectul implicit, iar CSS-ul personalizat nu se mai aplică. Promoțiile programate pe care le-ai setat deja rulează în continuare.`,
      },
      { type: "note", text: "quickshop și quickpay au un cont comun, deci un singur plan le acoperă pe amândouă." },
    ],
  },
  {
    section: "Cont",
    slug: "api",
    title: "API REST",
    summary: "Citește comenzile, produsele și vânzările din propriile tale unelte.",
    blocks: [
      { type: "p", text: "Planul Network include un API REST doar pentru citire pentru magazinele pe care le deții. Folosește-l pentru un bot de Discord, un tabel sau propriul tău panou. Nu modifică niciodată nimic în magazinele tale." },
      { type: "heading", text: "Chei API" },
      { type: "p", text: `Deschide „Cont” în panou și găsește „API Network”. Alege „Toate magazinele tale” sau un singur magazin, apoi apasă „Cheie API nouă”. Cheia începe cu qsa_ și este afișată complet o singură dată, așa că copiaz-o imediat. Poți păstra până la ${MAX_API_KEYS} chei API, poți vedea când a fost folosită ultima dată fiecare și poți revoca oricare dintre ele.` },
      { type: "note", text: "Cheile API și cheile pluginului sunt separate. O cheie de plugin nu funcționează niciodată în API-ul REST, iar o cheie API nu funcționează niciodată în plugin. Păstrează cheile API ca pe niște parole." },
      { type: "p", text: "Doar proprietarul unui magazin poate crea o cheie pentru el. Magazinele la care doar ajuți ca membru al echipei nu fac parte din API. Cheia verifică planul tău la fiecare cerere: dacă planul nu mai include acces la API, cererile sunt refuzate cu 403 și codul plan_feature până revii la Network. Revocarea unei chei funcționează pe orice plan." },
      { type: "heading", text: "Cum trimiți cereri" },
      { type: "p", text: "Trimite cheia în antetul Authorization, ca token Bearer. Fiecare răspuns este JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Ce returnează"],
        rows: [
          ["GET /api/v1/shops", "Magazinele pe care cheia le poate citi, de la cel mai vechi: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Comenzile, de la cele mai noi. limit (de la 1 la ${ORDER_PAGE_MAX}, implicit ${ORDER_PAGE_DEFAULT}), cursor (next_cursor din pagina anterioară) și since (o dată ISO 8601 sau secunde unix; comenzile create în acel moment sau după).`],
          ["GET /api/v1/shops/{id}/products", `Toate produsele, inclusiv cele ascunse, într-o ordine stabilă. limit (de la 1 la ${ORDER_PAGE_MAX}, implicit ${ORDER_PAGE_DEFAULT}) și cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Venitul și numărul de comenzi pe zi UTC pentru ultimele days zile, inclusiv azi, fără comenzile rambursate. days de la 1 la ${PLANS.NETWORK.analyticsDays}, implicit 30.`],
        ],
      },
      { type: "p", text: "Comenzile și produsele vin în pagini sub forma { \"data\": [...], \"next_cursor\": \"...\" }. Trimite next_cursor înapoi ca cursor pentru pagina următoare; când este null, nu mai sunt pagini. Magazinele vin ca { \"data\": [...] }, iar vânzările ca un singur obiect { \"data\": {...} }. Momentele sunt în secunde unix, zilele vânzărilor sunt date YYYY-MM-DD, iar sumele sunt numere simple." },
      {
        type: "list",
        items: [
          "O comandă are id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed și created_at. Adresele de e-mail ale cumpărătorilor nu fac niciodată parte din API.",
          "Un produs are id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at și updated_at.",
          "Vânzările au currency, days, revenue, orders și series, cu câte o intrare { day, revenue, orders } pe zi.",
        ],
      },
      { type: "heading", text: "Erori și limite" },
      { type: "p", text: "O eroare este JSON cu error: true și un message, iar majoritatea erorilor au și un code." },
      {
        type: "table",
        columns: ["Stare", "Semnificație"],
        rows: [
          ["400", "Un parametru nu este valid (codul bad_request), de exemplu o valoare cursor, since sau days. Mesajul spune care."],
          ["401", "Cheia lipsește, este greșită, a fost revocată sau nu este o cheie API (codul unauthorized)."],
          ["403", "Planul tău nu include acces la API (codul plan_feature)."],
          ["404", "Niciun magazin cu acest id pentru această cheie (codul not_found): nu este al tău sau cheia este pentru alt magazin."],
          ["429", `Prea multe cereri. Fiecare cheie poate face ${API_REQUESTS_PER_MINUTE} de cereri pe minut; așteaptă câte secunde indică Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Cont",
    slug: "account",
    title: "Contul tău",
    summary: "Autentificare, chei, exportul datelor și ștergerea contului.",
    blocks: [
      {
        type: "p",
        text: "Te autentifici prin Discord; nu există parolă. Pagina „Cont” conține planul tău, facturile pentru plan, documentele cu comisioane și facturile corective la „Facturi”, cheile API la „Chei API”, „Cere-ți datele” și „Șterge contul”.",
      },
      { type: "heading", text: "Facturi" },
      {
        type: "p",
        text: "„Facturi” listează cele mai noi documente ale tale, până la 24 de facturi și 24 de facturi corective: facturile pentru plan cu număr, dată, total și stare („Plătită”, „De plată”, „Anulată” sau „Neplătită”), documentele lunare de la „COMISIOANELE PLATFORMEI” și, sub ele, facturile corective, fiecare cu PDF. „Date de facturare” deschide pagina de facturare Stripe, unde îți schimbi numele sau denumirea, adresa, codul fiscal ori e-mailul pentru documentele următoare; numele firmei și codul fiscal sunt opționale. Butonul apare când ai deja un profil de facturare, adică după prima plată pentru plan sau după primul document cu comisioane.",
      },
      { type: "heading", text: "Descarcă-ți datele" },
      {
        type: "p",
        text: "„Trimite-mi datele pe email” trimite la e-mailul tău din Discord un fișier cu tot ce este salvat despre contul tău în quickshop și quickpay - magazine, produse, comenzi, servere, pagini, vânzări și achiziții. Poți cere asta de două ori pe oră.",
      },
      { type: "heading", text: "Ștergerea contului" },
      {
        type: "p",
        text: "quickshop și quickpay au un cont comun, deci ștergerea le închide pe amândouă și nu se poate anula. Pagina următoare listează tot ce trebuie mai întâi lămurit și îți cere să scrii o frază de confirmare.",
      },
      {
        type: "list",
        items: [
          "Șterge mai întâi magazinele tale. Asta le șterge definitiv comenzile, așa că descarcă-ți înainte datele.",
          "Anulează planul Pro sau Network și așteaptă să se încheie abonamentul.",
          "Problemele din quickpay, precum viramentele de la serverele Discord, abonamentele paginilor, disputele deschise și cererile de retragere în așteptare, le lămurești în quickpay.",
        ],
      },
      {
        type: "p",
        text: "Se șterg imediat: autentificarea prin Discord, toate sesiunile, cheile API ale pluginului, calitatea ta de membru în magazinele altora, invitațiile trimise ție și numele, e-mailul, avatarul și numele tău de utilizator Discord. Fără numele și e-mailul tău rămân: înregistrările vânzărilor din quickpay, pe care le cer regulile contabile și regulile privind retragerile de fonduri. Contul Stripe în sine nu se șterge - îl gestionezi în Stripe. O nouă autentificare, mai târziu, creează un cont nou, gol.",
      },
    ],
  },
  {
    section: "Cont",
    slug: "legal",
    title: "Termeni, confidențialitate și cookie-uri",
    summary: "Documentele și alegerile care te privesc pe tine și pe cumpărătorii tăi.",
    blocks: [
      {
        type: "p",
        text: "Termenii și condițiile, Termenii pentru vânzători, Acordul de prelucrare a datelor, Politica de confidențialitate și Politica de cookie-uri sunt publicate în engleză și poloneză. Crearea unui magazin, conectarea Stripe și cumpărarea unui plan îți cer să accepți versiunile actuale, când s-au schimbat.",
      },
      { type: "p", text: "Tu ești vânzătorul: cumpărătorii tăi cumpără de la tine, iar quickshop se ocupă de plata din contul tău Stripe. Magazinul le spune asta cumpărătorilor lângă butonul de plată." },
      {
        type: "p",
        text: "quickshop folosește cookie-uri esențiale ca autentificarea să funcționeze. Numărarea vizitelor prin Vercel Analytics se pornește abia după ce apeși „Acceptă analiza”; „Refuză analiza” o lasă oprită. Alegerea o schimbi oricând cu butonul „Cookie settings” de pe pagina Politicii de cookie-uri.",
      },
      {
        type: "note",
        text: "quickshop nu este un produs oficial Minecraft și nu este aprobat de Mojang sau Microsoft și nici asociat cu ele. Asigură-te că ce vinzi respectă EULA Minecraft și ghidurile Mojang privind utilizarea comercială.",
      },
    ],
  },

  {
    section: "Ajutor",
    slug: "troubleshooting",
    title: "Depanare",
    summary: "Probleme frecvente și ce faci cu ele.",
    blocks: [
      { type: "heading", text: "Comanda stă ca „În așteptare”" },
      {
        type: "list",
        items: [
          "Serverul rulează, iar „Setări” al magazinului arată „Plugin conectat”? Dacă nu, verifică shopId și apiKey și scrie /quickshop test, iar pe Velocity /quickshopv test.",
          "Deschide pagina „Servere” a magazinului: arată fiecare server al cărui plugin interoghează quickshop, când a dat ultima dată semn de viață fiecare și comenzile care îl așteaptă. Pagina comenzii arată istoricul livrării (trimisă, livrată, reîncercată sau marcată manual), ultima eroare raportată de un plugin mai nou și, când se aplică, „Reia livrarea”.",
          "Într-o rețea: SERVER-ul comenzii se potrivește exact cu serverInternalIp al unui backend, cu aceleași majuscule și același port? Un backend primește doar comenzile pentru adresa lui, deci o nepotrivire lasă comanda ca „În așteptare”, fără nicio linie în log. Schimbarea adresei unui mod îi mută comenzile în așteptare, așa că setează și serverInternalIp la noua adresă.",
          "deliverToOfflinePlayers are valoarea false, iar cumpărătorul e offline? Comanda va fi livrată când intră pe server.",
          "Comanda este „Blocată”? Plata în dispută așteaptă Stripe.",
          "Uită-te în logul serverului. Pluginul scrie o singură dată în log omiterea unei comenzi cu nume invalid sau prea mare pentru API (execută-i singur comenzile, apoi „Marchează ca livrată”). Comenzile oprite pentru cumpărători offline ajung în log doar cu debug: true.",
          "Pagina comenzii spune „LIVREAZĂ MANUAL”? Comanda cuprinde mai multe servere și a fost înregistrată înainte ca împărțirea comenzilor să existe. Execută-i comenzile pe serverele potrivite, apoi „Marchează ca livrată”.",
        ],
      },
      { type: "heading", text: "Mesajele pe care le văd jucătorii" },
      { type: "p", text: "Jucătorii văd mesajele în limba magazinului. Mai jos sunt în versiunea română." },
      {
        type: "table",
        columns: ["Mesaj", "De ce", "Ce faci"],
        rows: [
          ["Acest magazin nu este deschis încă", "Magazinul nu are încă o temă.", "Instalează o temă pe el."],
          ["Acest magazin nu poate primi plăți încă", "Stripe nu e conectat sau nu e gata.", "Termină configurarea Stripe pe pagina „Portofel”."],
          ["Valoarea minimă a comenzii este ...", "Totalul după codurile promoționale e sub minimul Stripe pentru monedă.", "Adaugă produse. Obiectele gratuite se dau printr-un cod de 100% sau un voucher."],
          [
            "Această comandă este sub cea mai mică plată pe care o poate accepta acest magazin",
            "După conversia în moneda viramentelor, totalul e sub minimul acelei monede.",
            "Adaugă produse sau stabilește prețurile magazinului în moneda viramentelor.",
          ],
          ["Acest magazin este închis", "Voucherul unui magazin al cărui proprietar și-a șters contul sau îl șterge chiar acum.", "Nu e nimic de făcut; magazinul nu mai livrează obiecte."],
          ["Nu mai este disponibil și a fost scos din coșul tău", "Un produs a fost ascuns sau șters după încărcarea paginii.", "Nimic; restul se poate cumpăra în continuare."],
          ["Introdu numele din joc: 3-16 litere, cifre sau caractere de subliniere", "Numele nu este un nume din Java Edition.", "Folosește numele exact din Minecraft."],
          ["Codul nu este valid / Codul a fost folosit de numărul maxim de ori", "Cod greșit sau nu mai are utilizări.", "Verifică-l pe pagina „Coduri de reducere”."],
          ["Ai deja o plată deschisă cu acest cod", "Utilizarea e ținută pentru o plată neterminată.", "Finalizează-o sau așteaptă aproximativ 30 de minute."],
          ["Codul voucherului nu este valid / Acest voucher a fost deja revendicat", "Cod greșit sau folosit mai devreme.", "Verifică-l pe pagina „Vouchere”."],
          ["Nu am putut porni plata", "Stripe a respins plata.", "Încearcă din nou sau verifică-ți contul Stripe."],
          ["Too many requests (întotdeauna în engleză)", "Prea multe încercări într-un minut.", "Așteaptă un minut."],
        ],
      },
      { type: "heading", text: "Mesajele pe care le vezi tu" },
      {
        type: "table",
        columns: ["Mesaj", "Ce faci"],
        rows: [
          [
            "„Couldn't connect. Check your shopId and apiKey.” (în joc)",
            "Copiază-le din nou pe amândouă din „Setări”. O cheie ștearsă sau o cheie a unui magazin folosită pentru alt magazin nu va merge nici ea. Dacă ambele sunt corecte, quickshop a răspuns cu o eroare: încearcă din nou puțin mai târziu.",
          ],
          ["„quickshop is rate limiting this shop right now. Try again in ...” (în joc)", "Peste 20 de teste pe minut pentru acest magazin. Așteaptă cât se indică."],
          ["„Niciun plugin nu s-a conectat încă”", "Niciun plugin nu s-a conectat încă la quickshop pentru acest magazin. Verifică configurarea, dă reload, apoi testează."],
          ["„... includes up to ... stores. ... raises the limit.”", "Limita de magazine a planului tău. Magazinele tale continuă să funcționeze; șterge unul de care nu mai ai nevoie sau treci la un plan mai mare din „Cont”."],
          ["„Cursul de azi nu a putut fi încărcat, așa că nu s-a schimbat nimic”", "Salvarea unei monede noi cere cursul. Încearcă din nou peste câteva minute."],
          ["„... have an open Stripe dispute / are not delivered yet / are still open”", "Magazinul nu poate fi încă șters. Vezi [Setările magazinului](#shop-settings)."],
          ["„Această temă vine cu planurile Pro și Network”", "Temele premium cer Pro sau Network în contul proprietarului magazinului."],
          ["„Doar proprietarul magazinului poate schimba tema”", "Roagă proprietarul să o instaleze."],
          ["„You can keep at most 10 credentials”", "Șterge o cheie nefolosită pe pagina „Cont”."],
        ],
      },
      { type: "p", text: "Nu se încarcă nimic? Pagina de stare arată dacă quickshop, API-ul lui și domeniile proprii funcționează: https://status.kotelek.dev" },
      { type: "p", text: "Tot nu merge? Întreabă pe Discordul quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
