// Finnish documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Finnish versions show them.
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

export const CURRENCY_NAMES_FI = Object.freeze({
  PLN: "Puolan zloty",
  EUR: "euro",
  USD: "Yhdysvaltain dollari",
  GBP: "Britannian punta",
  CAD: "Kanadan dollari",
  AUD: "Australian dollari",
  CHF: "Sveitsin frangi",
  SEK: "Ruotsin kruunu",
  NOK: "Norjan kruunu",
  DKK: "Tanskan kruunu",
  CZK: "Tšekin koruna",
  BRL: "Brasilian real",
  JPY: "Japanin jeni",
});

export const LANGUAGE_NAMES_FI = Object.freeze({
  en: "englanti",
  pl: "puola",
  de: "saksa",
  fr: "ranska",
  es: "espanja",
  it: "italia",
  pt: "portugali (Brasilia)",
  nl: "hollanti",
  sv: "ruotsi",
  nb: "norja",
  da: "tanska",
  fi: "suomi",
  cs: "tšekki",
  sk: "slovakki",
  hu: "unkari",
  ro: "romania",
  tr: "turkki",
  uk: "ukraina",
  ja: "japani",
});

export const VARIABLE_DESCRIPTIONS_FI = Object.freeze({
  player: "Ostajan Minecraft-nimimerkki",
  product: "Tämän tuotteen nimi",
  price: "Yhden kappaleen hinta kaupassasi ennen alennuskoodeja",
  currency: "Kauppasi valuuttakoodi",
  shop: "Kauppasi nimi",
  order_id: "Tilauksen tunnus, hyödyllinen lokeissa ja ostajan tukena",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Ei ole" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_FI[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_FI[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("fi-FI");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("fi-FI")} - ${max.toLocaleString("fi-FI")}`];
});

const CUSTOM_DOMAIN = {
  section: "Myynti",
  slug: "custom-domain",
  title: "Oma verkkotunnus",
  summary: "Avaa kauppasi omalla verkkotunnuksella, esimerkiksi shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Kauppasi voi toimia omistamallasi verkkotunnuksella, esimerkiksi shop.example.com, quickshop-linkin sijaan. Maksu, plugin ja toimitus toimivat samoin, Stripe-maksun jälkeen ostajat palaavat sinun verkkotunnukseesi, ja quickshop-linkki toimii edelleen.",
    },
    { type: "heading", text: "Käyttöönotto" },
    {
      type: "steps",
      items: [
        "Avaa kaupan ”Asetukset”, etsi ”Oma verkkotunnus”, kirjoita verkkotunnus ja napsauta ”Lisää verkkotunnus”. Paneeli näyttää, missä hallitset tämän verkkotunnuksen DNS:ää, esimerkiksi Cloudflaressa.",
        DOMAIN_CONNECT
          ? "Jos paneeli tarjoaa vaihtoehtoa ”Yhdistä palvelulla Cloudflare”, napsauta sitä, kirjaudu tarvittaessa Cloudflareen ja hyväksy muutos. Cloudflare lisää molemmat tietueet asetuksella ”DNS only” ja palauttaa sinut kohtaan ”Asetukset”, jossa DNS tarkistuu itsestään. Muussa tapauksessa, tai jos haluat, napsauta ”Lisää tietueet käsin”."
          : "Kirjaudu sinne, missä hallitset tämän verkkotunnuksen DNS:ää (verkkotunnuksen välittäjällä, Cloudflaressa, OVH:ssa ja niin edelleen).",
        `${DOMAIN_CONNECT ? "Jos lisäät tietueet käsin, luo" : "Luo"} jokainen niistä täsmälleen kuten paneelin taulukossa: tyyppi, nimi, arvo ja Cloudflaressa ”Proxy status” asetettuna arvoon ”DNS only”.`,
        "Odota muutama minuutti ja napsauta ”Tarkista DNS”. Kun molemmat testit läpäistään, verkkotunnuksen tila on ”Live”.",
        "Avaa verkkotunnus. Ensimmäinen käynti voi kestää muutaman sekunnin, koska silloin myönnetään HTTPS-varmenne.",
      ],
    },
    { type: "heading", text: "Tietueet" },
    {
      type: "table",
      columns: ["Verkkotunnuksesi", "Tietue", "Arvo", "Proxy"],
      rows: [
        ["Aliverkkotunnus, esim. shop.example.com", "CNAME-tietue nimellä shop", PROXY_HOST, "DNS only"],
        ["Päätunnus, esim. example.com", "A-tietue nimellä @", "Paneelissa näytetty IP-osoite", "DNS only"],
        ["Kaikki", "TXT-tietue nimellä _quickshop.shop (päätunnukselle _quickshop)", "quickshop-verify= ja paneelissa näytetty koodi", "Ei proxyä"],
      ],
    },
    {
      type: "p",
      text: "TXT-tietue vahvistaa, että verkkotunnus on sinun, ja sitoo sen tähän kauppaan, joten kukaan muu ei voi liittää sitä. Älä poista sitä. Nimet annetaan suhteessa omaan verkkotunnukseesi, kuten useimmat DNS-palvelut haluavat: shop, @ tai _quickshop.shop. Jos palveluntarjoajasi vaatii koko nimen, esimerkiksi _quickshop.shop.example.com, käytä harmaata nimeä, joka näkyy paneelissa jokaisen tietueen alla.",
    },
    {
      type: "note",
      text: "Cloudflaressa CNAME- tai A-tietueella on oltava ”DNS only” (harmaa pilvi), ei koskaan ”Proxied” (oranssi pilvi). Oranssi pilvi piilottaa quickshopin osoitteen, joten ”Tarkista DNS” ei mene läpi eikä verkkotunnus saa HTTPS-varmennetta. Paneeli kirjoittaa ”DNS only” jokaisen sellaisen tietueen kohdalle, jossa on proxy-kytkin.",
    },
    {
      type: "note",
      text: `Aliverkkotunnus on yksinkertaisin. Useimmilla palveluntarjoajilla päätunnuksella ei voi olla CNAME-tietuetta, joten se käyttää A-tietuetta. ALIAS, ANAME tai CNAME flattening päätunnuksessa, osoittamassa osoitteeseen ${PROXY_HOST}, toimivat myös. Kauppa voi käyttää omaa verkkotunnustasi (example.com) tai yhtä sen aliverkkotunnusta (shop.example.com), ei syvempää kuten a.shop.example.com.`,
    },
    { type: "heading", text: "Kuinka kauan se kestää" },
    {
      type: "p",
      text: "Useimmat palveluntarjoajat julkaisevat uudet tietueet muutamassa minuutissa, jotkut muutamassa tunnissa, ja harvoin kestää jopa 48 tuntia. ”Tarkista DNS” tarkistaa tietueet joka kerralla uudelleen, joten jos testi ei vielä mene läpi, napsauta sitä myöhemmin. Muutettu tietue voi pysyä välimuistissa niin kauan kuin sen vanha TTL oli, siksi käyttöönoton ajaksi auttaa 300 sekunnin TTL.",
    },
    { type: "heading", text: "Paketit ja tiimi" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Oma verkkotunnus toimii jokaisessa paketissa."
        : "Oma verkkotunnus kuuluu Pro- ja Network-paketteihin. Jos kaupan omistaja palaa Free-pakettiin, verkkotunnus lakkaa avaamasta kauppaa, mutta se pysyy tallessa ja toimii taas heti, kun omistajalla on Pro tai Network.",
    },
    { type: "p", text: "Vain kaupan omistaja voi lisätä, liittää, tarkistaa tai poistaa verkkotunnuksen. Kirjautuminen, paneeli ja oikeudelliset asiakirjat avautuvat aina quickshopin omalla osoitteella." },
    { type: "heading", text: "Verkkotunnuksen poistaminen" },
    { type: "p", text: "Napsauta ”Poista” kohdassa ”Asetukset”. Kauppa lakkaa heti toimimasta tällä verkkotunnuksella; poista sen jälkeen tietueet DNS-palveluntarjoajaltasi." },
    { type: "heading", text: "Ongelmanratkaisu" },
    {
      type: "table",
      columns: ["Mitä näet", "Ratkaisu"],
      rows: [
        ["”Not pointing to quickshop yet: No CNAME record / No A record”", "Tietue puuttuu tai sitä ei ole vielä julkaistu. Tarkista sen nimi ja odota muutama minuutti."],
        ["”Cloudflaren välityspalvelun kautta”", "Tietueella on ”Proxied” (oranssi pilvi). Muokkaa sitä Cloudflaressa ja aseta ”Proxy status” arvoon ”DNS only” (harmaa pilvi)."],
        ["”Osoittaa muualle”", "CNAME- tai A-tietueella on eri arvo. Vaihda se paneelin arvoon."],
        ["”Toinen tietue on tiellä”", "Ylimääräinen A-tietue tai AAAA-tietue (IPv6) osoittaa muualle, joten osa kävijöistä ei pääse kauppaan. Poista viestissä mainittu tietue."],
        ["”Omistajuuden TXT-tietuetta ei ole vielä löytynyt”", "Luo TXT-tietue paneelin nimellä ja arvolla ja odota sitten muutama minuutti."],
        ["”Omistajuuden TXT-tietueessa on toinen arvo”", "Kopioi arvo paneelista uudelleen, ilman lainausmerkkejä ja välilyöntejä."],
        [
          "”Tämä verkkotunnus on yhdistetty toiseen quickshop-kauppaan”",
          "Joku lisäsi sen aiemmin. Jos verkkotunnus on sinun, lisää näytetty TXT-tietue, poista kaikki muut samannimiset quickshop-verify=-TXT-tietueet, odota muutama minuutti ja lisää verkkotunnus uudelleen: se siirtyy sinun kauppaasi.",
        ],
        ["”Päätunnuksia ei vielä tueta”", "Käytä aliverkkotunnusta, esimerkiksi shop.example.com."],
        [
          "Varmenteen tai tietosuojan varoitus selaimessa",
          "Odota minuutti ja päivitä sivu; varmenne myönnetään ensimmäisellä käynnillä. Jos varoitus ei katoa, napsauta ”Tarkista DNS”: verkkotunnuksen tilan on oltava ”Live”.",
        ],
        ["Tavallinen ”Ei löytynyt” -sivu verkkotunnuksessa", "Verkkotunnuksen tila ei ole ”Live”: sitä ei ole vielä vahvistettu, kauppa ei ole vielä auki tai omistajalla ei ole Pro- tai Network-pakettia."],
      ],
    },
  ],
};

export const DOCS_FI = [
  {
    section: "Aloitus",
    slug: "introduction",
    title: "Johdanto",
    summary: "Mikä quickshop on ja miten myynti toimii.",
    blocks: [
      {
        type: "p",
        text: "quickshopilla myyt tavaroita pelipalvelimellasi - arvoja, avaimia, varustepaketteja ja kaikkea muuta - ja ne toimitetaan automaattisesti heti, kun pelaaja on maksanut. Tällä hetkellä tuettuja ovat Minecraft Java Edition -palvelimet Spigotilla ja Paperilla versiosta 1.8.8 alkaen, Folia versiosta 1.20.1 alkaen sekä BungeeCord-, Waterfall- ja Velocity-verkot. Lisää pelejä tulee myöhemmin. Lisätietoja artikkelissa [Tuetut alustat](#platforms).",
      },
      {
        type: "p",
        text: "Kokonaisuudessa on kolme osaa. Paneelissa luot kauppoja, tuotteita ja maksuja. Kaupan sivulla pelaajat ostavat. Palvelimellasi oleva quickshop-plugin vastaanottaa maksetut tilaukset ja suorittaa niiden komennot konsolissa.",
      },
      {
        type: "p",
        text: "Rahat jäävät sinulle. Maksut syntyvät omalle Stripe-tilillesi, quickshop ei koskaan pidä saldoasi, ja Stripe maksaa varat pankkitilillesi tavallisen aikataulunsa mukaan. Aloita ilmaiseksi ja siirry Pro- tai Network-pakettiin, kun alempi provisio tai useampi kauppa tulee tarpeeseen.",
      },
      {
        type: "note",
        text: "Tarvitset Discord-tilin kirjautumista varten, Stripe-tilin, joka voi vastaanottaa maksuja maassasi, sekä Minecraft-palvelimen, jolle voit asentaa plugineja. Paneeli on saatavilla myös suomeksi; painikkeiden nimet ovat tässä lainausmerkeissä.",
      },
      {
        type: "p",
        text: "Oletko vasta aloittamassa? Lue järjestyksessä [Perusta kauppa](#create-a-shop), [Yhdistä Stripe](#connect-stripe) ja [Tarkistuslista ennen avaamista](#go-live). [Ongelmanratkaisu](#troubleshooting) kokoaa yleisimmät viestit ja neuvoo, mitä niille tehdä.",
      },
    ],
  },
  {
    section: "Aloitus",
    slug: "create-a-shop",
    title: "Perusta kauppa",
    summary: "Ensimmäinen kauppasi avautuu minuutissa.",
    blocks: [
      { type: "p", text: "Kirjaudu Discordilla, avaa paneeli ja napsauta ”Uusi kauppa”. Ohjattu toiminto kysyy viittä asiaa ja näyttää vieressä kaupan esikatselun reaaliajassa:" },
      {
        type: "table",
        columns: ["Vaihe", "Mitä valita"],
        rows: [
          ["”Name”", `Kaupan otsikossa näkyvä nimi, enintään ${MAX_SHOP_NAME} merkkiä.`],
          ["”Peli”", "Minecraft. Lisää pelejä tulee myöhemmin."],
          ["”Valuutta”", "Valuutta, jolla pelaajat maksavat. Sillä asetat tuotteiden hinnat ja sillä Stripe veloittaa. Katso [Valuutat ja kielet](#currencies-languages)."],
          [
            "”Kieli”",
            "Kaupan, ostoskorin, viestien ja Stripe-maksun kieli. Aluksi se on selaimesi kieli, ja valuutan kuten PLN tai JPY valinta ehdottaa sopivaa kieltä, kunnes valitset sen itse.",
          ],
          ["”Yhteenveto”", "Tarkista kaikki ja napsauta ”Luo kauppa”. ”Muokkaa” palaa mihin tahansa vaiheeseen."],
        ],
      },
      { type: "p", text: "Nimen, valuutan ja kielen voit vaihtaa myöhemmin kaupan kohdassa ”Asetukset”." },
      { type: "heading", text: "Perustamisen jälkeen" },
      {
        type: "p",
        text: "Päädyt kaupan sivulle. Siinä näkyvät kokonaistuotto, myyntikaavio, tuotto viimeiseltä 24 tunnilta, 7 ja 30 päivältä sekä ”Hallinnoi”-ruudukko: ”Tuotteet”, ”Pelitilat”, ”Alennuskoodit”, ”Lahjakoodit”, ”Tilaukset”, ”Tiimi”, ”MOTD” ja ”Asetukset”. ”Muokkaa” avaa asetukset ja ”Näytä” avaa kaupan sivun uudessa välilehdessä.",
      },
      {
        type: "note",
        text: "Uusi kauppa ei ole vielä auki. Sen sivu vastaa ”not found”, ja maksu hylätään, kunnes asennat teeman. Sinne ohjaa banneri ”Valitse teema”. Katso [Tarkistuslista ennen avaamista](#go-live).",
      },
      { type: "heading", text: "Kuinka monta kauppaa" },
      {
        type: "p",
        text: `Freessä on ${SHOP_LIMIT} oma kauppa, Prossa enintään ${PRO_LIMITS.shops}, ja Networkissa paketti ei rajoita määrää, kohtuullisen käytön puitteissa. Muiden sinulle jakamia kauppoja ei lasketa mukaan. Yleensä perustetaan yksi kauppa palvelinta tai verkkoa kohti. Jo olemassa olevat kauppasi toimivat edelleen, kun siirryt pienempään pakettiin; et vain voi avata uutta.`,
      },
      {
        type: "p",
        text: "Jos quickshop pyytää hyväksymään ajantasaiset asiakirjat, lue mainitut asiakirjat, merkitse ruutu ja jatka. Selaaminen, tietojen vienti ja tilin poistaminen eivät koskaan vaadi sitä.",
      },
    ],
  },
  {
    section: "Aloitus",
    slug: "connect-stripe",
    title: "Yhdistä Stripe",
    summary: "Ota maksut käyttöön ennen kuin aloitat myynnin.",
    blocks: [
      {
        type: "p",
        text: "Avaa paneelin valikosta ”Lompakko” ja napsauta ”Yhdistä Stripe”. Stripe pyytää omilla sivuillaan yrityksen ja pankkitilin tiedot ja palauttaa sinut sitten takaisin. Ilman tätä et voi myydä mitään, koska maksut menevät suoraan omalle tilillesi.",
      },
      {
        type: "table",
        columns: ["Tila", "Mitä se tarkoittaa"],
        rows: [
          ["”Ei yhdistetty”", "Sinulla ei ole vielä Stripe-tiliä. Napsauta ”Yhdistä Stripe”."],
          ["”Käyttöönotto kesken”", "Stripe tarvitsee vielä tietoja. Napsauta ”Viimeistele Stripen käyttöönotto”; sivu näyttää, montako kohtaa Stripe odottaa."],
          [
            "”Tarkistuksessa”",
            "Tiedot on lähetetty ja Stripe tarkistaa ne. Yleensä se kestää enintään päivän, eikä sinun tarvitse tehdä mitään. Testitilassa oleva tili voi jäädä tähän, kunnes vaihdat sen tuotantotilaan.",
          ],
          ["”Yhdistetty”", "Voit myydä. Sivu näyttää maasi ja maksujen valuutan."],
        ],
      },
      {
        type: "p",
        text: "Tilan alla oleva luettelo seuraa kohtia ”Yrityksen tiedot lähetetty”, ”Korttimaksut käytössä” ja ”Tilitykset pankkiisi käytössä”. ”Stripe-hallintapaneeli” avaa Stripe-tilisi, jossa näet maksut, hyvitykset, riidat ja tilitykset. Yhdistämisen jälkeen alla oleva kytkin ”LASKUT OSTAJILLE” ottaa käyttöön Stripe-laskut myynnillesi (katso [Laskut ja kuitit](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop ei koskaan näe korttitietoja eikä Stripen API-avaimia. Yksi Stripe-tili palvelee kaikkia kauppojasi. Kaupat, joita vain autat hoitamaan tiimin jäsenenä, ottavat maksut vastaan niiden omistajan Stripe-tilille, eivät sinun.",
      },
    ],
  },
  {
    section: "Aloitus",
    slug: "go-live",
    title: "Tarkistuslista ennen avaamista",
    summary: "Kaikki, mitä kauppa tarvitsee ennen kuin pelaajat alkavat ostaa.",
    blocks: [
      {
        type: "steps",
        items: [
          "”Lompakko”-sivulla Stripen tila on ”Yhdistetty”.",
          "Kaupalla on teema. Avaa ”Teemat”, valitse teema ja asenna se kauppaan - juuri se avaa kaupan.",
          "Vähintään yksi tuote on olemassa, siinä on komennot ja ”Näytä kaupassa” on päällä.",
          "Plugin on asennettu, kaupan tunnus ja API-avain ovat sen asetuksissa, ja /quickshop test vastaa ”Connected to the API successfully.”",
          "Kaupan ”Asetukset” näyttää ”Plugin yhdistetty” kohdassa ”PALVELIMESI YHDISTÄMINEN”.",
          "Tee koetoimitus: luo yksi lahjakoodi, lunasta se kaupan sivulla omalla nimimerkilläsi ja katso, kuinka komennot suoritetaan. Se ei maksa mitään, ja ”Tilaukset”-listassa se näkyy ilmaisena tilauksena.",
        ],
      },
      {
        type: "p",
        text: "Jaa sitten kaupan sivun ”Näytä”-painikkeen linkki: https://quickshop.kotelek.dev/shop/<kauppasi tunnus>. Linkkien esikatselut Discordissa ja muualla näyttävät logosi ja kauppasi nimen.",
      },
    ],
  },

  {
    section: "Kauppasi",
    slug: "shop-settings",
    title: "Kaupan asetukset",
    summary: "Jokainen vaihtoehto sivulla ”Asetukset”.",
    blocks: [
      {
        type: "p",
        text: "Avaa kauppa ja napsauta ”Asetukset” (tai ”Muokkaa”). Muutokset kertyvät näytön alareunan palkkiin: ”Tallenna muutokset” (tai Ctrl+S / Cmd+S) tallentaa ne, ”Hylkää” hylkää ne, ja jos poistut sivulta tallentamattomin muutoksin, sinulta kysytään varmistus.",
      },
      {
        type: "table",
        columns: ["Asetus", "Mitä se tekee", "Rajat"],
        rows: [
          ["”Kaupan nimi”", "Näkyy kaupan otsikossa ja linkkien esikatselussa.", `Enintään ${MAX_SHOP_NAME} merkkiä.`],
          ["”Logo”", "Näkyy kaupan otsikossa ja linkkien esikatselussa.", "PNG, JPG, WEBP tai GIF, enintään 2 Mt."],
          ["”Valuutta”", "Valuutta, jolla pelaajat maksavat. Uuden tallentaminen muuntaa kaikkien tuotteiden hinnat, lisätietoja alla.", `Yksi ${CURRENCIES.length} tuetusta valuutasta.`],
          [
            "”Kaupan kieli”",
            "Tällä kielellä pelaajat näkevät kaupan, ostoskorin ja Stripe-maksun. Tuotteiden nimet ja kuvaukset pysyvät sellaisina kuin ne kirjoitat.",
            `Yksi ${LOCALES.length} tuetusta kielestä.`,
          ],
          [
            "”Verkon osoite”",
            "Julkinen osoite, johon pelaajat liittyvät, esimerkiksi play.example.net. Kauppa näyttää silloin paikalla olevien pelaajien määrän ja ”Kopioi IP” -painikkeen. Jätä tyhjäksi, jos haluat piilottaa molemmat.",
            `Enintään ${MAX_NETWORK_ADDRESS} merkkiä.`,
          ],
        ],
      },
      { type: "heading", text: "Valuutan vaihtaminen" },
      {
        type: "p",
        text: "Uuden valuutan tallentaminen vaatii vahvistuksen, ja sen jälkeen kaikkien tuotteiden hinnat ja alkuperäiset (yliviivatut) hinnat lasketaan uudelleen tämän päivän kurssilla pyöristettynä senttiin (JPY:llä täyteen jeniin). Pelaajat näkevät uudet hinnat heti. Vanhat tilaukset säilyttävät valuuttansa. Prosenttipohjaisiin alennuskoodeihin ei tarvita muutoksia. Myös vaihtoehtojen hinnat, kiinteät kampanjahinnat, kiinteän summan koodit, ostoskorin vähimmäissummat ja kuukausitavoite muunnetaan.",
      },
      {
        type: "note",
        text: "Jos tämän päivän kurssia ei voi hakea, mitään ei tallenneta ja paneeli näyttää ”Today's exchange rate could not be loaded, so nothing was changed.” Yritä uudelleen muutaman minuutin kuluttua.",
      },
      { type: "heading", text: "Teema" },
      {
        type: "p",
        text: "”TEEMA”-paneeli näyttää asennetun teeman. Jos teemassa on useampi värivalikoima, omistaja voi vaihtaa sitä tässä, ja kauppa käyttää uusia värejä heti. ”Vaihda teema” avaa teemakaupan ja ”Mukauta ulkoasua” avaa kaupan Look-sivun. Katso [Teemat](#themes) ja [Look](#look).",
      },
      { type: "heading", text: "Palvelimen yhdistäminen" },
      {
        type: "p",
        text: "Tämä osio opastaa pluginin käyttöönotossa: ”Luo avain tälle kaupalle”, ”Kopioi tunnus”, molempien arvojen liittäminen pluginin asetuksiin ja komento /quickshop test. Alla oleva tila vaihtuu, kun plugin yhdistää quickshopiin. Katso [Pluginin asennus](#install-plugin).",
      },
      { type: "heading", text: "Kaupan poistaminen" },
      {
        type: "p",
        text: "Vain omistaja näkee kohdan ”VAARA-ALUE”. ”Poista kauppa” poistaa kaupan pysyvästi tuotteineen, palvelinmuotoineen, alennuskoodeineen, lahjakoodeineen, tilauksineen ja ladattuine kuvineen. Jos haluat säilyttää tilaushistorian, käytä ensin ”Pyydä tietosi” -toimintoa ”Tili”-sivulla. Poisto hylätään, kun:",
      },
      {
        type: "list",
        items: [
          "tilauksella on avoin riita Stripessä - odota, että Stripe sulkee sen;",
          "viimeisten 120 päivän tilaus, maksettu tai ilmainen, ei ole toimitettu eikä hyvitetty - toimita se ensin, merkitse se toimitetuksi tai hyvitä raha;",
          "Stripe-maksu tässä kaupassa on vielä auki tai odottaa viivästettyä maksua, esimerkiksi pankkisiirtoa - odota, että se maksetaan tai vanhenee (maksut vanhenevat noin 30 minuutissa).",
        ],
      },
    ],
  },
  {
    section: "Kauppasi",
    slug: "currencies-languages",
    title: "Valuutat ja kielet",
    summary: "Millä pelaajat maksavat ja millä kielellä he lukevat.",
    blocks: [
      { type: "heading", text: "Valuutat" },
      {
        type: "p",
        text: `Kaupalla on yksi valuutta: ${CURRENCY_LIST}. Pelaajat maksavat aina sillä - kaupassa ei ole valuuttakytkintä. Jos se poikkeaa tilitysvaluutastasi, Stripe muuntaa sen.`,
      },
      {
        type: "p",
        text: "Jokaisen maksullisen tilauksen on alennuskoodien jälkeen oltava vähintään Stripen kyseisen valuutan vähimmäismäärä. Ostoskori näyttää vähimmäismäärän, kunnes summa ylittää sen, ja maksu vastaa ”Tilauksen vähimmäisarvo on ...” määrän kera. Ilmaisella tilauksella (100 % koodi tai lahjakoodi) ei ole vähimmäismäärää. Yhden tuotteen hinta mahtuu taulukon rajoihin.",
      },
      {
        type: "table",
        columns: ["Valuutta", "Pienin maksullinen tilaus", "Yhden tuotteen hinta"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY:llä ei ole osayksiköitä: hinnat ovat täysinä jeneinä.",
          "Jos saat Stripe-tilitykset toisessa valuutassa, Stripe muuntaa summan, ja sen on myös täytettävä kyseisen valuutan vähimmäismäärä (esimerkiksi 2.00 PLN tai 15.00 CZK). Liian pieni summa saa viestin ”Tämä tilaus on pienempi kuin pienin maksu, jonka kauppa voi ottaa vastaan. Lisää tuotteita.” Hinnoittelu tilitysvaluutassa välttää tämän.",
        ],
      },
      { type: "heading", text: "Kielet" },
      { type: "p", text: `Kauppa puhuu ”Asetukset”-sivulla asetettua kieltä: ${LANGUAGE_LIST}. Pelaajat eivät voi vaihtaa sitä.` },
      {
        type: "p",
        text: "Käännetään: painikkeet, ostoskori, viestit ja virheet sekä Stripe-maksusivu (ukrainan kielellä Stripe valitsee kielen itse). Ei käännetä: kaikki, minkä kirjoitat itse (kaupan nimi, tuotteet, palvelinmuodot, MOTD), vahvistussähköpostit ja linkkien esikatselut. Oikeudelliset asiakirjat ovat olemassa englanniksi ja puolaksi; muut kielet linkittävät englanninkieliseen versioon.",
      },
    ],
  },
  {
    section: "Kauppasi",
    slug: "team",
    title: "Kutsu ihmisiä kauppaan",
    summary: "Anna tiimisi hallita kauppaa jakamatta kirjautumistunnuksia.",
    blocks: [
      {
        type: "p",
        text: `Avaa kauppa ja napsauta ”Tiimi” (kaupan valikossa tai ”Hallinnoi”-ruudukossa) kutsuaksesi jonkun avuksi. Kutsut sähköpostiosoitteella tai Discord-käyttäjänimellä - sillä @-merkkisellä, jolla kirjaudutaan, ei näyttönimellä. Tiimipaikat määräytyvät kaupan omistajan paketin mukaan: Freessä ei yhtään, Prossa enintään ${PRO_LIMITS.teamMembers} henkilöä kauppaa kohden ja Networkissa ${NETWORK_LIMITS.teamMembers}, odottavat kutsut mukaan lukien. Tiimissä jo olevat pysyvät tiimissä, vaikka siirryt pienempään pakettiin.`,
      },
      {
        type: "steps",
        items: [
          "Avaa kauppa ja sitten ”Tiimi”.",
          "Kirjoita sähköpostiosoite tai Discord-käyttäjänimi ja napsauta ”Kutsu”.",
          "Kutsuttu saa sähköpostin, jossa on linkki. Jos osoitetta ei ole, jolle sähköpostin voisi lähettää, linkki kopioituu leikepöydällesi ja lähetät sen itse. ”Odottavat kutsut” näyttää jokaisen linkin kopiointipainikkeineen.",
          "Henkilö kirjautuu Discordilla ja hyväksyy kutsun. Kauppa ilmestyy silloin hänen paneeliinsa merkinnällä ”Jaettu kanssasi”.",
        ],
      },
      {
        type: "p",
        text: "Kutsu toimii vain sille henkilölle, jolle se osoitetaan: sähköpostikutsu sellaiselle Discord-tilille, jolla on tämä sähköpostiosoite, nimikutsu tilille, jolla on tämä Discord-käyttäjänimi. Se on voimassa 7 päivää, kunnes se käytetään tai peruutetaan. Voit lähettää enintään 20 kutsua tunnissa.",
      },
      {
        type: "p",
        text: "Prossa jokainen tiimissä hallitsee koko kauppaa: tuotteita, palvelinmuotoja, alennuskoodeja, lahjakoodeja, MOTD:tä, tilauksia ja hyvityksiä. Networkissa annat jokaiselle henkilölle roolin, joka määrää, mitä hän saa tehdä, esimerkiksi tukihenkilöille, jotka hoitavat tilauksia ja toimituksia mutta eivät tuotteita. Tiimin jäsenen luoma API-avain toimii myös tässä kaupassa, joten hän voi käynnistää pluginin omalla palvelimellaan.",
      },
      {
        type: "note",
        text: "Vain sinä, omistaja, voit poistaa kaupan, vaihtaa sen teeman, värivalikoiman tai Lookin, merkitä tilauksia käsin toimitetuiksi sekä kutsua ja poistaa ihmisiä - pakettisi, muut kauppasi ja Stripe-tilityksesi pysyvät sinun. Kun poistat jonkun ”Tiimi”-sivulla, hänen pääsynsä, hänen tähän kauppaan tekemät API-avaimensa mukaan lukien, päättyy heti. Tiimin jäsen voi myös itse poistua kaupasta.",
      },
      { type: "heading", text: "Kun kutsu hylätään" },
      {
        type: "table",
        columns: ["Viesti", "Mitä tehdä"],
        rows: [
          ["”This invitation was sent to ...”", "Henkilö on kirjautunut toiselle Discord-tilille. Hänen pitää kirjautua kutsutulle tilille."],
          ["”Sign out and sign in with Discord again ...”", "quickshop ei voinut lukea hänen nykyistä Discord-käyttäjänimeään. Uusi kirjautuminen päivittää sen."],
          ["”Useampi tili vastaa tätä Discord-käyttäjänimeä”", "Kutsu henkilö sähköpostiosoitteella."],
          ["”Tämä kutsu ei ole enää voimassa”", "Kutsu on vanhentunut, käytetty tai peruutettu. Lähetä uusi."],
        ],
      },
    ],
  },
  {
    section: "Kauppasi",
    slug: "motd",
    title: "Päivän viesti (MOTD)",
    summary: "Uutiset ja linkit kaupan yläreunassa.",
    blocks: [
      {
        type: "p",
        text: "Avaa kauppa ja napsauta ”MOTD”. Ota käyttöön ”Näytä kaupassani”, täytä tarvittavat kentät ja tallenna (Ctrl+S / Cmd+S). Esikatselu näyttää viestin tietokoneella ja puhelimella. Mitään ei näytetä, kun kytkin on pois päältä tai kaikki kentät ovat tyhjiä.",
      },
      {
        type: "table",
        columns: ["Kenttä", "Mikä se on", "Raja"],
        rows: [
          ["”Korostus”", "Lyhyt rivi bannerissa sävyllä: ”Info”, ”Onnistui”, ”Varoitus” tai ”Vaara”.", `${MOTD_LIMITS.highlight} merkkiä`],
          ["”Otsikko”", "Yksirivinen otsikko.", `${MOTD_LIMITS.title} merkkiä`],
          [
            "”VIESTI”",
            "Pääteksti. Tukee muotoja **lihavointi**, *kursivointi*, [nimike](https://example.com) ja rivinvaihdot; kaikki muu näytetään tavallisena tekstinä.",
            `${MOTD_LIMITS.body} merkkiä`,
          ],
          ["”HUOMAUTUS”", "Pienempi huomautus, esimerkiksi huoltokatkon ajat. Tukee lihavointia, kursivointia ja linkkejä.", `${MOTD_LIMITS.notice} merkkiä`],
          ["”Linkit”", "Painikkeet, esimerkiksi Discord tai Säännöt.", `Enintään ${MOTD_LIMITS.links}, nimikkeet enintään ${MOTD_LIMITS.linkLabel} merkkiä`],
        ],
      },
      { type: "note", text: "Vain https://-linkit hyväksytään, ilman käyttäjänimeä ja salasanaa osoitteessa. Se, missä kohtaa sivua MOTD näkyy, riippuu teemasta." },
    ],
  },

  {
    section: "Myynti",
    slug: "add-products",
    title: "Lisää tuotteita",
    summary: "Luo tavarat, jotka pelaajat voivat ostaa.",
    blocks: [
      { type: "p", text: `Avaa kaupassa ”Tuotteet” ja napsauta ”Lisää tuote”. Tuote tarvitsee nimen, hinnan ja yleensä komennot, jotka toimittavat sen. Free näyttää kaupassa enintään ${FREE_LIMITS.activeProductsPerShop} tuotetta ja Pro enintään ${PRO_LIMITS.activeProductsPerShop}; Networkissa paketti ei rajoita määrää. Piilotettuja tuotteita ei lasketa.` },
      {
        type: "table",
        columns: ["Kenttä", "Mitä se tekee", "Rajat"],
        rows: [
          ["”Name”", "Tämän pelaaja näkee, esim. ”VIP-arvo”.", `Pakollinen, enintään ${PRODUCT_LIMITS.name} merkkiä.`],
          ["”Kuvaus”", "Näkyy nimen alla kaupassa. Rivinvaihdot säilyvät.", `Valinnainen, enintään ${PRODUCT_LIMITS.description} merkkiä.`],
          ["”Tuotteen kuva”", "Näkyy tuotteen vieressä kaupan sivulla.", "Valinnainen. PNG, JPG, WEBP tai GIF, enintään 2 Mt."],
          [
            "”Palvelimen pelitila”",
            "Näkyy, kun kaupalla on palvelinmuotoja. Tilaukset menevät tämän muodon palvelimelle. Oletus on ”Ei tiettyä pelitilaa, näkyy kohdassa Kaikki”.",
            "Katso [Palvelin- ja verkkomuodot](#server-modes).",
          ],
          ["”Komennot”", "Konsolikomennot, jotka toimittavat oston. Katso [Komennot ja muuttujat](#commands).", `Enintään ${PRODUCT_LIMITS.commands} komentoa, yhteensä ${PRODUCT_LIMITS.action} merkkiä.`],
          [
            "”Hinta”",
            "Yhden kappaleen hinta kaupan valuutassa. Erota sentit pisteellä, esim. 9.99; JPY hyväksyy täydet jenit. Lomake varoittaa, kun yksi kappale maksaa vähemmän kuin pienin maksullinen tilaus.",
            "Pienimmästä yksiköstä noin 100 000 Yhdysvaltain dollariin valuutassasi, katso [Valuutat ja kielet](#currencies-languages).",
          ],
          ["”Alkuperäinen hinta”", "Näkyy hinnan vieressä yliviivattuna, alennuksen yhteydessä.", "Valinnainen, oltava hintaa korkeampi."],
          [
            "”Enimmäismäärä tilausta kohti”",
            "Eniten kappaleita tätä tuotetta yhdessä tilauksessa. Kirjoita 1 arvoille, joita pelaaja tarvitsee vain kerran.",
            `Valinnainen, 1-${PRODUCT_LIMITS.maxPerOrder}. Tyhjä kenttä sallii 64.`,
          ],
          ["”Näytä kaupassa”", "Pois päältä piilottaa tuotteen: pelaajat eivät voi nähdä tai ostaa sitä, mutta sen lahjakoodit toimivat edelleen.", "Oletuksena päällä."],
        ],
      },
      { type: "p", text: "Tuotteen, jossa ei ole komentoja, voi myydä, mutta sen toimitus ei tee palvelimella mitään - käytä tätä vain asioihin, jotka toimitat itse." },
      { type: "heading", text: "Tuotteiden hallinta" },
      {
        type: "list",
        items: [
          "”Tuotteet”-sivu näyttää jokaisen tuotteen hintoineen, alennushintoineen, ensimmäisine komentoineen ja merkintöineen ”Piilotettu” ja ”Max” (tilauskohtainen raja). Haku löytää tuotteet nimen tai komennon mukaan.",
          "”Muokkaa” avaa lomakkeen. ”Monista” lomakkeen yläreunassa avaa kopion täytetyin kentin ja nimeen lisätyllä tekstillä ” (kopio)”; kopio syntyy vasta tallennettaessa.",
          "Hinnan muutos tulee heti kauppaan. Pelaaja, jolla on tuote jo ostoskorissa, maksaa uuden hinnan Stripe-sivulla.",
          "Tuotteen piilottaminen tai poistaminen poistaa sen heti myynnistä. Pelaaja, jolla se on ostoskorissa, näkee viestin ”Ei enää saatavilla, poistettu ostoskoristasi: ...” ja voi maksaa loput.",
          "Tuotteen poistaminen poistaa myös sen lahjakoodit. Tehdyt tilaukset säilyvät, ja toimittamattomat toimitetaan edelleen niillä komennoilla, joilla ne ostettiin.",
        ],
      },
    ],
  },
  {
    section: "Myynti",
    slug: "import",
    title: "Tuonti Tebexistä tai CraftingStoresta",
    summary: "Siirrä kategoriat ja paketit muutamassa minuutissa.",
    blocks: [
      {
        type: "p",
        text: "Siirrytkö Tebexistä tai CraftingStoresta? Avaa kaupassa ”Tuotteet” ja napsauta ”Tuo”. quickshop lukee luettelosi avaimellasi, näyttää löytämänsä ja kopioi valitut paketit kauppaan piilotettuina tuotteina.",
      },
      {
        type: "steps",
        items: [
          "Valitse Tebex tai CraftingStore ja liitä avain. Tebexissä se on ”Public token” tekijäpaneelissa kohdassa ”Developers”, ”API keys”. CraftingStoressa se on yhden palvelimesi token paneelin kohdassa ”Servers”.",
          "Napsauta ”Lataa pakkaukset”. Luettelo näyttää jokaisen paketin nimen, hinnan, kuvauksen ja kuvan kategorioittain ryhmiteltynä sekä sen, mitä quickshop ei voi kopioida.",
          "Valitse haluamasi paketit ja napsauta ”Tuo”. Paketit, joilla on sama nimi kuin kaupassa jo olevalla tuotteella, on alussa jätetty valitsematta.",
          "Seuraava sivu näyttää, mitä kukin tuote vielä tarvitsee. Avaa jokainen, lisää komennot, tarkista hinta ja ota ”Näytä kaupassa” käyttöön.",
        ],
      },
      { type: "heading", text: "Mitä kopioidaan" },
      {
        type: "table",
        columns: ["Vanhassa kaupassa", "quickshopissa"],
        rows: [
          ["Paketin nimi", `Tuotteen nimi, enintään ${PRODUCT_LIMITS.name} merkkiä.`],
          ["Hinta", "Sama luku. Sitä ei muunneta, jos vanha kauppa käytti toista valuuttaa, joten tarkista se."],
          ["Kuvaus", `Pelkkä teksti ilman muotoilua (rivinvaihdot ja luettelomerkit säilyvät), enintään ${PRODUCT_LIMITS.description} merkkiä.`],
          ["Kuva", "Kopioidaan quickshopiin, kun Tebex tai CraftingStore isännöi sitä itse ja se on PNG, JPG, WEBP tai GIF enintään 2 Mt."],
          [
            "Kategoria",
            "Palvelinmuoto samalla nimellä (enintään 40 merkkiä) ja ilman sisäistä osoitetta, joten sen voi toimittaa mikä tahansa palvelin. Alakategoriasta tulee muoto ”Kategoria / Alakategoria”, ja samanniminen olemassa oleva muoto käytetään uudelleen. Kaupalla voi olla enintään 30 muotoa; tuotteet tämän rajan yli tulevat ilman muotoa. Poista tämä valinta, jos haluat tuoda ilman muotoja.",
          ],
          ["Poistettu määrä (Tebex)", "Tilauskohtainen raja 1."],
        ],
      },
      { type: "heading", text: "Mitä täydennät käsin" },
      {
        type: "list",
        items: [
          "Komennot. Tebex ja CraftingStore eivät luovuta pakettien komentoja muille sovelluksille, joten jokainen tuote tulee ilman niitä. Katso [Komennot ja muuttujat](#commands); ostajan nimimerkki on {player}.",
          "Tilaukset. quickshop myy kertaostoksia, joten pelkästään tilauksena saatavia Tebex-paketteja ei tuoda; molemmilla tavoilla myytävät paketit tulevat kertaostoksina.",
          "Ilmaisia paketteja, paketteja ilman hintaa ja kauppasi rajojen ulkopuolisia hintoja ei tuoda. Jaa ilmaiset tavarat lahjakoodilla tai 100 % alennuskoodilla.",
          "Vaihtoehtoja, muuttujia, pelaajakohtaisia rajoja, kampanjoita ja alennuksia ei kopioida.",
          "Muualla isännöityjä kuvia ei kopioida. Lataa ne tuotelomakkeessa.",
          "Tebexin dynaamisten kategorioiden paketit, joita Tebex ei näytä muille sovelluksille.",
        ],
      },
      {
        type: "note",
        text: `Avainta käytetään vain tähän tuontiin. quickshop ei tallenna eikä kirjaa sitä eikä muuta mitään vanhassa kaupassasi. Tuodut tuotteet ovat piilossa, kunnes otat ”Näytä kaupassa” käyttöön, joten pelaajat eivät koskaan näe tuotetta ilman komentoja. Enintään ${MAX_IMPORT_PACKAGES} pakettia yhtä tuontia kohti.`,
      },
    ],
  },
  {
    section: "Myynti",
    slug: "commands",
    title: "Komennot ja muuttujat",
    summary: "Mitä palvelimella suoritetaan, kun tilaus toimitetaan.",
    blocks: [
      {
        type: "p",
        text: `Tuotteella on enintään ${PRODUCT_LIMITS.commands} konsolikomentoa. Ne suoritetaan ylhäältä alas palvelimen konsolissa, kerran jokaista ostettua kappaletta kohti: kolmen lippuavaimen ostoskori suorittaa avaimen komennon 3 kertaa. Jätä alussa oleva vinoviiva pois - editori merkitsee sen ja ehdottaa sen poistamista.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Muuttujat" },
      { type: "p", text: "Kirjoita komentoon { tai avaa ”Muuttujat” lisätäksesi muuttujan. Jokaisen komennon alla editori näyttää, miten se suoritetaan esimerkkiarvoilla." },
      {
        type: "table",
        columns: ["Muuttuja", "Korvautuu arvolla", "Esimerkki"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_FI[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} täytetään palvelimesi pluginissa; myös {{player}} ja %player% toimivat. Muut täyttää quickshop tilausta tehtäessä, joten ne toimivat pluginin jokaisen version kanssa. {price} on kahdella desimaalilla (JPY:llä ei desimaaleja). Kaikki muu aaltosulkeissa lähetetään täsmälleen sellaisena kuin sen kirjoitat, ja editori varoittaa siitä.",
      },
      { type: "heading", text: "Mallit" },
      {
        type: "p",
        text: "Mallit (”Valmiit komennot”) lisäävät valmiin komennon, jossa on valittuna osa, jonka yleensä vaihdat, joten riittää aloittaa kirjoittaminen. Ne vaativat palvelimellesi viereen merkityn pluginin. Nimet ovat samat kuin paneelissa.",
      },
      {
        type: "table",
        columns: ["Malli", "Plugin", "Komento"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Editorin pikanäppäimet" },
      {
        type: "list",
        items: [
          "Enter lisää uuden komennon alle ja jakaa rivin kohdistimen kohdalta. Backspace tyhjässä komennossa poistaa sen.",
          "Alt+ylänuoli ja Alt+alanuoli siirtävät komentoa; nuolipainikkeet tekevät saman.",
          "Usean rivin liittäminen luo yhden komennon riviä kohti.",
          "Ctrl+Enter tai Cmd+Enter tallentaa tuotteen.",
          "Tabulaattorit ja muut ohjausmerkit hylätään.",
        ],
      },
      { type: "note", text: "Komennot kopioidaan jokaiseen tilaukseen sen tekohetkellä. Tuotteen myöhempi muokkaus ei muuta tilauksia, jotka odottavat jo toimitusta." },
    ],
  },
  {
    section: "Myynti",
    slug: "promo-codes",
    title: "Alennuskoodit",
    summary: "Anna alennuksia koodeilla.",
    blocks: [
      { type: "p", text: "Avaa kaupassa ”Alennuskoodit”. Täytä ”Koodi”, ”Alennus %” ja halutessasi ”Maks. käyttö” ja luo sitten koodi. Se toimii kaupassa heti." },
      {
        type: "table",
        columns: ["Kenttä", "Säännöt"],
        rows: [
          ["”Koodi”", `Enintään ${MAX_CODE_LENGTH} merkkiä, ei välilyöntejä, yksilöllinen kaupassa. Tallennetaan isoin kirjaimin; pelaajat voivat kirjoittaa sen millä kirjainkoolla tahansa.`],
          ["”Alennus %”", "Kokonaisluku 1-100."],
          ["”Maks. käyttö”", `Tyhjä tarkoittaa ei rajaa, muuten 1-${MAX_USES}. Käyttö lasketaan, kun koodilla alkava maksu käynnistyy, ja se palautuu, jos maksu vanhenee maksamatta.`],
        ],
      },
      {
        type: "p",
        text: "Jokaisella koodilla on tila ”Aktiivinen” tai ”Käytetty loppuun” sekä käyttöpalkki. ”Muokkaa” muuttaa alennusta ja käyttörajaa; poistaminen poistaa koodin käytöstä heti. Koodilla voi olla päättymispäivä; jos sitä ei ole, poista koodi, kun kampanja päättyy.",
      },
      { type: "heading", text: "Maksussa" },
      {
        type: "list",
        items: [
          "Pelaajat kirjoittavat koodin ostoskorin kenttään ”Alennuskoodi (valinnainen)”. Alennus näkyy Stripe-maksusivulla.",
          "Prosentti vähennetään jokaisesta ostoskorin tuotteesta, kappalekohtaisesti pyöristettynä. Pro- ja Network-paketeissa koodi voi myös vähentää kiinteän summan tai koskea vain tiettyjä tuotteita tai kategorioita.",
          "100 % koodi tekee tilauksesta ilmaisen: se ohittaa Stripen, sillä ei ole vähimmäismäärää ja se menee suoraan toimitukseen.",
          "Muissa tapauksissa alennuksen jälkeisen summan on silti yllettävä valuuttasi pienimpään maksulliseen tilaukseen.",
        ],
      },
      { type: "heading", text: "Koodit, joilla on käyttöraja" },
      {
        type: "p",
        text: "Kun pelaaja aloittaa maksun koodilla, yksi käyttökerta varataan hänelle noin 30 minuutiksi, joten koodia ei koskaan käytetä useammin kuin raja sallii. Hylätty maksu palauttaa käyttökerran, kun Stripe vanhentaa sen. Rajatulla koodilla yksi ostaja, tunnistettuna verkko-osoitteesta, voi aloittaa yhden maksun tällä koodilla puolta tuntia kohti (kaksi koodeilla, joilla on vähintään 20 käyttökertaa), maksettu tai ei; seuraava yritys näkee viestin ”Sinulla on jo avoin maksu tällä koodilla. Viimeistele se tai yritä myöhemmin uudelleen.” Rajatun koodin maksuissa tarjotaan vain heti vahvistuvia maksutapoja, ei siirtoja eikä kuponkeja, jotka selviävät usean päivän kuluessa.",
      },
      { type: "note", text: "Siksi 1 käyttökerran koodi voi näyttää käytetyltä enintään puoli tuntia, kun joku istuu Stripe-sivulla eikä maksa." },
    ],
  },
  {
    section: "Myynti",
    slug: "vouchers",
    title: "Lahjakoodit",
    summary: "Kertakäyttökoodit, jotka antavat tuotteen ilmaiseksi.",
    blocks: [
      { type: "p", text: "Lahjakoodi on kertakäyttökoodi, joka antaa yhden kappaleen tuotetta ilmaiseksi. Hyödyllinen kilpailuissa, tapahtumissa ja pelaajien auttamisessa." },
      {
        type: "steps",
        items: [
          "Avaa kaupassa ”Lahjakoodit”. Kaupalla on oltava vähintään yksi tuote.",
          "Valitse ”Tuote” ja ”Kuinka monta”, enintään 50 kerralla, ja napsauta ”Luo”.",
          "Kopioi koodi tai kaikki uudet koodit kerralla ja jaa ne. Koodit näyttävät tältä: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Pelaajat lunastavat ne kauppasi sivulla: ”Lunasta lahjakoodi”, sitten koodi ja pelinimi. Maksua ei tarvita. quickshop tallentaa ilmaisen tilauksen, ja plugin toimittaa sen kuten minkä tahansa muun suorittamalla tuotteen komennot kerran.",
      },
      {
        type: "list",
        items: [
          "Jokainen koodi toimii kerran. Luettelo näyttää ”Valmis” tai ”Lunastettu” ja kuka lunasti; suodata arvoilla ”Kaikki”, ”Ei lunastettu” tai ”Lunastettu”.",
          "Lahjakoodit toimivat myös piilotetuille tuotteille, joten palkinnot voivat jäädä kaupan ulkopuolelle.",
          "Lahjakoodin poistaminen poistaa sen käytöstä heti. Tuotteen poistaminen poistaa sen lahjakoodit.",
          "Kaupan on oltava auki (se tarvitsee teeman), jotta lahjakoodeja voi lunastaa.",
        ],
      },
    ],
  },
  {
    section: "Myynti",
    slug: "storefront",
    title: "Kauppasi sivu",
    summary: "Mitä pelaajat näkevät ja tekevät kaupassa.",
    blocks: [
      {
        type: "p",
        text: `Kauppasi toimii osoitteessa /shop/<kauppasi tunnus>${DOMAINS ? " ja voi toimia myös omalla verkkotunnuksellasi (katso [Oma verkkotunnus](#custom-domain))" : ""}. Asettelu riippuu teemasta. Osiot ovat tunnuslause, palvelimen osoite pelaajamäärineen, MOTD, tuotteet (palvelinmuotojen navigoinnilla, jos käytät niitä) ja parhaat ostajat.`,
      },
      { type: "heading", text: "Ostaminen" },
      {
        type: "steps",
        items: [
          "Pelaaja lisää tuotteita ostoskoriin. + -painike pysähtyy kyseisen tuotteen tilauskohtaiseen rajaan.",
          "Ostoskorissa hän kirjoittaa pelinimensä ja, jos hänellä on, alennuskoodin ja napsauttaa sitten ”Kassalle”.",
          "Hän maksaa Stripe-maksusivulla kauppasi kielellä ja valuutalla [maksutavoilla](#payment-methods), jotka Stripe hänelle tarjoaa.",
          "Kauppaan palattuaan hän näkee ”Maksu tehty. Tuotteet toimitetaan peliin, kun maksu on vahvistettu.” Tilaus tallentuu, kun Stripe vahvistaa maksun, vaikka pelaaja sulkisi välilehden, ja quickshop lähettää ostajalle vahvistussähköpostin, jossa on linkki Stripe-kuittiin (ja laskuun, kun ”LASKUT OSTAJILLE” on päällä).",
          "Plugin toimittaa oston palvelimellasi, yleensä muutamassa sekunnissa. Katso [Miten toimitus toimii](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Nimimerkissä on oltava 3-16 kirjainta, numeroa tai alaviivaa - kuten Java Editionin nimissä. Kauppa tarkistaa sen ennen maksua tai lahjakoodin lunastusta kaupan kielellä; Bedrock-nimet, joissa on välilyöntejä tai alussa piste, hylätään.",
          "Kunnes ostoskorin summa ylittää valuuttasi pienimmän maksullisen tilauksen, maksuikkuna kertoo siitä.",
          "Yksi tilaus voi sisältää enintään 20 eri tuotetta ja enintään 64 kappaletta kutakin.",
          "Ostoskori tallennetaan pelaajan selaimeen, joten se säilyy, kun sivu ladataan uudelleen.",
          "Kun käytät palvelinmuotoja, yhdessä ostoskorissa voi olla tuotteita muodoista, joilla on eri palvelinosoitteet. Tilaus jaetaan silloin osiin, yksi kullekin palvelimelle, ja kunkin palvelimen plugin toimittaa vain oman osansa, joten aseta serverInternalIp jokaiselle backendille.",
          "Maksut, jotka vahvistuvat usean päivän kuluessa, esimerkiksi suoraveloitukset, toimitetaan, kun Stripe vahvistaa ne.",
        ],
      },
      { type: "heading", text: "Parhaat ostajat" },
      {
        type: "p",
        text: "”Top-ostajat”-osio näyttää viisi pelaajaa, jotka ovat käyttäneet kaupassa eniten, skineineen ja kaupan valuutan summineen. Hyvitettyjä tilauksia ja tilauksia, jotka on maksettu valuutalla, jota kauppa ei enää käytä, ei lasketa. Se, näkyykö osio, riippuu teemasta.",
      },
      { type: "heading", text: "Pieni präntti" },
      {
        type: "p",
        text: "Jokaisen kaupan alatunnisteessa on lause ”quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” (englanniksi, Mojangin vaatimassa sanamuodossa) sekä linkit käyttöehtoihin, tietosuojakäytäntöön ja evästekäytäntöön. Maksupainikkeen vieressä pelaaja saa tietää, että hän ostaa sinulta, kaupan omistajalta, ja quickshop hoitaa maksun.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Myynti",
    slug: "themes",
    title: "Teemat",
    summary: "Vaihda kauppasi ulkoasu.",
    blocks: [
      {
        type: "p",
        text: "Avaa paneelin valikosta ”Teemat” selataksesi teemakauppaa. Hae nimellä, tekijällä, kuvauksella tai tunnisteella, suodata arvoilla ”Kaikki”, ”Ilmaiset”, ”Premium”, ”Käytössä” tai tunnisteella ja lajittele arvoilla ”Suositellut”, ”Nimi A-Ö” tai ”Uusin versio”.",
      },
      {
        type: "p",
        text: "Avaa teema nähdäksesi kuvakaappaukset, reaaliaikaisen esikatselun ja vierekkäisvertailun (”Vertaa vierekkäin”). Valitse kohdassa ”ASENNA KAUPPAAN” kauppa ja, jos teemassa on, värivalikoima, ja vahvista sitten. Kauppa muuttuu heti; tuotteet, tilaukset ja asetukset pysyvät ennallaan.",
      },
      {
        type: "list",
        items: [
          "Ensimmäisen teeman asennus avaa uuden kaupan pelaajille.",
          "Vain kaupan omistaja voi asentaa teeman tai vaihtaa värivalikoiman. Tiimin jäsenet voivat katsoa esikatselua mutta eivät asentaa.",
          `Värivalikoima on eri värisarja samalle asettelulle. Teemalla on oletusvalikoima ja enintään ${MAX_PALETTES} lisävalikoimaa. Vaihdat valikoimia milloin tahansa kaupan kohdassa ”Asetukset”.`,
          "Teema, jossa on merkintä ”Poistettu käytöstä”, toimii edelleen siellä, missä se on asennettu, mutta kun vaihdat toiseen, siihen ei voi palata.",
        ],
      },
      { type: "heading", text: "Premium-teemat" },
      {
        type: "p",
        text: "Teemat, jotka teemakaupassa on merkitty ”Premium”, nykyisin Forge, Nebula, Obsidian, Prism ja Realm, kuuluvat kaupan omistajan tilin Pro- ja Network-paketteihin, maksettuihin tai myönnettyihin.",
      },
      {
        type: "list",
        items: [
          "Free-tilit voivat avata ne, katsoa reaaliaikaisen esikatselun ja vertailla, mutta eivät asentaa niitä.",
          "Mikään paketti ei salli premium-teeman käyttöä lähtökohtana kohdassa ”Suunnittele oma”, eikä tällaisesta teemasta aloitettua luonnosta voi lähettää.",
          "Look toimii premium-teemoilla samoin kuin muillakin.",
          "Kun omistajan maksettu paketti päättyy, hänen kauppansa säilyttävät premium-teeman mutta näyttävät oletusulkoasun, kunnes omistajalla on taas Pro tai Network.",
          "Sama tapahtuu, kun myönnetty Pro tai Network päättyy.",
        ],
      },
      { type: "note", text: "Kauppa, jonka teeman tekijä on poistanut, toimii myös edelleen oletusulkoasulla. Toisen teeman voit asentaa milloin tahansa." },
    ],
  },
  {
    section: "Myynti",
    slug: "look",
    title: "Ulkoasu (Look)",
    summary: "Sovita kauppa itsellesi millä tahansa teemalla.",
    blocks: [
      {
        type: "p",
        text: "Avaa kaupan valikosta ”Ulkoasu” tai kaupan kohdasta ”Asetukset” ”Mukauta ulkoasua”. Look muuttaa vain tätä yhtä kauppaa teeman päällä, ilman oman teeman rakentamista, ja toimii jokaisen teeman kanssa, myös premium-teemojen, jokaisessa paketissa. Sitä voi muuttaa vain kaupan omistaja; tiimin jäsenet näkevät sen vain luettavana.",
      },
      {
        type: "list",
        items: [
          "”Värit”: teeman värivalikoimat sekä omat korostus- ja tehostevärisi. Korostuksen kohdalla näkyy, kuinka luettava se on sivun taustaa vasten.",
          "”Typografia”: tekstin ja otsikoiden fontit.",
          "”Ylätunniste”: otsikon tyyli, kiinnitetty otsikko ja tervetuloosion tyyli.",
          "”Tuotteet”: asettelu, sarakkeiden määrä, korttien tyyli, tuotekortti ja hintamerkki.",
          "”Navigointi ja painikkeet”: kategorianavigointi, painikkeiden tyyli ja muoto.",
          "”Osiot”: kaupan osioiden järjestys.",
          "”Alatunniste ja liike”: alatunnisteen tyyli ja sisääntuloanimaatiot.",
        ],
      },
      {
        type: "p",
        text: "Asetusten vieressä oleva esikatselu on oikea kauppasi omine tuotteineen, tietokoneella tai puhelimella. Muutokset näkyvät siinä heti, ja pelaajat näkevät ne vasta, kun napsautat ”Tallenna” (Ctrl+S). Asetuksen kohdalla ”Teeman oletus” palauttaa teeman arvon; ”Palauta kaikki” tyhjentää kaikki muutokset. Poistuessasi tallentamattomin muutoksin sinulta kysytään varmistus.",
      },
      { type: "note", text: "Look säilyy värivalikoiman vaihdon ja teeman päivityksen jälkeen. Se koskee teemaa, jota kauppa juuri käyttää, joten teeman vaihdon jälkeen käy Lookissa uudelleen." },
    ],
  },
  {
    section: "Myynti",
    slug: "theme-editor",
    title: "Suunnittele oma teema",
    summary: "Rakenna teema ja lähetä se teemakauppaan.",
    blocks: [
      {
        type: "p",
        text: "Napsauta teemakaupassa ”Suunnittele oma”. Luonnokset näet vain sinä, eivätkä ne koskaan muuta toimivaa kauppaa; niitä voi olla enintään 20. Aloita ”Tyhjä”-pohjasta tai ilmaisesta teemasta. Premium-teemat eivät voi olla lähtökohtana missään paketissa, eikä tällaisesta teemasta aloitettua luonnosta voi lähettää.",
      },
      {
        type: "p",
        text: "Editori ryhmittelee kaikki asetukset: ”Tiedot” (nimi, slug, kuvaus, versio, tunnisteet), ”Värit”, ”Paletit”, ”Typografia”, ”Asettelu” (otsikko, tervetuloosio, tuotteiden asettelu ja sarakkeet, osioiden järjestys), ”Komponentit” (painikkeet, kentät, kortit, pyöristykset, liike), ”Responsiivisuus” ja ”Oma CSS”. Vieressä oleva esikatselu käyttää esimerkkituotteita tietokoneen, tabletin ja puhelimen leveyksillä. Muutokset tallentuvat itsestään, Ctrl+S / Cmd+S tallentaa heti, ja ”Palauta pohjaan” palaa teemaan, josta luonnos aloitettiin.",
      },
      { type: "heading", text: "Oman CSS:n säännöt" },
      {
        type: "list",
        items: [
          "Jokainen valitsin alkaa .qs-store-luokalla ja käyttää kaupan omia luokkia. Ei id-tunnuksia, ei *-merkkiä eikä !important.",
          "Kiellettyä: url(), @import, @font-face, position fixed tai sticky, content lainausmerkeissä ja kaikki muu, mikä lataa tiedostoja.",
          "@media on ainoa @-sääntö, enintään 4 kyselyä yhdessä säännössä. @-sääntöjä ei voi sisäkkäistää.",
          "Enintään 64 kt CSS:ää. Virheet luetellaan editorin alla yhdessä korjausohjeen kanssa.",
        ],
      },
      { type: "heading", text: "Miten pääset teemakauppaan" },
      {
        type: "p",
        text: "Luonnosta ei voi asentaa suoraan kauppaan. Yhdistä GitHub (”Yhdistä GitHub”) ja valitse sitten ”Lähetä tarkistettavaksi”: quickshop avaa pull requestin julkiseen quickshop-themes-repositorioon GitHub-nimelläsi. Teema käy läpi tilat ”Lähetetty”, ”Tarkistuksessa”, ”Hyväksytty” ja ”Julkaistu”; hylkäys tulee huomautuksen kera ja avaa luonnoksen muokattavaksi. Julkaisun jälkeen se on ilmainen teema kaupassa, jonka kuka tahansa, myös sinä, voi asentaa. ”Päivitä tila” kohdassa ”Omat lähetykseni” tarkistaa pull requestin; sen sulkeminen GitHubissa peruu lähetyksen.",
      },
      {
        type: "p",
        text: "Poistaaksesi teeman poista se luonnoksista tai käytä ”Pyydä poistoa” kohdassa ”Omat lähetykseni”. Julkaistu teema katoaa teemakaupasta heti ja poistetaan ylläpitäjän vahvistuksen jälkeen; kaupat, jotka sitä käyttävät, siirtyvät oletusulkoasuun.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Tuetut alustat",
    summary: "Millä palvelimilla, välityspalvelimilla ja versioilla plugin toimii.",
    blocks: [
      {
        type: "p",
        text: "Yksi pluginin JAR-tiedosto tukee kaikkia tuettuja alustoja. Se on rakennettu Java 8:lle, joten se latautuu sekä vanhoilla että uusilla palvelimilla; vain Velocity-osa vaatii Java 17:n. Tuettu on vain Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Alusta", "Versiot", "Minne se asennetaan"],
        rows: [
          ["Spigot ja Paper sekä niiden forkit", "Minecraft 1.8.8 ja uudemmat", "Jokaiselle palvelimelle, joka toimittaa tilauksia."],
          ["Folia", "1.20.1 ja uudemmat", "Jokaiselle palvelimelle, joka toimittaa tilauksia. Plugin tunnistaa Folian itse ja käyttää sen scheduler-ajastimia."],
          ["Velocity", "Rakennettu Velocity 3.4 API:lle, Java 17", "Valinnaisesti välityspalvelimelle tuotteille, joiden komennot ovat välityspalvelimen komentoja. Taustapalvelimet tarvitsevat silti pluginin."],
          ["BungeeCord ja Waterfall", "Ei pluginia välityspalvelimelle", "Ei välityspalvelimelle. Asenna se jokaiselle taustapalvelimelle."],
        ],
      },
      {
        type: "p",
        text: "Kauppa hyväksyy vain Java Editionin nimimerkit: 3-16 kirjainta, numeroa tai alaviivaa. Nimet, joissa on välilyöntejä tai alussa piste, joita Bedrock-pelaajilla usein on, hylätään.",
      },
      { type: "heading", text: "BungeeCord- ja Waterfall-verkot" },
      {
        type: "steps",
        items: [
          "Jätä välityspalvelin ennalleen. BungeeCordille tai Waterfallille ei ole pluginin versiota.",
          "Pudota sama JAR-tiedosto jokaisen taustapalvelimen plugins-kansioon, jonka halutaan toimittavan tilauksia, samalla shopId:llä ja API-avaimella jokaisella.",
          "Lisää kaupassa jokaiselle taustapalvelimelle palvelinmuoto sen sisäisellä osoitteella ja aseta jokaisella taustapalvelimella serverInternalIp tähän osoitteeseen.",
          "Anna jokaiselle tuotteelle muoto, jotta jokainen tilaus suoritetaan omalla taustapalvelimellaan. Katso [Palvelin- ja verkkomuodot](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Komennot suoritetaan aina taustapalvelimen konsolissa. Palkinto kaikille verkon palvelimille vaatii komennon, joka toimii taustapalvelimelta, esimerkiksi LuckPermsin komennon, kun LuckPerms jakaa tiedot taustapalvelintesi kesken.",
      },
      { type: "heading", text: "Velocity-verkot" },
      {
        type: "p",
        text: "Asenna plugin jokaiselle taustapalvelimelle kuten yllä. Saman JAR-tiedoston voi pudottaa myös Velocity-välityspalvelimelle tuotteille, joiden komennot ovat välityspalvelimen komentoja, ja antaa välityspalvelimelle oman muodon. Katso [Pluginin asennus](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Pluginin asennus",
    summary: "Yhdistä palvelimesi quickshopiin.",
    blocks: [
      {
        type: "p",
        text: "Plugin toimii palvelimellasi, kysyy säännöllisesti quickshopilta maksettuja tilauksia ja suorittaa niiden komennot. Yksi JAR-tiedosto toimii Spigotilla, Paperilla ja niiden forkeilla Minecraft 1.8.8:sta alkaen, Foliassa versiosta 1.20.1 alkaen sekä Velocity-välityspalvelimella (rakennettu Velocity 3.4 API:lle, Java 17). BungeeCordilla ja Waterfallilla asenna se taustapalvelimille, ei välityspalvelimelle (katso [Tuetut alustat](#platforms)). Voit ladata sen kaupan sivun ”Lataa”-painikkeella tai pluginin GitHub-julkaisuista.",
      },
      {
        type: "steps",
        items: [
          "Pudota JAR-tiedosto palvelimen plugins-kansioon ja käynnistä palvelin kerran, jotta se luo tiedoston plugins/quickshop/config.yml.",
          "Luo API-avain: ”Luo avain tälle kaupalle” kaupan ”Asetukset”-sivulla (toimii vain tälle kaupalle) tai ”Uusi avain” ”Tili”-sivulla (toimii jokaiselle kaupalle, jonka omistat tai autat hoitamaan). Kopioi se heti - se näytetään vain kerran.",
          "Kopioi kaupan tunnus ”Kopioi tunnus” -painikkeella samalla ”Asetukset”-sivulla.",
          "Liitä molemmat tiedostoon config.yml arvoina shopId ja apiKey.",
          "Kirjoita /quickshop reload tai käynnistä palvelin uudelleen.",
          "Kirjoita /quickshop test. Vastaus ”Connected to the API successfully.” tarkoittaa, että kaikki on valmista.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<kopioitu avain>'" },
      {
        type: "p",
        text: "/quickshop test vaatii oikeuden quickshop.test, joka operaattoreilla on oletuksena, ja toimii myös konsolista. ”Couldn't connect. Check your shopId and apiKey.” tarkoittaa, että quickshop hylkäsi tämän parin: avain on väärä tai poistettu, kaupan tunnuksessa on kirjoitusvirhe tai avain kuuluu toiselle kaupalle. Sama viesti tulee, kun quickshop vastaa virheellä, joten jos molemmat ovat oikein, yritä uudelleen hieman myöhemmin. Yli 20 testiä minuutissa yhdelle kaupalle tuottaa viestin ”quickshop is rate limiting this shop right now.” ja tiedon siitä, kuinka kauan odottaa.",
      },
      {
        type: "p",
        text: "”Asetukset” ja ”Tili”-sivu näyttävät, milloin plugin viimeksi otti yhteyden quickshopiin: ”Plugin connected, last seen ...”, ”Last contact ...” (yli vuorokausi sitten, joten palvelin on luultavasti sammutettu) tai ”Mikään plugin ei ole vielä yhdistänyt”. Avain, jossa lukee ”Ei koskaan käytetty”, ei ole koskaan tavoittanut quickshopia.",
      },
      {
        type: "note",
        text: "Pidä API-avain salassa. quickshop säilyttää vain sen sormenjäljen, siksi koko avain näkyy vain kerran. Jos kadotat sen, poista se ”Tili”-sivulla ja luo uusi.",
      },
      { type: "heading", text: "Velocity-välityspalvelimella" },
      {
        type: "p",
        text: "Sama JAR-tiedosto toimii myös välityspalvelimella tuotteille, joiden komennot ovat välityspalvelimen komentoja, esimerkiksi lpv user {player} parent add vip LuckPermsille Velocityssä. Taustapalvelimet toimittavat edelleen omat tilauksensa JAR-tiedostolla omassa plugins-kansiossaan.",
      },
      {
        type: "steps",
        items: [
          "Pudota JAR-tiedosto välityspalvelimen plugins-kansioon ja käynnistä välityspalvelin kerran, jotta se luo tiedoston plugins/quickshop/config.yml.",
          "Täytä shopId ja apiKey samoin. Välityspalvelin voi käyttää samaa avainta kuin taustapalvelimet.",
          "Kirjoita /quickshopv reload ja sitten /quickshopv test.",
        ],
      },
      { type: "p", text: "Välityspalvelin suorittaa jokaisen komennon omassa konsolissaan. Kun tilauksia toimittavat myös taustapalvelimet, anna välityspalvelimelle oma palvelinmuoto, katso [Palvelin- ja verkkomuodot](#server-modes)." },
      {
        type: "note",
        text: "Foliassa mitään ei tarvitse asettaa erikseen: plugin tunnistaa Folian itse ja käyttää sen aluescheduler-ajastimia. Folia suorittaa jokaisen konsolikomennon globaalissa alueessa, joten tuotteen komennon, joka muuttaa jotain pelaajalla, on itse tuettava Foliaa.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Pluginin asetukset",
    summary: "Jokainen config.yml-asetus ja jokainen komento.",
    blocks: [
      {
        type: "p",
        text: "Asetukset ovat tiedostossa plugins/quickshop/config.yml. Puuttuvat tai väärin kirjoitetut avaimet palaavat oletusarvoihin käynnistyksessä ja komennon /quickshop reload jälkeen, joka ottaa myös uuden tarkistusvälin heti käyttöön. Velocityssä plugin ei koskaan ylikirjoita tiedostoa config.yml, joten kommenttisi säilyvät: puuttuva tai virheellinen avain kirjataan lokiin käynnistyksessä ja komennon /quickshopv reload jälkeen, ja plugin käyttää oletusarvoa.",
      },
      {
        type: "table",
        columns: ["Avain", "Mitä se tekee", "Oletus"],
        rows: [
          ["shopId", "Kauppa, jonka tilauksia tämä palvelin toimittaa. Kopioi se kaupan ”Asetukset”-sivulta.", "tyhjä"],
          ["apiKey", "Tämän kaupan API-avain. Kunnes jompikumpi on tyhjä, plugin ei kysy mitään.", "tyhjä"],
          [
            "serverInternalIp",
            "Vain verkoissa: tämän palvelimen muodon sisäinen osoite, täsmälleen sama kuin muodossa, esim. 10.0.0.5:25565, tai proxy Velocity-välityspalvelimella, joka toimittaa tilauksia. Yksittäisellä palvelimella jätä tyhjäksi.",
            "tyhjä",
          ],
          ["checkIntervalSeconds", "Kuinka usein uusia tilauksia kysytään, sekunteina.", "5, vähintään 3"],
          [
            "deliverToOfflinePlayers",
            "true toimittaa myös silloin, kun ostaja on offline; false pitää tilauksen, kunnes ostaja on online: Spigotilla, Paperilla ja Foliassa tällä palvelimella, Velocityssä millä tahansa verkon palvelimella. Katso [Miten toimitus toimii](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true ilmoittaa ostoksesta kaikille, Velocityssä jokaiselle verkon pelaajalle; false ilmoittaa vain ostajalle, ja jos tämä on offline, ei kenellekään.", "true"],
          ["boughtMessage", "Ostoksen yhteydessä lähetettävät rivit. %player% on ostaja ja %item% on tuote. Tyhjä lista ei lähetä mitään.", "viesti 4 rivillä"],
          ["debug", "Lisää yksityiskohtia palvelimen lokiin.", "false"],
          ["update-check.enabled", "Etsii GitHubista uudempaa pluginin julkaisua. Tulokset menevät vain konsoliin.", "true"],
          ["update-check.interval-hours", "Tuntien väli tarkistusten välillä; 0 tarkistaa vain käynnistyksessä.", "24, välillä 1-720"],
          ["update-check.download", "Lataa lisäksi ja tarkistaa uudemman JAR-tiedoston kansioon plugins/quickshop/updates/. Vaihdat sen itse.", "false"],
        ],
      },
      { type: "heading", text: "Komennot" },
      {
        type: "table",
        columns: ["Komento", "Mitä se tekee", "Oikeus"],
        rows: [
          ["/quickshop help", "Luettelee komennot. /qs on lyhyempi alias komennolle /quickshop.", "ei ole"],
          ["/quickshop test", "Tarkistaa, muodostavatko shopId ja apiKey kelvollisen parin.", "quickshop.test (operaattorit)"],
          ["/quickshop reload", "Lataa config.yml-tiedoston uudelleen.", "quickshop.reload (operaattorit)"],
          ["/quickshopv help, test, reload", "Samat komennot Velocity-välityspalvelimella, jotta ne eivät koskaan peitä komentoa /quickshop taustapalvelimilla. /qsv on lyhyempi alias.", "samat oikeudet"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin antaa molemmat oikeudet. Velocityssä ei ole operaattoreita, joten anna ne siellä oikeuksia hallinnoivalla pluginilla, esimerkiksi LuckPermsilla; välityspalvelimen konsoli voi aina suorittaa nämä komennot. Plugin ottaa aina yhteyden osoitteeseen https://quickshop.kotelek.dev; asetettavaa osoitetta ei ole. Vanha apiBaseUrl-avain ohitetaan, ja Spigot, Paper ja Folia poistavat sen lisäksi asetuksista.",
      },
      { type: "heading", text: "Päivitykset" },
      {
        type: "p",
        text: "Kun update-check.enabled on päällä, plugin kysyy GitHubista quickshop-pluginin uusinta julkaisua, ohittaen esijulkaisut, ja kirjoittaa konsoliin vain, kun uudempi on olemassa. Mikään ei muutu itsestään.",
      },
      {
        type: "p",
        text: "Asetuksella update-check.download: true plugin lataa lisäksi uuden JAR-tiedoston kansioon plugins/quickshop/updates/ ja tarkistaa sen: SHA-256-tarkistussumma, jonka GitHub julkaisee julkaisulle (ohitetaan, jos julkaisulla ei ole sitä), koko ja se, onko se oikea plugin-tiedosto. Se ei koskaan korvaa käynnissä olevaa JAR-tiedostoa. Päivittääksesi pysäytä palvelin, vaihda JAR-tiedosto plugins-kansiossa ja käynnistä palvelin uudelleen.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Miten toimitus toimii",
    summary: "Mitä tapahtuu oston jälkeen.",
    blocks: [
      {
        type: "p",
        text: "Kun Stripe vahvistaa maksun, quickshop tallentaa tilauksen komentoineen. Muutaman sekunnin välein (checkIntervalSeconds) plugin kysyy toimittamattomia tilauksia, ottaa jokaisen haltuunsa (quickshop merkitsee sen heti toimitetuksi, joten mikään toinen palvelin ei ota sitä) ja suorittaa sitten sen komennot konsolissa. Maksettu tilaus päätyy yleensä peliin muutamassa sekunnissa.",
      },
      {
        type: "list",
        items: [
          "Palvelin sammutettu oston hetkellä: tilaus odottaa quickshopissa ja toimitetaan, kun plugin seuraavan kerran kysyy.",
          "Ostaja offline: oletuksena tilaus toimitetaan silti. Katso alla ”Kun ostaja on offline”.",
          "Jokaisen tuotteen jokainen komento suoritetaan kerran ostettua kappaletta kohti, järjestyksessä, enintään 50 komentoa palvelimen tickiä kohti. Komento, joka epäonnistuu, kirjataan lokiin, ja loput suoritetaan silti.",
          "Oston jälkeen plugin lähettää boughtMessage-viestin kaikille tai vain ostajalle.",
          "Velocity-välityspalvelimella tilaukset suoritetaan yksi kerrallaan välityspalvelimen konsolissa, ja komento, joka kestää yli 30 sekuntia, kirjataan lokiin ennen seuraavaa.",
          "Tilausta, jonka nimimerkki ei ole kelvollinen Minecraft-nimi, ei koskaan suoriteta, ja se jää toimittamatta; se kirjataan lokiin kerran.",
          "Hyvitettyjä tilauksia ei koskaan toimiteta. Tilaus, jolla on avoin riita, pidätetään, kunnes Stripe sulkee riidan.",
        ],
      },
      { type: "heading", text: "Kun ostaja on offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, oletusasetus, suorittaa komennot, vaikka ostaja ei ole online. Komento, joka vaatii pelaajan pelissä, esimerkiksi give, ei toimi, kun hän on offline, joten käytä komentoja, jotka toimivat offline-pelaajille, esimerkiksi LuckPermsin komentoja.",
          "Arvolla false plugin tarkistaa tämän ennen haltuunottoa: offline-ostajan tilaus pysyy quickshopissa tilassa ”Odottaa” ja tarkistetaan seuraavilla kyselyillä, ja se toimitetaan, kun plugin kohtaa sen ostajan ollessa online.",
          "Spigotilla, Paperilla ja Foliassa online tarkoittaa tällä palvelimella, joten verkossa ostajan on oltava taustapalvelimella, joka toimittaa tilauksen. Velocity-välityspalvelimella se tarkoittaa millä tahansa verkon palvelimella.",
          "Tämä asetus on kohtainen jokaiselle palvelimelle, sen tiedostossa config.yml, ja kattaa jokaisen tilauksen, jonka palvelin toimittaa. Sitä ei voi asettaa yksittäiselle tuotteelle.",
          "Jos ostaja poistuu haltuunoton ja komentojen suorituksen välillä, tilaus odottaa pluginin toimituspäiväkirjassa, vaikka paneeli näyttää jo ”Toimitettu”, ja se suoritetaan, kun hän palaa. Kun 256 tällaista tilausta täyttää päiväkirjan, vanhimmat toimitetaan silti konsolivaroituksen kera.",
        ],
      },
      { type: "heading", text: "Haltuunotto vain kerran" },
      {
        type: "p",
        text: "Jokaisella haltuunotolla on token, jonka plugin tallentaa tiedostoon plugins/quickshop/delivery-journal.json ennen kyselyä. Jos vastaus haltuunottoon katoaa matkalla, plugin ottaa tilauksen uudelleen haltuun samalla tokenilla. Jos palvelin kaatuu kesken tilauksen, plugin jatkaa viimeksi tallennetusta komennosta, eikä kaatumishetkellä ollutta komentoa suoriteta uudelleen: se näkyy palvelimen lokissa, joten voit tarkistaa sen ja suorittaa sen itse. Tilaus, jonka päiväkirja katoaa haltuunoton jälkeen, merkitään toimitetuksi mutta sitä ei suoriteta, siksi pidä plugins/quickshop levyllä, joka säilyy uudelleenkäynnistyksessä. Toinen palvelin tai haltuunotto ilman tokenia saa vastauksen, että tilaus on jo toimitettu. Älä muokkaa päiväkirjaa palvelimen ollessa käynnissä.",
      },
      {
        type: "note",
        text: "Plugin lukee tilaukset sivuittain, enintään 50 kappaletta ja enintään 512 KiB. Liian suuri tilaus yhdelle sivulle luetellaan ilman komentoja eikä sitä koskaan oteta haltuun: suorita sen komennot itse ja käytä sitten tilauksessa ”Merkitse toimitetuksi”. Sen jälkeiset tilaukset toimitetaan normaalisti.",
      },
      { type: "p", text: "Paneelin tilaussivu näyttää ”Toimitettu” kellonajan kanssa tai ”Ei toimitettu”, palvelimen, jolle tilaus ohjataan, ja täsmälleen ne komennot, jotka se sisältää." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Palvelin- ja verkkomuodot",
    summary: "Ohjaa tilaukset BungeeCord-, Waterfall- tai Velocity-verkossa.",
    blocks: [
      {
        type: "p",
        text: "Onko sinulla verkko, jossa on useita taustapalvelimia - SkyBlock, BedWars ja niin edelleen - BungeeCordin, Waterfallin tai Velocityn takana? Avaa kaupassa ”Pelitilat” (kaupan valikossa ”Pelitilat”) ja lisää muoto jokaiselle: logo, ”Pelitilan nimi” ja kyseisen taustapalvelimen ”Sisäinen osoite”.",
      },
      {
        type: "steps",
        items: [
          "Lisää yksi muoto taustapalvelinta kohti, kullekin sen sisäinen osoite, esimerkiksi 10.0.0.5:25565.",
          "Asenna plugin jokaiselle taustapalvelimelle samalla shopId:llä.",
          "Aseta kunkin palvelimen asetuksissa serverInternalIp kyseisen palvelimen osoitteeksi. Sen on täsmättävä muotoon täsmälleen - sama teksti, samat isot ja pienet kirjaimet, sama portti.",
          "Anna jokaiselle tuotteelle ”Palvelimen pelitila”.",
        ],
      },
      {
        type: "p",
        text: "Jokainen tilaus ohjataan sen tuotteiden muodon osoitteeseen, ja taustapalvelin suorittaa vain sille ohjatut tilaukset. Kaupassa pelaajat valitsevat muodon ja näkevät sen tuotteet; muotoja, joissa ei ole tuotteita, ei näytetä. Yhdessä ostoskorissa voi olla tuotteita useista muodoista; tilaus jaetaan silloin osiin, yksi kullekin palvelimelle.",
      },
      {
        type: "p",
        text: "Jos muoto vaihtuu maksun aikana, maksettu tilaus voi sisältää tuotteita useille palvelimille. quickshop jakaa sen silloin: jokainen palvelin saa vain omien tuotteidensa komennot erillisenä toimituksena, ja tilauksen tila on ”Toimitettu”, kun jokainen osa on toimitettu. Tilaussivu luettelee osat kohdassa ”TOIMITUKSET”. Tämä toimii pluginin jokaisen version kanssa.",
      },
      { type: "heading", text: "Toimitus Velocity-välityspalvelimella" },
      {
        type: "p",
        text: "Velocityssä plugin voi toimia myös itse välityspalvelimella tuotteille, joiden komennot ovat välityspalvelimen komentoja, esimerkiksi lpv user {player} parent add vip. Lisää välityspalvelimelle muoto sisäisellä osoitteella, esimerkiksi proxy, aseta välityspalvelimen config.yml-tiedostossa serverInternalIp: 'proxy' ja anna muoto jokaiselle tuotteelle. Ilman tätä välityspalvelin voi ottaa haltuun taustapalvelimelle tarkoitetun tilauksen, eikä komentoa kuten give ole välityspalvelimen konsolissa.",
      },
      {
        type: "p",
        text: "Välityspalvelin suorittaa vain oman muotonsa tilaukset ja tilaukset ilman muotoa, ja se katsoo ostajan olevan online, kun tämä on millä tahansa verkon palvelimella. Taustapalvelimet säilyttävät muotonsa kuten yllä.",
      },
      { type: "heading", text: "Säännöt, jotka kannattaa tietää" },
      {
        type: "list",
        items: [
          "Tuotteella, jolla ei ole muotoa (”Ei tiettyä pelitilaa, näkyy kohdassa Kaikki”), ei ole osoitetta. Sen tilaukset menevät taustapalvelimelle, joka ottaa ne ensimmäisenä haltuun. Verkossa anna jokaiselle tuotteelle muoto, ellei mikä tahansa palvelin voi toimittaa sitä.",
          "Taustapalvelin, jolla on tyhjä serverInternalIp, suorittaa jokaisen tilauksen, myös muille palvelimille ohjatut. Verkossa aseta se jokaiselle taustapalvelimelle.",
          "Muoto ilman sisäistä osoitetta toimii kuin ei muotoa: sen tilaukset toimittaa mikä tahansa palvelin. Käytä tätä ryhmitelläksesi tuotteita kaupassa ohjaamatta tilauksia.",
          "Muodon osoitteen vaihtaminen siirtää sen odottavat tilaukset uuteen osoitteeseen, ja paneeli kertoo, kuinka monta niitä oli. Tilaukset, jotka plugin on jo ottanut haltuun, jäävät sinne, missä ne suoritettiin. Aseta myös palvelimella serverInternalIp uuteen osoitteeseen. Jos toinen muoto käyttää edelleen vanhaa osoitetta, siirtyvät vain tilaukset, jotka koostuvat yksinomaan tämän muodon tuotteista.",
          "Muodon poistaminen siirtää sen tuotteet kohtaan ”Kaikki”, ilman muotoa.",
          "Enintään 30 muotoa kauppaa kohti, nimet enintään 40 merkkiä, osoitteet enintään 100.",
        ],
      },
      { type: "note", text: "Yksittäinen palvelin ei tarvitse tästä mitään - jätä ”Pelitilat” tyhjäksi ja serverInternalIp tyhjäksi, niin jokainen tilaus toimitetaan tälle yhdelle palvelimelle." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Pelaajamäärä reaaliajassa",
    summary: "Näytä, kuinka monta pelaajaa on online.",
    blocks: [
      {
        type: "p",
        text: "Aseta kaupan kohdassa ”Asetukset” ”Verkon osoite” - julkinen osoite, johon pelaajat liittyvät (verkossa välityspalvelimesi, esimerkiksi play.palvelimesi.fi). Kaupan sivu näyttää silloin, kuinka monta pelaajaa on online, ja ”Kopioi IP” -painikkeen. Jätä tyhjäksi, jos haluat piilottaa molemmat.",
      },
      {
        type: "p",
        text: "Luku tulee Minecraft-palvelinten julkisesta tilapalvelusta, se pidetään muistissa noin minuutin ja päivittyy itsestään, kun sivu on auki. Kun palvelin ei ole tavoitettavissa, luku piiloutuu ja vain osoite näkyy.",
      },
      { type: "note", text: "Tämä on julkinen osoite, ei palvelinmuodon sisäinen osoite." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "API-avaimet",
    summary: "Mitä avain voi tehdä ja mikä API pluginin takana on.",
    blocks: [
      {
        type: "table",
        columns: ["Avain", "Missä", "Toimii kohteelle"],
        rows: [
          ["Kaupan avain", "Kaupan ”Asetukset”, ”Luo avain tälle kaupalle”", "Vain tälle kaupalle."],
          ["Tilin avain", "”Tili”, ”API-avaimet”, ”Uusi avain”", "Jokaiselle kaupalle, jonka omistat tai autat hoitamaan, nyt ja tulevaisuudessa."],
        ],
      },
      {
        type: "list",
        items: [
          "Voit pitää enintään 10 avainta ja luoda enintään 10 tunnissa. Avain on 64 merkkiä; quickshop säilyttää vain sen sormenjäljen ja 8 ensimmäistä merkkiä, siksi koko avain näkyy vain kerran.",
          "”Tili”-sivu luettelee jokaisen avaimen laajuuksineen (”Kaikki kauppasi” tai ”Vain” ja kaupan nimi) ja viimeisimmän käyttöpäivän kanssa. Siellä poistettu avain lakkaa toimimasta heti.",
          "Avain voi vain luetella toimittamattomia tilauksia, ottaa ne haltuun, ilmoittaa epäonnistuneesta komennosta ja testata yhteyden. Se ei muuta tuotteita, ei tee hyvityksiä eikä näe tilityksiä.",
          "Pääsy tarkistetaan jokaisella kyselyllä: avain lakkaa toimimasta kaupalle, jonka jätät. Avaimet poistetaan tilin mukana ja kaupan avaimet kaupan mukana.",
        ],
      },
      { type: "heading", text: "Omille työkaluillesi" },
      { type: "p", text: "Plugin käyttää neljää rajapintaa, ja voit kutsua niitä myös itse. Lähetä avain otsakkeessa x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Mitä se tekee"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Tarkistaa avaimen ja kaupan tunnuksen. Vastaa kaupan nimellä."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Toimittamattomat, hyvittämättömät tilaukset ilman riitaa, vanhimmasta alkaen: id, product, nickname, server ja actions (komennot). Valinnaisesti limit (1-50), ip (vain tälle osoitteelle tarkoitetut tai osoitteettomat tilaukset sekä tämän palvelimen osa usealle palvelimelle menevissä tilauksissa) ja cursor (edellisen sivun next_cursor).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Ottaa tilauksen haltuun: JSON { shop_id, order_id, claim_token }. Vastaa claimed: true, 409 already_delivered, refunded, disputed tai oversized, 404 Order not found tai 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Tilaus, jonka tuotteet menevät usealle palvelimelle, luetellaan yhtenä kirjauksena palvelinta kohti tunnuksella <order id>~<part>; otat jokaisen haltuun kuin tavallisen tilauksen. Pelkän tilauksen tunnuksen haltuunotto hylätään koodilla 409.",
      },
      {
        type: "p",
        text: "Virheet: 400 puuttuvalle tai virheelliselle shop_id-, order_id- tai claim_token-arvolle, 401 Missing API key tai Invalid API key, 404 No shop with that id for this key sekä 429 otsakkeella Retry-After (sekunteina), kun kauppa kysyy liian usein: 20 testiä, 180 tilauslistaa ja 300 haltuunottoa minuutissa, yhteisesti kaikille kaupan palvelimille. Viimeisin käyttö ja viimeisin yhteys muuttuvat vain kyselyillä, jotka läpäisevät avaimen ja rajan tarkistuksen.",
      },
      { type: "heading", text: "Uudempien pluginien raportit" },
      { type: "p", text: "Uudemmat plugin-julkaisut voivat kertoa quickshopille hieman enemmän. Kaikki tämä on valinnaista: versiota 1.10.0 vanhemmat plugin-versiot eivät lähetä mitään siitä ja toimivat ennallaan. Tilauskysely voi lisätä nämä parametrit, jotka quickshop tallentaa enintään kerran minuutissa palvelinta kohti ja näyttää kaupan ”Palvelimet”-sivulla. Arvo, jota se ei pysty lukemaan, jätetään pois, ja kysely vastaa silti tavalliseen tapaan." },
      {
        type: "table",
        columns: ["Parametri", "Arvo"],
        rows: [
          ["players", "Paikalla olevat pelaajat, kokonaisluku enintään 100 000."],
          ["max_players", "Pelaajapaikat, kokonaisluku enintään 100 000. Jos players on suurempi, players jätetään pois."],
          ["platform", "Palvelinohjelmisto, esimerkiksi Paper 1.21.4: enintään 40 kirjainta, numeroa, välilyöntiä ja merkkejä . _ ( ) + / -"],
          ["version", "Pluginin versio: enintään 32 kirjainta, numeroa ja merkkejä . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail ilmoittaa, että tilauksen suorittaminen epäonnistui: JSON { shop_id, order_id, claim_token, error }, jossa order_id voi olla <order id>~<part>-kirjaus. Tilauksen tai sen osan haltuunoton tokenilla tilaus palaa virheen kanssa toimittamattomaksi, eikä sitä suoriteta uudelleen, ennen kuin myyjä yrittää toimitusta uudelleen tai merkitsee tilauksen toimitetuksi. Ilman tokenia tilaus, jota ei ole vielä otettu haltuun, jää odottamaan, joten plugin yrittää sitä uudelleen myöhemmällä kyselyllä. Myyjä näkee virheen tilauksen sivulla kohdassa ”VIIMEISIN VIRHE” ja sen historiassa. Uudelleen ilmoitettu sama virhe kirjataan vain kerran. Vastaus on recorded: true tai false, 409 already_delivered, refunded tai disputed tai 404 Order not found, ja raportteja sallitaan 120 minuutissa kauppaa kohti." },
    ],
  },

  {
    section: "Tilaukset ja raha",
    slug: "orders",
    title: "Tilaukset",
    summary: "Seuraa jokaista myyntiä maksusta toimitukseen.",
    blocks: [
      {
        type: "p",
        text: "Avaa kaupassa ”Tilaukset” nähdäksesi sen tilaukset uusimmista alkaen, tai ”Viimeisimmät tilaukset” paneelin etusivulla kaikista kaupoistasi. Kerralla ladataan 100; ”Lataa vanhempia tilauksia” listan lopussa hakee seuraavat 100. Hae tuotteella, pelaajalla tai tilauksen tunnuksella ja suodata tilalla ladattujen tilausten joukosta. Ruudut laskevat listan tilaukset, ja ”Säilytetty tulo tässä luettelossa” summaa hyvittämättömät, kullekin valuutalle erikseen.",
      },
      {
        type: "table",
        columns: ["Tila", "Merkitys"],
        rows: [
          ["”Odottaa”", "Maksettu, odottaa pluginin toimitusta."],
          ["”Toimitettu”", "Plugin otti tilauksen haltuun ja suorittaa sen komennot pelissä."],
          ["”Epäonnistui”", "Komento epäonnistui palvelimella. Korjaa syy ja käytä sitten ”Yritä toimitusta uudelleen” -toimintoa tai merkitse tilaus toimitetuksi."],
          ["”Pidätetty”", "Pidätetty, koska maksu on riidassa. Plugin ei toimita sitä, ennen kuin Stripe sulkee riidan."],
          ["”Hyvitetty”", "Raha palasi ostajalle. Ei lasketa mukaan summiin eikä sitä koskaan toimiteta."],
        ],
      },
      {
        type: "p",
        text: "Tilaussivu näyttää pelinimen, ostajan Stripe-sähköpostin, summan, tilaus- ja toimitusajan, palvelimen, jolle tilaus ohjataan, tilauksen tunnuksen ja toimituskomennot. Ilmaisten tilausten, jotka tulivat 100 % koodista tai lahjakoodista, summa on 0 eikä niillä ole sähköpostia.",
      },
      { type: "heading", text: "Merkitse toimitetuksi" },
      {
        type: "p",
        text: "Kaupan omistaja voi selvittää odottavan tilauksen käsin: kun hän on itse toimittanut tavarat tai plugin ei voi toimittaa sitä (liian suuri pluginille tai usealle palvelimelle menevä tilaus ajalta ennen tilausten jakamista). ”Merkitse toimitetuksi” pyytää vahvistuksen ja tallentaa sitten tilauksen tilaan ”Toimitettu käsin”, päivämäärällä ja henkilöllä. Plugin ei koskaan suorita sitä tämän jälkeen, vaikka se olisi jo jonossa, ja tilaus lakkaa estämästä kaupan poistoa. Tätä ei voi perua, eikä hyvitettyjä eikä avoimen riidan tilauksia voi merkitä näin.",
      },
      { type: "note", text: "Tilaukselle, joka jäi jumiin tilaan ”Odottaa”, on oma osionsa kohdassa [Ongelmanratkaisu](#troubleshooting)." },
    ],
  },
  {
    section: "Tilaukset ja raha",
    slug: "refunds-disputes",
    title: "Hyvitykset ja riidat",
    summary: "Palauta rahat ja hoida maksunpalautukset.",
    blocks: [
      {
        type: "p",
        text: "Tilaussivulla ”Hyvitä tilaus” palauttaa ostajalle koko summan Stripe-tilillesi kuuluvista varoista, ja quickshop palauttaa sinulle oman provisionsa tästä summasta. Tätä ei voi perua. Toimittamatonta tilausta ei koskaan enää toimiteta; pelissä toimitettuja tavaroita ei oteta pois automaattisesti, joten poista ne tarvittaessa itse.",
      },
      {
        type: "list",
        items: [
          "Stripe-paneelissa tehty täysi hyvitys merkitsee tilauksen myös täällä hyvitetyksi, mutta ei palauta alustan provisiota; hyvitä raha quickshopista saadaksesi provision takaisin. Stripessä tehty osittainen hyvitys jättää tilauksen ennalleen.",
          "Täyden hyvityksen jälkeen ostaja saa sähköpostin, että raha palaa hänelle. Kun maksulla on lasku, jokainen hyvitys saa hyvityslaskun, myös osittainen ja Stripe-paneelissa tehty, ja sähköposti linkittää siihen.",
          "Ilmaisilla tilauksilla ei ole maksua, joten ei ole mitään hyvitettävää.",
          "Jos Stripe kieltäytyy, mitään ei hyvitetä, ja viesti kertoo syyn, esimerkiksi maksuriita tai liian pieni Stripe-saldo.",
          "Tiimin jäsenet voivat hyvittää tilauksia kaupoista, joita he auttavat hoitamaan.",
        ],
      },
      { type: "heading", text: "Riidat" },
      {
        type: "p",
        text: "Kun ostaja kiistää maksun pankissaan, tilauksen tila on ”Maksukiistassa”, ja jos sitä ei ole vielä toimitettu, se pidätetään, jotta mitään ei toimiteta, kun raha on riidassa. Vastaa Stripe-paneelissa ennen Stripen määräaikaa. Voitto tai sulkeminen tiedusteluna vapauttaa pidätetyn tilauksen ja toimittaa sen; häviö tekee tilauksesta hyvitetyn. Toimitettu tilaus pysyy kummassakin tapauksessa toimitettuna.",
      },
      { type: "note", text: "Olet kaikkien kauppasi myymien tuotteiden myyjä, joten hoidat hyvitykset ja maksunpalautukset itse, omalla Stripe-tililläsi." },
    ],
  },
  {
    section: "Tilaukset ja raha",
    slug: "fees-and-payouts",
    title: "Provisiot ja tilitykset",
    summary: "Paljonko maksat ja miten saat rahasi.",
    blocks: [
      {
        type: "p",
        text: `Kaupan avaaminen on ilmaista. quickshop perii jokaisesta myynnistä alustan provision, joka riippuu kaupan omistajan paketista: ${FEE} Freessä, ${PRO_FEE} Prossa ja ${PLANS.NETWORK.feePercent === 0 ? "ei lainkaan" : NETWORK_FEE} Networkissa. Stripe lisää oman käsittelymaksunsa, joka veloitetaan Stripe-saldostasi. ”Lompakko”-sivu näyttää sinua koskevan provision, myös yksilöllisen hinnan, jos sellaisesta on sovittu.`,
      },
      {
        type: "p",
        text: "Stripe perii alustan provision myyntihetkellä, joten myöhemmin ei ole mitään maksettavaa. Tilauksen hyvitys quickshopista palauttaa provision sinulle. Ilmaisilla tilauksilla ei ole maksuja. Kuukausittain saat yhden asiakirjan edellisen kuukauden maksetuista provisioista; katso [Laskut ja kuitit](#invoices).",
      },
      {
        type: "p",
        text: "Stripe tilittää saldon automaattisesti pankkitilillesi tavallisen aikataulunsa mukaan. Tilityspyyntöjä ei ole eikä quickshopia tarvitse odottaa. ”Lompakko” näyttää tuottosi jokaisessa valuutassa hyvitysten jälkeen ja viimeiset 30 päivääsi.",
      },
      { type: "note", text: "Olet kaikkien kauppasi myymien tuotteiden myyjä, joten verot, hyvitykset ja maksunpalautukset hoidat omalla puolellasi ja omassa Stripe-paneelissasi." },
    ],
  },
  {
    section: "Tilaukset ja raha",
    slug: "invoices",
    title: "Laskut ja kuitit",
    summary: "Mitkä asiakirjat saat sinä ja ostajasi.",
    blocks: [
      {
        type: "p",
        text: "Asiakirjat saavat kolmenlaiset maksut: se, mitä pelaajat maksavat kaupoillesi, joissa myyjä olet sinä, sekä se, mitä maksat paketista ja myynnistäsi perittävistä provisioista, joissa myyjä on quickshop.",
      },
      { type: "heading", text: "Kuitit ostajille" },
      {
        type: "list",
        items: [
          "Jokainen maksettu tilaus saa quickshopilta vahvistussähköpostin osoitteeseen, jonka ostaja antoi Stripessä: tuotteet, summa, tilauksen tunnus ja linkki Stripe-kuittiin, joka näyttää yrityksesi nimen ja Stripe-tilisi julkiset tiedot.",
          "Stripe voi lähettää myös oman kuittinsa. Ota Stripe-paneelissa käyttöön ”Successful payments” ja ”Refunds” kohdassa ”Settings”, ”Customer emails” sekä aseta brändäys ja yrityksen julkiset tiedot; juuri ne ostajat näkevät.",
          "Ilmaisilla tilauksilla ei ole maksua, joten niillä ei ole kuittia.",
        ],
      },
      { type: "heading", text: "Laskut ostajille" },
      { type: "p", text: "Oletuksena pois päältä. Ota ”LASKUT OSTAJILLE” käyttöön ”Lompakko”-sivulla, niin Stripe antaa Stripe-tilistäsi maksetun laskun jokaisesta maksusta." },
      {
        type: "list",
        items: [
          "Maksu pyytää silloin laskutusosoitetta ja sallii ostamisen yrityksenä, yrityksen nimellä ja ALV-tunnuksella, jotka tulevat laskulle.",
          "Lasku käyttää Stripen laskuasetuksiasi: numerointia ja etuliitettä, alatunnistetta, brändäystä ja verotunnustasi. Aseta ne Stripe-paneelissa kohdassa ”Settings”, ”Billing”, ”Invoices” ennen käyttöönottoa.",
          "Vahvistussähköposti linkittää laskun PDF:ään. Stripe lähettää laskun myös itse, kun ”Successful payments” on päällä.",
          "Stripe perii maksun jokaisesta näin annetusta laskusta Stripe-saldostasi.",
          "Tämä asetus kuuluu Stripe-tilillesi, joten se kattaa myös quickpay-myynnin, ja toimii maksuille, jotka alkavat minuutin kuluttua muutoksesta.",
          "Kun asetus on pois päältä, ostaja, joka tarvitsee laskun, pyytää sitä sinulta, ja annat sen kirjanpito-ohjelmassasi tai Stripe-paneelissa. Tilaus näyttää hänen sähköpostinsa.",
        ],
      },
      { type: "heading", text: "Hyvitykset ja hyvityslaskut" },
      {
        type: "p",
        text: "Täysi hyvitys lähettää ostajalle sähköpostin, että raha palaa hänelle, Stripe-kuitin kera. Kun maksulla on lasku, quickshop antaa Stripe-tilillesi hyvityslaskun jokaisesta hyvityksestä, myös Stripe-paneelissa tehdyistä, ja hyvityssähköposti linkittää siihen. Osittaiset hyvitykset saavat hyvityslaskun hyvitetystä summasta, ilman sähköpostia. Hyvityslasku, jonka antaminen epäonnistui, kirjataan lokiin, ja sen voi antaa laskusta Stripe-paneelissa.",
      },
      { type: "heading", text: "Laskut paketistasi" },
      {
        type: "list",
        items: [
          "Jokainen Pro- tai Network-maksu saa laskun maksussa valitulla valuutalla: PLN, EUR tai USD. ”Tili”, ”Laskut” luettelee ne PDF:n ja Stripe-laskusivun linkin kera sekä hyvityslaskun jokaiselle hyvitetylle summalle, myös osittaiselle.",
          "Siirtymän Pron ja Networkin välillä Stripe laskee suhteellisesti, ja lasku näyttää sen.",
          "Maksu pyytää nimeä ja laskutusosoitetta. Yrityksen nimi ja verotunnus ovat valinnaisia: yksityishenkilönä jätät ne tyhjiksi, ja asiakirjoissa näkyvät vain nimesi ja osoitteesi. ”Laskutustiedot” avaa Stripen laskutussivun, jossa voit muuttaa ne seuraaville asiakirjoille.",
        ],
      },
      { type: "heading", text: "Alustan provisioiden asiakirjat" },
      {
        type: "list",
        items: [
          "Jokaisen kuukauden toisena päivänä jokainen myyjä, joka maksoi provisioita edellisenä kuukautena, saa asiakirjan, joka luettelee ne erikseen jokaiselle sovellukselle, quickshopille ja quickpaylle, sekä jokaiselle valuutalle.",
          "Provisiot on jo peritty jokaisesta myynnistä, joten asiakirja annetaan maksettuna. Mitään ei ole maksettavana.",
          "Stripe-asiakirja kattaa yhden valuutan, joten usealla valuutalla myytäessä saat yhden asiakirjan kustakin.",
          "Ne näkyvät ”Tili”-sivun kohdassa ”Laskut”, pakettilaskujen alla, PDF:nä.",
        ],
      },
      {
        type: "p",
        text: "Pakettilaskut, provisioasiakirjat ja niiden hyvityslaskut sisältävät antajan nimen ja osoitteen sekä tiedon, että antaja on vapautettu arvonlisäverosta Puolan arvonlisäverolain (ustawa o VAT) 113 artiklan 1 kohdan nojalla, joten niissä ei ole ALV:tä eikä sitä lasketa.",
      },
      {
        type: "note",
        text: "Olet myyjä omissa kaupoissasi, joten ALV ja muut myyntiäsi koskevat verot ovat sinun vastuullasi, eikä quickshop lisää veroa maksuihisi. Alustan provisio näkyy jokaisen maksun kohdalla Stripe-paneelissa sovellusmaksuna (application fee).",
      },
    ],
  },
  {
    section: "Tilaukset ja raha",
    slug: "analytics",
    title: "Myynti ja tilastot",
    summary: "Miten myyntikaavioita luetaan.",
    blocks: [
      {
        type: "p",
        text: "Kaupan sivu näyttää myyntikaavion viimeiseltä 7, 30, 90 tai 365 päivältä, tuottoineen, tilausmäärineen (ilmaiset mukaan lukien) ja molempien muutoksineen verrattuna yhtä pitkään jaksoon aiemmin. Hyvitetyt tilaukset jätetään kaikkialla pois.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Myyntikaaviot", `${ANALYTICS_DAYS.BASIC} päivää`, `${ANALYTICS_DAYS.PRO} päivää`, `${ANALYTICS_DAYS.NETWORK} päivää`],
          ["Jaksot", "7 pv ja 30 pv", "7 pv, 30 pv ja 90 pv", "7 pv, 30 pv, 90 pv ja 365 pv"],
          ["Vertailu edelliseen jaksoon", "7 pv", "7 pv ja 30 pv", "7 pv, 30 pv ja 90 pv"],
        ],
      },
      {
        type: "p",
        text: "Kaavion alla olevat ruudut - viimeiset 24 tuntia, 7 päivää, 30 päivää ja kokonaistuotto - eivät riipu paketista. Paneelin etusivu summaa kaupat, joiden omistaja olet, ei sinulle jaettuja: kauppojen määrän, myydyt tuotteet (tilaukset, joita ei ole hyvitetty), tuoton ja viimeiset 30 päivääsi. Historia rajoittaa vain kaavioita; mikään paketti ei poista tilauksia.",
      },
    ],
  },
  {
    section: "Tilaukset ja raha",
    slug: "payment-methods",
    title: "Maksutavat",
    summary: "Mitkä maksutavat ostajat näkevät ja miten lisäät uusia.",
    blocks: [
      {
        type: "p",
        text: "Maksu toimii omalla Stripe-tililläsi, ja Stripe valitsee tavat, jotka näytetään kullekin ostajalle: ne, jotka on otettu käyttöön tililläsi ja jotka sopivat ostajan maahan, kaupan valuuttaan ja summaan. Kortit, Apple Pay ja Google Pay toimivat lähes kaikkialla. Paikalliset tavat, kuten BLIK, Przelewy24, iDEAL, Bancontact ja EPS, ilmestyvät sinne, minne ne sopivat.",
      },
      {
        type: "p",
        text: "”Lompakko”-sivu luettelee tililläsi aktiiviset tavat sekä ne, jotka on otettu käyttöön mutta odottavat vielä Stripeä. ”Ota lisää käyttöön Stripessä” avaa Stripe-paneelin kohdan ”Settings”, ”Payment methods”. Jotkin tavat vaativat sinulta lisätietoja ennen kuin Stripe aktivoi ne.",
      },
      {
        type: "table",
        columns: ["Tapa", "Kaupan valuutta", "Hyvä tietää"],
        rows: [
          ["Kortit, Apple Pay, Google Pay, Link", "Mikä tahansa", "Apple Pay ja Google Pay näkyvät laitteilla ja selaimissa, joissa ostaja on ottanut ne käyttöön."],
          ["BLIK", "PLN", "Ostajat Puolassa vahvistavat maksun pankin sovelluksen koodilla."],
          ["Przelewy24", "PLN tai EUR", "Nopeat verkkosiirrot Puolassa."],
          ["iDEAL", "EUR", "Verkkopankkimaksut Alankomaissa."],
          ["Bancontact", "EUR", "Kortti- ja sovellusmaksut Belgiassa."],
          ["EPS", "EUR", "Verkkopankkimaksut Itävallassa."],
          [
            "SEPA-suoraveloitus ja muut suoraveloitukset",
            "Riippuu tavasta",
            "Maksu selviää usean päivän kuluessa. Tilaus tallentuu ja toimitetaan vasta silloin. Maksu piilottaa nämä tavat, kun on käytetty alennuskoodia, jolla on käyttöraja.",
          ],
        ],
      },
      { type: "heading", text: "Ei saatavilla" },
      {
        type: "list",
        items: [
          "PayPal. Stripen kautta PayPal on saatavilla vain markkinapaikoille, jotka ottavat maksut vastaan itse. Stripe ei tarjoa sitä alustoille kuten quickshop, joissa jokainen myyjä ottaa maksut suoraan omalle tililleen.",
          "paysafecard. Stripe ei tue paysafecardia. Se vaatisi erillisen sopimuksen paysafecardin kanssa ja maksupolun Stripen ulkopuolella, jota quickshopilla ei ole.",
        ],
      },
      { type: "heading", text: "Hyvitykset" },
      {
        type: "p",
        text: "Hyvitys palaa tavalle, jolla ostaja maksoi. Muilla tavoilla kuin korteilla Stripe tarvitsee tililläsi riittävän käytettävissä olevan saldon, muuten hyvitys epäonnistuu sen sijaan että odottaisi. BLIK, Przelewy24, iDEAL, Bancontact ja EPS vahvistavat maksun heti, joten toimitus on yhtä nopea kuin kortilla.",
      },
    ],
  },
  {
    section: "Myyjän opas",
    slug: "healthy-stripe-account",
    title: "Pidä Stripe-tilisi kunnossa",
    summary: "Pieniä asetuksia, joiden ansiosta tilitykset sujuvat ja riitoja on vähän.",
    blocks: [
      {
        type: "p",
        text: "Stripe seuraa tarkasti tilejä, jotka myyvät digitaalisia tuotteita. Useimmat ongelmat alkavat ostajasta, joka ei tunnista maksua tai ei saa sinuun yhteyttä. Nämä asetukset vievät muutaman minuutin Stripe-paneelissa ja estävät suurimman osan niistä.",
      },
      {
        type: "list",
        items: [
          "Tiliotteen kuvaus. Aseta kohdassa ”Settings”, ”Business details” nimi, jonka pelaajasi tuntevat, esimerkiksi palvelimesi nimi. Ostajat näkevät sen pankkitiliotteellaan, ja nimi, jota kukaan ei tunnista, on yleinen riidan syy.",
          "Yhteyssähköposti ja sivusto. Lisää julkisiin tietoihin yhteyssähköposti, puhelinnumero, jos sinulla on sellainen, ja linkki kauppaan. Stripe näyttää ne kuiteilla. Mojangin ohjeet vaativat myös, että ostajat voivat ottaa sinuun yhteyttä muutenkin kuin chatin tai foorumilinkin kautta.",
          "Selkeät tuotteet. Kirjoita tarkasti, mitä paketti antaa, millä palvelimella ja kuinka pitkäksi aikaa. ”VIP 30 päiväksi Survivalissa: /hat ja kultainen nimimerkki” on parempi kuin ”VIP”.",
          "Hyvityssäännöt. Julkaise ne kaupassa ja palvelimen säännöissä ja noudata niitä. Katso [Alaikäiset ja hyvitykset](#minors-and-refunds).",
          "Toimitusten tallenne. Jokainen tilaus säilyttää pelaajan nimimerkin, ostajan sähköpostin, toimitusajan ja suoritetut komennot. Säilytä myös palvelimen lokit. Ne ovat todisteesi, kun maksu päätyy riitaan.",
          "Vastaa Stripelle. Kun Stripe pyytää asiakirjoja tai tietoja, vastaa nopeasti. ”Lompakko”-sivu näyttää, milloin Stripe odottaa jotain.",
          "Pidä riidat harvinaisina. Korttiyhtiöt asettavat yritykset, joilla on paljon riitoja, seurantaohjelmiin. Hyvitä rehellinen virhe, ennen kuin ostaja menee pankkiinsa.",
        ],
      },
      { type: "note", text: "Stripe-tili on sinun, ja Stripen ehdot sitovat sitä suoraan. quickshop ei voi poistaa rajoitusta, jonka Stripe tilille asettaa." },
    ],
  },
  {
    section: "Myyjän opas",
    slug: "disputes",
    title: "Riidat ja maksunpalautukset",
    summary: "Mitä tapahtuu, kun ostaja menee pankkiinsa, ja miten vastaat.",
    blocks: [
      {
        type: "p",
        text: "Riita eli maksunpalautus (chargeback) alkaa, kun ostaja pyytää pankkiaan perumaan korttimaksun. Stripe veloittaa heti saldostasi riidan summan ja mahdollisen riitamaksun ja ilmoittaa siitä sitten sinulle. Sen jälkeen joko hyväksyt riidan tai lähetät todisteet määräaikaan mennessä, yleensä 7-21 päivää korttiyhtiöstä riippuen. Päätöksen tekee ostajan pankki.",
      },
      {
        type: "p",
        text: "Ostajat voivat yleensä nostaa riidan noin 120 päivän ajan maksusta. quickshop merkitsee tilauksen tilaan ”Maksukiistassa”, ja jos sitä ei ole vielä toimitettu, pidättää sen, kunnes Stripe sulkee riidan.",
      },
      { type: "heading", text: "Miten vastaat riitaan" },
      {
        type: "steps",
        items: [
          "Avaa riita Stripe-paneelissa ja merkitse muistiin sen syy ja määräaika.",
          "Avaa tilaus quickshopissa. Merkitse muistiin pelaajan nimimerkki, ostajan sähköposti, tilaus- ja toimitusaika sekä suoritetut komennot.",
          "Lisää todisteet siitä, että pelaaja sai oston: palvelimen lokit komentoineen, pelaajan liittyminen palvelimelle oston jälkeen ja ostamansa käyttö.",
          "Lisää hyvityssääntösi ja ostajan kanssa vaihtamasi viestit.",
          "Kirjoita lyhyt, asiallinen yhteenveto ja lähetä. Stripe ottaa vastaan vain yhden vastauksen, joten liitä kaikki kerralla.",
        ],
      },
      {
        type: "table",
        columns: ["Syy", "Mikä auttaa"],
        rows: [
          [
            "Petos (Fraudulent)",
            "Todiste siitä, että ostaja oli kortinhaltijan pelaaja: sama pelaaja liittyi palvelimelle ennen ostoa ja sen jälkeen, käytti tavaroita tai oli ostanut aiemmin ilman ongelmia. Jos maksu vahvistettiin 3D Securella, Stripe liittää sen puolestasi.",
          ],
          ["Tuote ei saapunut (Product not received)", "Toimitusaika ja komennot tilaussivulta sekä palvelimen lokit, joista näkyy, että tavarat saapuivat."],
          ["Tuote ei kelpaa (Product unacceptable)", "Tuotteen kuvaus oston hetkellä ja se, mitä pelaaja sai."],
          ["Tunnistamaton maksu (Unrecognized)", "Tiliotteen kuvauksesi, vahvistussähköposti ja tilauksen tiedot. Usein ostaja ei vain tunnistanut nimeä."],
          ["Kaksoiskappale (Duplicate)", "Todiste siitä, että jokainen maksu oli erillinen tilaus, tai kaksoiskappaleen hyvitys."],
          ["Käsittelemätön hyvitys (Credit not processed)", "Hyvityssääntösi ja syy, miksi tämä tilaus ei oikeuttanut hyvitykseen, tai todiste hyvityksestä."],
        ],
      },
      { type: "heading", text: "Tiedustelut" },
      {
        type: "p",
        text: "Jotkin riidat alkavat tiedustelulla eli tietopyynnöllä ennen maksunpalautusta. Vastaa niihin aina. Sivuutettu tiedustelu muuttuu yleensä maksunpalautukseksi, jota ei voi voittaa.",
      },
      { type: "heading", text: "Milloin hyväksyä" },
      {
        type: "p",
        text: "Jos ostaja on oikeassa tai summa ei ole aikasi arvoinen, hyväksy riita. Hävitty riita lasketaan täällä hyvitykseksi, eikä pidätettyä tilausta silloin koskaan toimiteta. Hyvitys ennen kuin ostaja nostaa riidan välttää riitamaksun kokonaan.",
      },
    ],
  },
  {
    section: "Myyjän opas",
    slug: "minors-and-refunds",
    title: "Alaikäiset ja hyvitykset",
    summary: "Monet pelaajat ovat alle 18-vuotiaita. Varaudu siihen.",
    blocks: [
      {
        type: "p",
        text: "Monet Minecraft-pelaajat ovat lapsia tai nuoria, ja jotkut maksavat vanhempansa kortilla kysymättä. Kun vanhempi näkee veloituksen, hän soittaa usein pankkiin, ja saat petosriidan, jota on vaikea voittaa. Selkeät säännöt ja nopea hyvitys maksavat vähemmän kuin hävitty riita.",
      },
      {
        type: "list",
        items: [
          "Kirjoita hyvityssäännöt ja näytä ne kaupassa ja palvelimen säännöissä. Kerro, milloin hyvität, esimerkiksi maksusta ilman kortinhaltijan lupaa, tilauksesta, joka ei koskaan saapunut, tai kaksoiskappaleesta.",
          "Kirjoita, että alle 18-vuotiaat pelaajat tarvitsevat vanhemman tai huoltajan luvan ennen ostoa.",
          "Kun vanhempi kertoo sinulle ostosta, johon hän ei antanut lupaa, hyvitä tilaus ja poista sitten tavarat pelistä. Nopea hyvitys pysäyttää riidan yleensä.",
          "Vastaa hyvityspyyntöihin nopeasti, sähköpostilla. Mojangin ohjeet vaativat myös, että ostajilla on pääsy maksujensa ja ostostensa historiaan; ”Tilaukset”-sivu löytää pelaajan jokaisen tilauksen nimimerkillä.",
          "Joissakin maissa kuluttajilla on oikeus peruuttaa verkko-osto, ja heti toimitettavaa digitaalista sisältöä koskevat erityissäännöt. Mikä pätee, riippuu siitä, missä sinä ja ostajasi olette, joten tarkista paikalliset kuluttajansuojasäännökset.",
        ],
      },
      {
        type: "note",
        text: "”Hyvitä tilaus” tilaussivulla hyvittää ostajalle koko summan, ja quickshop palauttaa sinulle oman provisionsa. Tätä ei voi perua, ja jo toimitetut tavarat jäävät peliin, ellet poista niitä.",
      },
    ],
  },
  {
    section: "Myyjän opas",
    slug: "fraud",
    title: "Petokset, Radar ja 3D Secure",
    summary: "Pidä varastetut kortit poissa kaupastasi.",
    blocks: [
      {
        type: "p",
        text: "Sekunneissa toimitettavat digitaaliset tuotteet houkuttelevat varastettuja kortteja. Petosriita maksaa sinulle maksun, tuotteet ja maksun, joten petos kannattaa pysäyttää aikaisin.",
      },
      { type: "heading", text: "Mitä Stripe tekee" },
      {
        type: "list",
        items: [
          "Radar, Stripen petostentorjuntajärjestelmä, tarkistaa korttimaksut ja estää riskialtteimmat. quickshopin maksut tapahtuvat suoraan tililläsi, joten omat Radar-asetuksesi ja -sääntösi ovat voimassa.",
          "3D Secure pyytää ostajaa vahvistamaan maksun pankissaan, yleensä pankin sovelluksessa. Maksu käyttää sitä, kun pankki tai säännökset, kuten Euroopan vahva tunnistautuminen (SCA), sitä vaativat sekä kun Radar sitä pyytää.",
          "Kun 3D Securella vahvistettu maksu päätyy myöhemmin petosriitaan, tappio siirtyy yleensä kortin pankille. Stripe ei takaa tätä yksittäiselle maksulle.",
          "Radar for Fraud Teams -lisäpalvelulla, Stripen maksullisella lisäosalla, voit kirjoittaa omia sääntöjä, esimerkiksi vaatia 3D Securen tietyn summan yli tai estää maat, joihin et koskaan myy.",
        ],
      },
      { type: "heading", text: "Varastetun kortin merkit" },
      {
        type: "list",
        items: [
          "Useita peräkkäisiä tilauksia samalta pelaajalta, kukin eri kortilla tai eri sähköpostilla.",
          "Aivan uusi pelaaja, joka ostaa heti kalleimmat paketit.",
          "Paljon pieniä maksuja, mikä voi tarkoittaa, että joku testaa kortteja.",
          "Sähköposti, jolla ei ole mitään tekemistä pelaajan kanssa, tai kertakäyttöosoite.",
        ],
      },
      { type: "heading", text: "Mitä tehdä" },
      {
        type: "list",
        items: [
          "Hyvitä maksu, jota pidät petoksena, ennen kuin se päätyy riitaan, ja poista tavarat. Hyvitys maksaa vähemmän kuin riita.",
          "Käy läpi Radarin merkitsemät maksut Stripe-paneelissa.",
          "Anna porttikielto pelaajille, jotka yrittävät edelleen. Riidassa oleva tilaus, jota ei ole vielä toimitettu, pidätetään, kunnes Stripe sulkee riidan.",
        ],
      },
    ],
  },
  {
    section: "Myyjän opas",
    slug: "minecraft-rules",
    title: "Mitä Minecraft-palvelimet saavat myydä",
    summary: "Mojangin ohjeet selkein sanoin.",
    blocks: [
      {
        type: "p",
        text: "Jos myyt mitään Minecraft-palvelimella, sinua sitovat Mojangin Minecraft Usage Guidelines, ja Mojang päättää, onko jokin tapa ansaita rahaa niiden mukainen. Tämä on lyhyt tiivistelmä. Lue täydelliset ohjeet osoitteessa minecraft.net/usage-guidelines, koska ne muuttuvat aika ajoin.",
      },
      { type: "heading", text: "Voit myydä" },
      {
        type: "list",
        items: [
          "Pääsyn palvelimelle, kaikille samaan hintaan ja samalla pääsyllä jokaiselle, joka maksaa.",
          "Kosmetiikkaa, kuten hattuja, lemmikkejä, partikkeleita, chatin värejä tai nimimerkkimerkkejä. Ei viittoja eikä mitään, mikä näyttää Minecraftin viitalta.",
          "Lisäosia, jotka vaikuttavat pelaamiseen, kunhan ne eivät pilaa peliä muilta pelaajilta eivätkä anna etua kilpailussa.",
          "Pelinsisäistä valuuttaa, jos sitä ei voi nostaa, siirtää muille palvelimille tai vaihtaa oikeaan rahaan eikä se näytä Minecoinsilta.",
          "Lahjoituksia, kunhan lahjoittaja ei saa mitään, mitä vain hän voi käyttää. Koko palvelimen palkinnot keräystavoitteen täyttyessä ovat sallittuja.",
        ],
      },
      { type: "heading", text: "Et voi" },
      {
        type: "list",
        items: [
          "Myydä etua muihin pelaajiin nähden, eli niin sanottua pay-to-winiä: esimerkiksi vahvempia aseita, haarniskoja tai PvP-varustepaketteja tai etenemistä, jota muut eivät saavuta maksamatta.",
          "Myydä viittoja tai mitään, minkä on tarkoitus muistuttaa niitä.",
          "Myydä mitään, mikä ei sovi kaikille ikäryhmille. Ohjeet luettelevat uhkapelit sopimattomina, joten mieti tarkkaan, ennen kuin alat myydä maksullisia satunnaispalkintoja, kuten lippuavaimia.",
          "Sitoa palvelimelle pääsyä toisen tuotteen tai palvelun omistamiseen.",
          "Saada kauppa näyttämään virallisesta tai Mojangiin tai Microsoftiin liittyvältä.",
        ],
      },
      { type: "heading", text: "Mitä sinun on näytettävä" },
      {
        type: "list",
        items: [
          "Ilmoitus tyyliin ”NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” kaupassa, sivustolla ja ilmoituksissa. quickshop-kauppa näyttää sen alatunnisteessa; lisää se myös omille sivuillesi.",
          "Kuka palvelinta pitää yllä ja myy tavaroita sekä miten sinuun saa yhteyden ostoksia koskevissa asioissa. Linkki chattiin tai foorumille ei riitä, joten anna sähköposti.",
          "Kaikki sisältö ja hinnat, ennen kuin pelaaja liittyy palvelimelle tai rekisteröityy.",
          "Maksu- ja ostohistoria jokaiselle, joka on maksanut sinulle. Sen takaavat vahvistussähköpostit ja ”Tilaukset”-sivusi.",
          "Että vastaat pelaajiesi tiedoista ja yksityisyydestä.",
        ],
      },
    ],
  },
  {
    section: "Myyjän opas",
    slug: "taxes",
    title: "Verot ja myyjän rooli",
    summary: "Myyjä olet sinä. Mitä se tarkoittaa pääpiirteittäin.",
    blocks: [
      {
        type: "p",
        text: "quickshop antaa sinulle kaupan, maksun ja toimituksen, mutta myyjä olet sinä. Maksut tapahtuvat omalla Stripe-tililläsi, ostajat ostavat sinulta, ja myyntiäsi koskevat verot ovat sinun vastuullasi. quickshop ei lisää veroa maksuihisi eikä ilmoita tai tilitä mitään puolestasi.",
      },
      { type: "heading", text: "Myynti yksityishenkilönä" },
      {
        type: "p",
        text: "Monet palvelimen omistajat aloittavat ilman yritystä, ja Stripe sallii rekisteröitymisen yksityishenkilönä. Monissa maissa säännöllinen voittoa tavoitteleva myynti on kuitenkin elinkeinotoimintaa, vaikka se olisi pientä. Se voi tarkoittaa rekisteröitymistä, kirjanpitoa, tulovero tuloista tai ALV:n tai myyntiveron perimistä. Joissain maissa on rajoja, joiden alapuolella osa näistä velvoitteista ei päde, ja digitaalisissa tuotteissa säännöt voivat riippua siitä, missä ostaja asuu.",
      },
      {
        type: "list",
        items: [
          "Tekeekö säännöllinen myynti sinusta yrittäjän siellä, missä asut, ja onko sinun rekisteröidyttävä.",
          "Miten tulosi verotetaan ja mitä kirjanpitoa sinun on pidettävä. Stripen raportit ja ”Tilaukset”-sivusi auttavat tässä.",
          "Onko sinun perittävä ALV, GST tai myyntivero, mistä summasta alkaen ja keneltä ostajilta.",
          "Tarvitsevatko ostajat laskun tai kuitin tietyssä muodossa. ”LASKUT OSTAJILLE” ”Lompakko”-sivulla saa Stripen antamaan laskut puolestasi.",
          "Jos olet alle 18-vuotias, puhu ensin vanhemmalle tai huoltajalle. Se, voitko pitää Stripe-tiliä tai harjoittaa toimintaa, riippuu Stripen ehdoista ja paikallisesta laista.",
        ],
      },
      {
        type: "note",
        text: "Nämä ovat yleistä tietoa, eivät oikeudellista tai veroneuvontaa, ja säännöt vaihtelevat maittain. Ennen myynnin aloittamista kysy paikalliselta veroviranomaiselta tai kirjanpitäjältä ja säilytä heidän vastauksensa kirjallisena.",
      },
    ],
  },

  {
    section: "Tili",
    slug: "plans",
    title: "Paketit: Free, Pro ja Network",
    summary: "Aloita ilmaiseksi ja siirry ylöspäin, kun kasvat.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Hinta kuukaudessa", "Ilmainen, ikuisesti", planPrices("PRO"), planPrices("NETWORK")],
          ["Alustan provisio myynnistä", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripen käsittelymaksut", "Maksetaan Stripelle", "Maksetaan Stripelle", "Maksetaan Stripelle"],
          ["Kauppasi", ...planCount("shops", "Rajaton")],
          ["Palvelimet kauppaa kohden", ...planCount("serversPerShop", "Rajaton")],
          ["Näkyvät tuotteet kauppaa kohden", ...planCount("activeProductsPerShop", "Rajaton")],
          ["Tiimin jäsenet kauppaa kohden", ...planSeats("Vain omistaja", "{n}, rooleilla")],
          ["Myyntikaaviot", `${ANALYTICS_DAYS.BASIC} päivää`, `${ANALYTICS_DAYS.PRO} päivää`, `${ANALYTICS_DAYS.NETWORK} päivää`],
          ["Tuotteet, maksu, toimitus pluginilla, lahjakoodit ja alennuskoodit", "Kyllä", "Kyllä", "Kyllä"],
          ["Variantit, paketit ja varasto", ...planHas("advancedProducts", "Kyllä", "Ei")],
          ["Ajastetut kampanjat ja julkaisut", ...planHas("scheduledPromotions", "Kyllä", "Ei")],
          ["Laajemmat alennuskoodit", ...planHas("advancedCoupons", "Kyllä", "Ei")],
          ["Premium-teemat", ...planHas("premiumThemes", "Kyllä", "Ei")],
          ...(DOMAINS ? [["Oma verkkotunnus", DOMAINS_ON_BASIC ? "Kyllä" : "Ei", "Kyllä", "Kyllä"]] : []),
          ["Kaupan widgetit ja laajempi ulkoasu", ...planHas("advancedAppearance", "Kyllä", "Ei")],
          ["”Powered by quickshop” -tekstin piilotus", ...planHas("branding", "Kyllä", "Ei")],
          ["Laajemmat raportit, CSV-viennit ja kaupan varmuuskopio", ...planHas("exports", "Kyllä", "Ei")],
          ["Oma CSS", ...planHas("customCss", "Kyllä", "Ei")],
          ["Tiimiroolit", ...planHas("advancedRoles", "Kyllä", "Ei")],
          ["REST API (vain luku)", ...planHas("apiAccess", "Kyllä", "Ei")],
          ["Kaikkien kauppojen ja palvelimien yhteisnäkymä", ...planHas("networkManagement", "Kyllä", "Ei")],
          ["Ensisijainen tuki", ...planHas("prioritySupport", "Kyllä", "Ei")],
        ],
      },
      {
        type: "p",
        text: "Rajaton tarkoittaa, ettei paketti rajoita määrää, kohtuullisen käytön puitteissa. Näkyvät tuotteet ovat ne, joita ei ole piilotettu, palvelin on yksi sisäinen osoite palvelinmuodoissasi, ja tiimin jäseniin lasketaan myös odottavat kutsut. Stripen käsittelymaksut eivät kuulu mihinkään pakettiin: Stripe veloittaa ne omalta Stripe-saldoltasi.",
      },
      { type: "heading", text: "Mitä kukin paketti sisältää" },
      {
        type: "p",
        text: `Freessä avaat ${FREE_LIMITS.shops} kaupan, jossa on ${FREE_LIMITS.serversPerShop} palvelin ja enintään ${FREE_LIMITS.activeProductsPerShop} näkyvää tuotetta. Myyt arvoja, kittejä ja avaimia, jotka plugin toimittaa, annat alennuskoodeja prosenttialennuksella, käyttörajalla ja päättymispäivällä, käytät perusteemoja, ilmoituspalkkia ja yhteisöwidgetiä ja näet myyntikaaviot ${ANALYTICS_DAYS.BASIC} päivältä. Jokaisessa paketissa on ”Palvelimet”-sivu ja jokaisen tilauksen toimitusaikajana maksusta siihen palvelimeen, joka toimituksen suoritti. Vain sinä hallitset kauppaa.`,
      },
      {
        type: "p",
        text: `Pro on kasvaville palvelimille: enintään ${PRO_LIMITS.shops} kauppaa, ${PRO_LIMITS.serversPerShop} palvelinta ja ${PRO_LIMITS.activeProductsPerShop} näkyvää tuotetta kauppaa kohden, ${PRO_LIMITS.teamMembers} tiimin jäsentä kauppaa kohden, myyntikaaviot ${ANALYTICS_DAYS.PRO} päivältä ja ${PRO_FEE} provisio. Lisäksi Pro tuo:`,
      },
      {
        type: "list",
        items: [
          "Variantit ja paketit: myy VIP 30, 90 ja 365 päiväksi saman tuotteen vaihtoehtoina, yhdistä tuotteita paketeiksi ja lopeta myynti asettamaasi varastomäärään.",
          "Ajastetut kampanjat ja julkaisut: kampanja tai uusi tuote alkaa ja päättyy valitsemanasi aikana.",
          "Laajemmat alennuskoodit: kiinteä alennussumma, alkamispäivä, ostoskorin vähimmäissumma, vain tiettyihin tuotteisiin tai kategorioihin pätevät koodit ja pelaajakohtainen raja.",
          DOMAINS
            ? "Premium-teemat, oma verkkotunnus, kaupan widgetit myyntitavoitteelle ja viimeisimmille ostoille sekä ulkoasun laajemmat asetukset."
            : "Premium-teemat, kaupan widgetit myyntitavoitteelle ja viimeisimmille ostoille sekä ulkoasun laajemmat asetukset.",
          "Laajemmat raportit, tilausten ja myynnin CSV-viennit sekä koko kaupan varmuuskopio.",
          "Brändäysasetukset, kuten ”Powered by quickshop” -tekstin piilottaminen kaupastasi.",
        ],
      },
      {
        type: "p",
        text: `Network on verkostoille, joilla on paljon palvelimia ja henkilökuntaa: ei provisiota (${NETWORK_FEE}), paketti ei rajoita kauppojen, palvelimien tai tuotteiden määrää, ${NETWORK_LIMITS.teamMembers} tiimin jäsentä kauppaa kohden ja myyntikaaviot ${ANALYTICS_DAYS.NETWORK} päivältä. Se sisältää kaiken, mitä Prossa on, ja tuo lisäksi:`,
      },
      {
        type: "list",
        items: [
          "Tiimiroolit, jotta tukihenkilöt voivat hoitaa tilauksia ja toimituksia koskematta tuotteisiin tai tilityksiin.",
          "REST API (vain luku) omille työkaluillesi ja paneeleillesi.",
          "Oma CSS minkä tahansa teeman päälle.",
          "Yksi näkymä kaikkiin kauppoihisi ja palvelimiisi.",
          "Ensisijainen tuki.",
        ],
      },
      {
        type: "p",
        text: "Ylläpitäjä voi myös myöntää tilille Pron tai Networkin, päättymispäivällä tai ilman. ”Tili”-sivu näyttää silloin paketin myönnettynä ja asti milloin; saat korkeamman maksamastasi ja myönnetystä paketista, ja kun myöntö päättyy, voimaan palaa maksamasi paketti.",
      },
      {
        type: "p",
        text: "Maksullisesta paketista maksat PLN-, EUR- tai USD-valuutalla. Maksu ehdottaa valuuttaa selaimen kielen perusteella, ja voit vaihtaa sen; tilaus ja sen laskut pysyvät tässä valuutassa. Stripen käsittelymaksut koskevat jokaista pakettia, ja kanssasi sovittu yksilöllinen provisio korvaa paketin hinnan.",
      },
      {
        type: "p",
        text: "Maksu, tilitykset, plugin, palvelinmuodot, lahjakoodit, MOTD ja Look-sivu toimivat samoin jokaisessa paketissa. Mikään paketti ei poista tilauksia; kaavioiden historiaraja vaikuttaa vain siihen, mitä kaaviot näyttävät.",
      },
      { type: "heading", text: "Paketin vaihtaminen" },
      {
        type: "p",
        text: "Avaa ”Tili” ja sitten ”Katso paketit” tai ”Hallinnoi pakettia”. Freestä Pron tai Networkin valinta avaa Stripe-maksun, joka pyytää laskutusosoitetta; yrityksen nimi ja verotunnus ovat valinnaisia. Paketti vaihtuu maksun vahvistuksen jälkeen ja uusiutuu kuukausittain, kunnes peruutat sen.",
      },
      {
        type: "p",
        text: "Maksullisessa paketissa ”Vaihda pakettiin Pro” tai ”Vaihda pakettiin Network” avaa Stripe-sivun, joka näyttää ennen vahvistusta laskutuskauden jäljellä olevaa aikaa vastaavan suhteellisen summan. Tilaus säilyttää valuuttansa; maksaaksesi toisessa peruuta paketti ja aloita uusi, kun vanha päättyy.",
      },
      { type: "p", text: "”Vaihda pakettiin Free” avaa Stripen laskutussivun, jossa peruutat paketin. Paketti on voimassa maksetun jakson loppuun, ja ”Tili”-sivu näyttää asti milloin." },
      { type: "p", text: "Jokainen maksu saa laskun, joka näkyy ”Tili”-sivun kohdassa ”Laskut” PDF:nä. Katso [Laskut ja kuitit](#invoices)." },
      {
        type: "p",
        text: `Pienempään pakettiin siirtyminen ei poista mitään. Uudet rajat ylittävät kaupat, palvelimet, tuotteet ja tiimin jäsenet toimivat edelleen; et vain voi lisätä uusia niin kauan kuin olet rajan yli. Kun palaat Free-pakettiin, uuden myynnin provisio on ${FEE}, pidemmät myyntikaaviot lukittuvat${DOMAINS && !DOMAINS_ON_BASIC ? ", omat verkkotunnukset lakkaavat avaamasta kauppaa mutta pysyvät tallessa" : ""}, kaupat, joissa on premium-teema, siirtyvät oletusulkoasuun ja oma CSS lakkaa olemasta käytössä. Jo asettamasi ajastetut kampanjat jatkuvat.`,
      },
      { type: "note", text: "quickshopilla ja quickpaylla on yhteinen tili, joten yksi paketti kattaa molemmat." },
    ],
  },
  {
    section: "Tili",
    slug: "api",
    title: "REST API",
    summary: "Lue tilauksesi, tuotteesi ja myyntisi omilla työkaluillasi.",
    blocks: [
      { type: "p", text: "Network-paketti sisältää lukuoikeudella toimivan REST API:n kauppoihin, jotka omistat. Käytä sitä Discord-botin, taulukon tai oman hallintapaneelisi tietolähteenä. Se ei koskaan muuta mitään kaupoissasi." },
      { type: "heading", text: "API-avaimet" },
      { type: "p", text: `Avaa dashboardissa ”Tili” ja etsi kohta ”Network-API”. Valitse ”Kaikki kauppasi” tai yksi kauppa ja napsauta ”Uusi API-avain”. Avain alkaa qsa_ ja näkyy kokonaan vain kerran, joten kopioi se heti. Voit pitää enintään ${MAX_API_KEYS} API-avainta, nähdä milloin kutakin käytettiin viimeksi ja perua minkä tahansa niistä.` },
      { type: "note", text: "API-avaimet ja pluginin avaimet ovat erillisiä. Pluginin avain ei koskaan toimi REST API:ssa, eikä API-avain koskaan toimi pluginissa. Käsittele API-avaimia kuin salasanoja." },
      { type: "p", text: "Vain kaupan omistaja voi luoda sille avaimen. Kaupat, joita vain autat hoitamaan tiimin jäsenenä, eivät kuulu API:in. Avain tarkistaa pakettisi jokaisella kyselyllä: jos pakettisi ei enää sisällä API-pääsyä, kyselyt hylätään vastauksella 403 ja koodilla plan_feature, kunnes olet taas Network-paketissa. Avaimen voi perua missä tahansa paketissa." },
      { type: "heading", text: "Kyselyjen tekeminen" },
      { type: "p", text: "Lähetä avain Authorization-otsakkeessa Bearer-tunnisteena. Jokainen vastaus on JSONia." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Mitä se palauttaa"],
        rows: [
          ["GET /api/v1/shops", "Kaupat, joita avain voi lukea, vanhimmasta alkaen: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Tilaukset uusimmasta alkaen. limit (1-${ORDER_PAGE_MAX}, oletus ${ORDER_PAGE_DEFAULT}), cursor (edellisen sivun next_cursor) ja since (ISO 8601 -päivämäärä tai unix-sekunnit; sinä hetkenä tai sen jälkeen luodut tilaukset).`],
          ["GET /api/v1/shops/{id}/products", `Kaikki tuotteet, myös piilotetut, pysyvässä järjestyksessä. limit (1-${ORDER_PAGE_MAX}, oletus ${ORDER_PAGE_DEFAULT}) ja cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Tulot ja tilausten määrä UTC-päivää kohti viimeisiltä days päivältä tänään mukaan lukien, ilman hyvitettyjä tilauksia. days 1-${PLANS.NETWORK.analyticsDays}, oletus 30.`],
        ],
      },
      { type: "p", text: "Tilaukset ja tuotteet tulevat sivuina muodossa { \"data\": [...], \"next_cursor\": \"...\" }. Lähetä next_cursor takaisin cursor-arvona seuraavaa sivua varten; kun se on null, sivuja ei ole enempää. Kaupat tulevat muodossa { \"data\": [...] } ja myynti yhtenä { \"data\": {...} } -objektina. Ajat ovat unix-sekunteja, myynnin päivät YYYY-MM-DD-päivämääriä ja summat tavallisia lukuja." },
      {
        type: "list",
        items: [
          "Tilauksella on id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed ja created_at. Ostajien sähköpostiosoitteet eivät koskaan kuulu API:in.",
          "Tuotteella on id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at ja updated_at.",
          "Myynnillä on currency, days, revenue, orders ja series, jossa on yksi { day, revenue, orders } -merkintä päivää kohti.",
        ],
      },
      { type: "heading", text: "Virheet ja rajat" },
      { type: "p", text: "Virhe on JSONia, jossa on error: true ja message, ja useimmissa virheissä on myös code." },
      {
        type: "table",
        columns: ["Tila", "Merkitys"],
        rows: [
          ["400", "Parametri ei kelpaa (code bad_request), esimerkiksi cursor-, since- tai days-arvo. Viesti kertoo, mikä."],
          ["401", "Avain puuttuu, on väärä, peruttu tai ei ole API-avain (code unauthorized)."],
          ["403", "Pakettisi ei sisällä API-pääsyä (code plan_feature)."],
          ["404", "Tällä avaimella ei ole kauppaa tällä id:llä (code not_found): kauppa ei ole sinun, tai avain on toiselle kaupalle."],
          ["429", `Liikaa kyselyjä. Kukin avain voi tehdä ${API_REQUESTS_PER_MINUTE} kyselyä minuutissa; odota Retry-After-otsakkeen ilmoittama määrä sekunteja.`],
        ],
      },
    ],
  },
  {
    section: "Tili",
    slug: "account",
    title: "Tilisi",
    summary: "Kirjautuminen, avaimet, tietojen vienti ja tilin poistaminen.",
    blocks: [
      {
        type: "p",
        text: "Kirjaudut Discordilla; salasanaa ei ole. ”Tili”-sivulla ovat pakettisi, pakettilaskut, provisioasiakirjat ja hyvityslaskut kohdassa ”Laskut”, API-avaimet kohdassa ”API-avaimet”, ”Pyydä tietosi” ja ”Poista tili”.",
      },
      { type: "heading", text: "Laskut" },
      {
        type: "p",
        text: "”Laskut” luettelee uusimmat asiakirjasi, enintään 24 laskua ja 24 hyvityslaskua: pakettilaskut numeroineen, päivämäärineen, summineen ja tiloineen (”Maksettu”, ”Erääntyy”, ”Mitätöity” tai ”Maksamatta”), kuukausittaiset asiakirjat kohdassa ”ALUSTAMAKSUT” ja niiden alla hyvityslaskut, kukin PDF:nä. ”Laskutustiedot” avaa Stripen laskutussivun, jossa voit muuttaa nimen tai yrityksen nimen, osoitteen, verotunnuksen tai sähköpostin seuraaville asiakirjoille; yrityksen nimi ja verotunnus ovat valinnaisia. Painike ilmestyy, kun sinulla on jo laskutusprofiili, eli ensimmäisen pakettimaksun tai ensimmäisen provisioasiakirjan jälkeen.",
      },
      { type: "heading", text: "Lataa tietosi" },
      {
        type: "p",
        text: "”Lähetä tietoni sähköpostilla” lähettää Discord-sähköpostiisi tiedoston kaikesta, mitä tilistäsi on tallennettu quickshopissa ja quickpayssa - kaupat, tuotteet, tilaukset, palvelimet, sivut, myynti ja ostokset. Voit pyytää sitä kaksi kertaa tunnissa.",
      },
      { type: "heading", text: "Tilin poistaminen" },
      {
        type: "p",
        text: "quickshopilla ja quickpaylla on yhteinen tili, joten poistaminen sulkee molemmat, eikä sitä voi perua. Seuraava sivu luettelee kaiken, mikä on ensin selvitettävä, ja pyytää kirjoittamaan varmistuslauseen.",
      },
      {
        type: "list",
        items: [
          "Poista ensin kauppasi. Se poistaa pysyvästi niiden tilaukset, joten lataa tietosi ennen sitä.",
          "Peruuta Pro- tai Network-paketti ja odota, että tilaus päättyy.",
          "quickpayn asiat, kuten Discord-palvelinten tilitykset, sivustojen tilaukset, avoimet riidat ja odottavat tilityspyynnöt, selvität quickpayssa.",
        ],
      },
      {
        type: "p",
        text: "Heti poistetaan: Discord-kirjautuminen, kaikki istunnot, pluginin API-avaimet, jäsenyytesi muiden kaupoissa, sinulle lähetetyt kutsut sekä nimesi, sähköpostisi, avatarisi ja Discord-käyttäjänimesi. Ilman nimeäsi ja sähköpostiasi säilyvät: quickpayn myyntitiedot, joita kirjanpitosäännökset ja maksunpalautusten säännöt vaativat. Itse Stripe-tiliä ei poisteta - hallitset sitä Stripessä. Uusi kirjautuminen myöhemmin luo uuden, tyhjän tilin.",
      },
    ],
  },
  {
    section: "Tili",
    slug: "legal",
    title: "Käyttöehdot, tietosuoja ja evästeet",
    summary: "Asiakirjat ja valinnat, jotka koskevat sinua ja ostajiasi.",
    blocks: [
      {
        type: "p",
        text: "Käyttöehdot, Myyjän ehdot, Henkilötietojen käsittelysopimus, Tietosuojakäytäntö ja Evästekäytäntö on julkaistu englanniksi ja puolaksi. Kaupan perustaminen, Stripen yhdistäminen ja paketin osto pyytävät hyväksymään ajantasaiset versiot, kun ne ovat muuttuneet.",
      },
      { type: "p", text: "Myyjä olet sinä: ostajasi ostavat sinulta, ja quickshop hoitaa maksun Stripe-tililläsi. Kauppasi kertoo tämän ostajille maksupainikkeen vieressä." },
      {
        type: "p",
        text: "quickshop käyttää välttämättömiä evästeitä, jotta kirjautuminen toimii. Vierailujen laskenta Vercel Analyticsilla käynnistyy vasta, kun napsautat ”Hyväksy analytiikka”; ”Hylkää analytiikka” pitää sen pois päältä. Voit muuttaa valintaasi milloin tahansa ”Cookie settings” -painikkeella Evästekäytännön sivulla.",
      },
      {
        type: "note",
        text: "quickshop ei ole virallinen Minecraft-tuote, eikä Mojang tai Microsoft ole hyväksynyt sitä, eikä se liity niihin. Varmista, että myymäsi tuotteet ovat Minecraftin EULA:n ja Mojangin kaupallista käyttöä koskevien ohjeiden mukaisia.",
      },
    ],
  },

  {
    section: "Tuki",
    slug: "troubleshooting",
    title: "Ongelmanratkaisu",
    summary: "Yleisiä ongelmia ja mitä niille tehdä.",
    blocks: [
      { type: "heading", text: "Tilaus on jumissa tilassa ”Odottaa”" },
      {
        type: "list",
        items: [
          "Onko palvelin käynnissä ja näyttääkö kaupan ”Asetukset” ”Plugin yhdistetty”? Jos ei, tarkista shopId ja apiKey ja kirjoita /quickshop test, ja Velocityssä /quickshopv test.",
          "Avaa kaupan ”Palvelimet”-sivu: se luettelee jokaisen palvelimen, jonka plugin kyselee, milloin kukin viimeksi otti yhteyttä ja sille odottavat tilaukset. Tilauksen omalla sivulla näkyy sen toimitushistoria (lähetetty, toimitettu, yritetty uudelleen tai merkitty käsin), uudemman pluginin viimeksi ilmoittama virhe ja tarvittaessa ”Yritä toimitusta uudelleen”.",
          "Verkossa: vastaako tilauksen SERVER täsmälleen jonkin taustapalvelimen serverInternalIp-arvoa, samoilla isoilla ja pienillä kirjaimilla ja portilla? Taustapalvelin saa vain oman osoitteensa tilaukset, joten epäsuhta jättää tilauksen tilaan ”Odottaa” ilman yhtään lokirivia. Muodon osoitteen vaihtaminen siirtää sen odottavat tilaukset, joten aseta myös serverInternalIp uuteen osoitteeseen.",
          "Onko deliverToOfflinePlayers arvossa false ja ostaja offline? Tilaus toimitetaan, kun hän liittyy palvelimelle.",
          "Onko tilaus tilassa ”Pidätetty”? Riidassa oleva maksu odottaa Stripeä.",
          "Katso palvelimen lokia. Plugin kirjaa kerran lokiin sellaisen tilauksen ohittamisen, jonka nimimerkki on virheellinen tai joka on liian suuri API:lle (suorita sen komennot itse, sitten ”Merkitse toimitetuksi”). Offline-ostajien pidätetyt tilaukset kirjataan lokiin vain asetuksella debug: true.",
          "Sanooko tilaussivu ”TOIMITA KÄSIN”? Tilaus kattaa useita palvelimia ja se tallennettiin ennen kuin tilausten jakaminen alkoi. Suorita sen komennot oikeilla palvelimilla, sitten ”Merkitse toimitetuksi”.",
        ],
      },
      { type: "heading", text: "Viestit, jotka pelaajat näkevät" },
      { type: "p", text: "Pelaajat näkevät viestit kaupan kielellä. Alla ne ovat suomenkielisinä." },
      {
        type: "table",
        columns: ["Viesti", "Miksi", "Mitä tehdä"],
        rows: [
          ["Tämä kauppa ei ole vielä auki", "Kaupalla ei ole vielä teemaa.", "Asenna sille teema."],
          ["Tämä kauppa ei voi vielä ottaa vastaan maksuja", "Stripe ei ole yhdistetty tai ei ole valmis.", "Viimeistele Stripe ”Lompakko”-sivulla."],
          ["Tilauksen vähimmäisarvo on ...", "Alennuskoodien jälkeinen summa on pienempi kuin valuutan Stripe-vähimmäismäärä.", "Lisää tuotteita. Ilmaiset tuotteet toimivat 100 % koodilla tai lahjakoodilla."],
          [
            "Tämä tilaus on pienempi kuin pienin maksu, jonka kauppa voi ottaa vastaan",
            "Tilitysvaluuttaan muunnettuna summa on pienempi kuin kyseisen valuutan vähimmäismäärä.",
            "Lisää tuotteita tai hinnoittele kauppa tilitysvaluutassa.",
          ],
          ["Tämä kauppa on suljettu", "Lahjakoodi kaupasta, jonka omistaja on poistanut tilinsä tai poistaa sitä parhaillaan.", "Ei tehtävää; kauppa ei enää toimita tuotteita."],
          ["Ei enää saatavilla, poistettu ostoskoristasi", "Tuote piilotettiin tai poistettiin sivun latauksen jälkeen.", "Ei mitään; loput voi edelleen ostaa."],
          ["Syötä pelinimesi: 3-16 kirjainta, numeroa tai alaviivaa", "Nimimerkki ei ole Java Editionin nimi.", "Käytä tarkkaa Minecraft-nimimerkkiä."],
          ["Koodi ei ole kelvollinen / Koodi on käytetty loppuun", "Väärä koodi tai käyttökertoja ei ole jäljellä.", "Tarkista se ”Alennuskoodit” -sivulla."],
          ["Sinulla on jo avoin maksu tällä koodilla", "Käyttökerta on varattu keskeneräiselle maksulle.", "Viimeistele se tai odota noin 30 minuuttia."],
          ["Lahjakoodi ei ole kelvollinen / Tämä lahjakoodi on jo lunastettu", "Väärä koodi tai jo aiemmin käytetty.", "Tarkista se ”Lahjakoodit”-sivulla."],
          ["Maksun aloittaminen epäonnistui", "Stripe hylkäsi maksun.", "Yritä uudelleen tai tarkista Stripe-tilisi."],
          ["Too many requests (aina englanniksi)", "Liian monta yritystä minuutissa.", "Odota minuutti."],
        ],
      },
      { type: "heading", text: "Viestit, jotka näet sinä" },
      {
        type: "table",
        columns: ["Viesti", "Mitä tehdä"],
        rows: [
          [
            "”Couldn't connect. Check your shopId and apiKey.” (pelissä)",
            "Kopioi molemmat uudelleen kohdasta ”Asetukset”. Poistettu avain tai toiselle kaupalle käytetty kaupan avain ei myöskään toimi. Jos molemmat ovat oikein, quickshop vastasi virheellä: yritä uudelleen hieman myöhemmin.",
          ],
          ["”quickshop is rate limiting this shop right now. Try again in ...” (pelissä)", "Yli 20 testiä minuutissa tälle kaupalle. Odota ilmoitettu aika."],
          ["”Mikään plugin ei ole vielä yhdistänyt”", "Mikään plugin ei ole vielä ottanut yhteyttä quickshopiin tämän kaupan osalta. Tarkista asetukset, lataa uudelleen ja testaa sitten."],
          ["”... includes up to ... stores. ... raises the limit.”", "Pakettisi kauppojen enimmäismäärä. Kauppasi toimivat edelleen; poista kauppa, jota et enää tarvitse, tai siirry suurempaan pakettiin kohdassa ”Tili”."],
          ["”Tämän päivän valuuttakurssia ei voitu ladata, joten mitään ei muutettu”", "Uuden valuutan tallentaminen vaatii kurssin. Yritä uudelleen muutaman minuutin kuluttua."],
          ["”... have an open Stripe dispute / are not delivered yet / are still open”", "Kauppaa ei voi vielä poistaa. Katso [Kaupan asetukset](#shop-settings)."],
          ["”Tämä teema kuuluu Pro- ja Network-paketteihin”", "Premium-teemat vaativat Pro- tai Network-paketin kaupan omistajan tilillä."],
          ["”Vain kaupan omistaja voi vaihtaa teeman”", "Pyydä omistajaa asentamaan se."],
          ["”You can keep at most 10 credentials”", "Poista käyttämätön avain ”Tili”-sivulla."],
        ],
      },
      { type: "p", text: "Mikään ei lataudu? Tilasivu näyttää, toimivatko quickshop, sen API ja omat verkkotunnukset: https://status.kotelek.dev" },
      { type: "p", text: "Ei vieläkään toimi? Kysy quickshopin Discordissa: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
