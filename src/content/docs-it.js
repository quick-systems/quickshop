// Italian documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Italian versions show them.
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

export const CURRENCY_NAMES_IT = Object.freeze({
  PLN: "zloty polacco",
  EUR: "euro",
  USD: "dollaro statunitense",
  GBP: "sterlina britannica",
  CAD: "dollaro canadese",
  AUD: "dollaro australiano",
  CHF: "franco svizzero",
  SEK: "corona svedese",
  NOK: "corona norvegese",
  DKK: "corona danese",
  CZK: "corona ceca",
  BRL: "real brasiliano",
  JPY: "yen giapponese",
});

export const LANGUAGE_NAMES_IT = Object.freeze({
  en: "inglese",
  pl: "polacco",
  de: "tedesco",
  fr: "francese",
  es: "spagnolo",
  it: "italiano",
  pt: "portoghese (Brasile)",
  nl: "olandese",
  sv: "svedese",
  nb: "norvegese",
  da: "danese",
  fi: "finlandese",
  cs: "ceco",
  sk: "slovacco",
  hu: "ungherese",
  ro: "rumeno",
  tr: "turco",
  uk: "ucraino",
  ja: "giapponese",
});

export const VARIABLE_DESCRIPTIONS_IT = Object.freeze({
  player: "Il nickname Minecraft dell'acquirente",
  product: "Il nome di questo prodotto",
  price: "Prezzo di una unità nel tuo negozio, prima dei codici promozionali",
  currency: "Il codice della valuta del tuo negozio",
  shop: "Il nome del tuo negozio",
  order_id: "L'ID dell'ordine, utile per i log e per l'assistenza",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Nessuna" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_IT[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_IT[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("it-IT");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `da ${min.toLocaleString("it-IT")} a ${max.toLocaleString("it-IT")}`];
});

const CUSTOM_DOMAIN = {
  section: "Vendite",
  slug: "custom-domain",
  title: "Dominio personalizzato",
  summary: "Apri il negozio su un dominio tuo, per esempio shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Il tuo negozio può funzionare su un dominio che possiedi, per esempio shop.example.com, invece che sul link quickshop. Pagamento, plugin e consegna funzionano allo stesso modo: dopo il pagamento su Stripe gli acquirenti tornano sul tuo dominio e il link quickshop continua a funzionare.",
    },
    { type: "heading", text: "Configurazione" },
    {
      type: "steps",
      items: [
        "Apri «Impostazioni» del negozio, trova «Dominio personalizzato», inserisci il dominio e clicca «Aggiungi dominio». Il pannello mostra dove gestisci il DNS di quel dominio, per esempio su Cloudflare.",
        DOMAIN_CONNECT
          ? "Se il pannello propone «Collega con Cloudflare», clicca, accedi a Cloudflare se serve e conferma la modifica. Cloudflare aggiunge entrambi i record con l'impostazione «DNS only» e ti rimanda a «Impostazioni», dove il DNS si controlla da solo. Altrimenti, o se preferisci, clicca «Aggiungi i record a mano»."
          : "Accedi dove gestisci il DNS di quel dominio (presso il registrar, su Cloudflare, OVH e così via).",
        `${DOMAIN_CONNECT ? "Per aggiungere i record a mano, crea" : "Crea"} ciascuno esattamente come nella tabella del pannello: tipo, nome, valore e, su Cloudflare, «Proxy status» impostato su «DNS only».`,
        "Aspetta qualche minuto e clicca «Controlla DNS». Quando entrambi i controlli passano, il dominio ha lo stato «Live».",
        "Apri il dominio. La prima visita può richiedere qualche secondo, perché in quel momento viene emesso il certificato HTTPS.",
      ],
    },
    { type: "heading", text: "Record" },
    {
      type: "table",
      columns: ["Il tuo dominio", "Record", "Valore", "Proxy"],
      rows: [
        ["Sottodominio, es. shop.example.com", "CNAME con nome shop", PROXY_HOST, "DNS only"],
        ["Dominio principale, es. example.com", "Record A con nome @", "L'indirizzo IP mostrato nel pannello", "DNS only"],
        ["Qualsiasi", "TXT con nome _quickshop.shop (o _quickshop per il dominio principale)", "quickshop-verify= e il codice mostrato nel pannello", "Senza proxy"],
      ],
    },
    {
      type: "p",
      text: "Il record TXT conferma che il dominio è tuo e lo lega a questo negozio, così nessun altro può collegarlo. Non eliminarlo. I nomi si scrivono relativi al tuo dominio, come richiede la maggior parte dei provider DNS: shop, @ o _quickshop.shop. Se il tuo provider richiede il nome completo, per esempio _quickshop.shop.example.com, usa il nome in grigio mostrato nel pannello sotto ogni record.",
    },
    {
      type: "note",
      text: "Su Cloudflare il record CNAME o A deve essere «DNS only» (nuvola grigia), mai «Proxied» (nuvola arancione). La nuvola arancione nasconde l'indirizzo di quickshop, quindi «Controlla DNS» non passa e il dominio non riceve il certificato HTTPS. Il pannello scrive «DNS only» su ogni record che ha l'interruttore del proxy.",
    },
    {
      type: "note",
      text: `Il sottodominio è la scelta più semplice. Con la maggior parte dei provider il dominio principale non può avere un record CNAME, quindi usa un record A. Funzionano anche ALIAS, ANAME o il CNAME flattening sul dominio principale, puntati a ${PROXY_HOST}. Un negozio può usare il tuo dominio (example.com) o un suo sottodominio (shop.example.com), non uno più profondo come a.shop.example.com.`,
    },
    { type: "heading", text: "Quanto ci vuole" },
    {
      type: "p",
      text: "La maggior parte dei provider pubblica i nuovi record in pochi minuti, alcuni in qualche ora e, in rari casi, ci vogliono fino a 48 ore. «Controlla DNS» ricontrolla i record ogni volta, quindi se un controllo non passa ancora, riprova più tardi. Un record modificato può restare nella cache per quanto durava il suo vecchio TTL, perciò durante la configurazione aiuta un TTL di 300 secondi.",
    },
    { type: "heading", text: "Piani e team" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Il dominio personalizzato funziona con ogni piano."
        : "Il dominio personalizzato è incluso nei piani Pro e Network. Se il proprietario del negozio torna a Free, il dominio smette di aprire il negozio ma resta salvato e funziona di nuovo appena il proprietario ha Pro o Network.",
    },
    { type: "p", text: "Solo il proprietario del negozio può aggiungere, collegare, controllare o rimuovere il dominio. Accesso, pannello e documenti legali si aprono sempre su quickshop stesso." },
    { type: "heading", text: "Rimuovere il dominio" },
    { type: "p", text: "Clicca «Rimuovi» in «Impostazioni». Il negozio smette subito di funzionare su quel dominio; poi elimina i record presso il tuo provider DNS." },
    { type: "heading", text: "Risoluzione dei problemi" },
    {
      type: "table",
      columns: ["Cosa vedi", "Soluzione"],
      rows: [
        ["«Not pointing to quickshop yet: No CNAME record / No A record»", "Il record manca o non è ancora pubblicato. Controlla il suo nome e aspetta qualche minuto."],
        ["«Tramite proxy di Cloudflare»", "Il record è «Proxied» (nuvola arancione). Su Cloudflare modificalo e imposta «Proxy status» su «DNS only» (nuvola grigia)."],
        ["«Punta altrove»", "Il record CNAME o A ha un altro valore. Cambialo con quello del pannello."],
        ["«Un altro record è d'intralcio»", "Un record A aggiuntivo o un record AAAA (IPv6) punta altrove, quindi una parte dei visitatori non arriva al negozio. Elimina il record indicato nel messaggio."],
        ["«TXT di proprietà non ancora trovato»", "Crea il record TXT con il nome e il valore del pannello, poi aspetta qualche minuto."],
        ["«Il TXT di proprietà ha un altro valore»", "Copia di nuovo il valore dal pannello, senza virgolette e spazi."],
        [
          "«Questo dominio è collegato a un altro negozio quickshop»",
          "Qualcuno l'ha aggiunto prima. Se il dominio è tuo, aggiungi il record TXT mostrato, elimina ogni altro record TXT quickshop-verify= con lo stesso nome, aspetta qualche minuto e aggiungi di nuovo il dominio: passerà al tuo negozio.",
        ],
        ["«I domini radice non sono ancora disponibili»", "Usa un sottodominio, per esempio shop.example.com."],
        [
          "Avviso del browser su certificato o privacy",
          "Aspetta un minuto e ricarica la pagina; il certificato viene emesso alla prima visita. Se l'avviso resta, clicca «Controlla DNS»: il dominio deve avere lo stato «Live».",
        ],
        ["Una semplice pagina «Non trovato» sul dominio", "Il dominio non è «Live»: non è ancora verificato, il negozio non è ancora aperto oppure il proprietario non ha Pro né Network."],
      ],
    },
  ],
};

export const DOCS_IT = [
  {
    section: "Per iniziare",
    slug: "introduction",
    title: "Introduzione",
    summary: "Cos'è quickshop e come funziona la vendita.",
    blocks: [
      {
        type: "p",
        text: "quickshop ti permette di vendere oggetti sul tuo server di gioco - rank, chiavi, kit e tutto il resto - e li consegna automaticamente nel momento in cui il giocatore paga. Oggi sono supportati i server Minecraft Java Edition su Spigot e Paper dalla 1.8.8, Folia dalla 1.20.1 e le reti BungeeCord, Waterfall e Velocity. Altri giochi arriveranno più avanti. I dettagli sono nell'articolo [Piattaforme supportate](#platforms).",
      },
      {
        type: "p",
        text: "Il sistema ha tre parti. Nel pannello crei negozi, prodotti e pagamenti. Sulla pagina del negozio comprano i giocatori. Il plugin quickshop sul tuo server riceve gli ordini pagati ed esegue i loro comandi nella console.",
      },
      {
        type: "p",
        text: "I soldi restano a te. I pagamenti nascono sul tuo account Stripe, quickshop non tiene mai il tuo saldo e Stripe versa i fondi sul tuo conto bancario secondo il suo normale calendario. Inizia gratis e passa a Pro o Network quando ti serve una commissione più bassa o più negozi.",
      },
      {
        type: "note",
        text: "Ti servono un account Discord per accedere, un account Stripe che possa ricevere pagamenti nel tuo paese e un server Minecraft su cui puoi installare plugin. Il pannello è disponibile anche in italiano; qui i nomi dei pulsanti sono tra virgolette.",
      },
      {
        type: "p",
        text: "Sei all'inizio? Leggi in ordine [Crea un negozio](#create-a-shop), [Collega Stripe](#connect-stripe) e [Checklist prima del lancio](#go-live). [Risoluzione dei problemi](#troubleshooting) raccoglie i messaggi più comuni e ti dice cosa farne.",
      },
    ],
  },
  {
    section: "Per iniziare",
    slug: "create-a-shop",
    title: "Crea un negozio",
    summary: "Apri il tuo primo negozio in un minuto.",
    blocks: [
      { type: "p", text: "Accedi con Discord, apri il pannello e clicca «Nuovo negozio». La procedura guidata ti chiede cinque cose e accanto mostra l'anteprima dal vivo del negozio:" },
      {
        type: "table",
        columns: ["Passo", "Cosa scegliere"],
        rows: [
          ["«Name»", `Il nome visibile nell'intestazione del negozio, fino a ${MAX_SHOP_NAME} caratteri.`],
          ["«Gioco»", "Minecraft. Altri giochi arriveranno più avanti."],
          ["«Valuta»", "La valuta in cui pagano i giocatori. Con quella imposti i prezzi dei prodotti e con quella addebita Stripe. Vedi [Valute e lingue](#currencies-languages)."],
          [
            "«Lingua»",
            "La lingua del negozio, del carrello, dei messaggi e del pagamento Stripe. All'inizio è la lingua del tuo browser, e scegliere una valuta come PLN o JPY suggerisce la lingua corrispondente, finché non ne scegli una tu.",
          ],
          ["«Riepilogo»", "Controlla tutto e clicca «Crea negozio». «Modifica» torna a un passo qualsiasi."],
        ],
      },
      { type: "p", text: "Nome, valuta e lingua si possono cambiare più tardi in «Impostazioni» del negozio." },
      { type: "heading", text: "Dopo la creazione" },
      {
        type: "p",
        text: "Arrivi sulla pagina del negozio. Mostra il guadagno totale, il grafico delle vendite, il ricavo delle ultime 24 ore, di 7 e di 30 giorni e la griglia «Gestisci»: «Prodotti», «Modalità del server», «Codici sconto», «Voucher», «Ordini», «Team», «MOTD» e «Impostazioni». «Modifica» apre le impostazioni e «Vedi» apre la pagina del negozio in una nuova scheda.",
      },
      {
        type: "note",
        text: "Un negozio nuovo non è ancora aperto. La sua pagina risponde «not found» e il pagamento viene rifiutato finché non installi un tema. Ci porta il banner «Scegli un tema». Vedi [Checklist prima del lancio](#go-live).",
      },
      { type: "heading", text: "Quanti negozi" },
      {
        type: "p",
        text: `Free include ${SHOP_LIMIT} negozio tuo, Pro fino a ${PRO_LIMITS.shops} e Network non ha limiti di piano, entro un uso corretto. I negozi che altri hanno condiviso con te non contano. Di solito si crea un negozio per server o per rete. I negozi che hai già continuano a funzionare se passi a un piano inferiore; semplicemente non puoi aprirne un altro.`,
      },
      {
        type: "p",
        text: "Se quickshop ti chiede di accettare i documenti aggiornati, leggi i documenti indicati, spunta la casella e continua. Navigare, esportare i dati ed eliminare l'account non lo richiedono mai.",
      },
    ],
  },
  {
    section: "Per iniziare",
    slug: "connect-stripe",
    title: "Collega Stripe",
    summary: "Configura i pagamenti prima di iniziare a vendere.",
    blocks: [
      {
        type: "p",
        text: "Apri «Portafoglio» nel menu del pannello e clicca «Collega Stripe». Sulle sue pagine Stripe ti chiede i dati dell'attività e del conto bancario, poi ti riporta qui. Senza questo non vendi nulla, perché i pagamenti arrivano direttamente sul tuo account.",
      },
      {
        type: "table",
        columns: ["Stato", "Cosa significa"],
        rows: [
          ["«Non collegato»", "Non hai ancora un account Stripe. Clicca «Collega Stripe»."],
          ["«Configurazione incompleta»", "Stripe ha ancora bisogno di dati. Clicca «Completa la configurazione di Stripe»; la pagina mostra quante voci Stripe sta aspettando."],
          [
            "«In verifica»",
            "I dati sono stati inviati e Stripe li sta verificando. Di solito ci vuole al massimo un giorno e non devi fare nulla. Un account in modalità test può restare qui finché non lo passi alla modalità live.",
          ],
          ["«Collegato»", "Puoi vendere. La pagina mostra il tuo paese e la valuta dei pagamenti."],
        ],
      },
      {
        type: "p",
        text: "L'elenco sotto lo stato segue «Dati aziendali inviati», «Pagamenti con carta attivi» e «Bonifici sulla tua banca attivi». «Dashboard di Stripe» apre il tuo account Stripe, dove vedi pagamenti, rimborsi, contestazioni e bonifici. Dopo il collegamento, l'interruttore «FATTURE PER GLI ACQUIRENTI» qui sotto attiva le fatture Stripe per le tue vendite (vedi [Fatture e ricevute](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop non vede mai i dati delle carte né le chiavi API di Stripe. Un solo account Stripe serve tutti i tuoi negozi. I negozi che aiuti a gestire solo come membro del team ricevono i pagamenti sull'account Stripe del loro proprietario, non sul tuo.",
      },
    ],
  },
  {
    section: "Per iniziare",
    slug: "go-live",
    title: "Checklist prima del lancio",
    summary: "Tutto ciò che serve al negozio prima che i giocatori inizino a comprare.",
    blocks: [
      {
        type: "steps",
        items: [
          "La pagina «Portafoglio» mostra Stripe come «Collegato».",
          "Il negozio ha un tema. Apri «Temi», scegli un tema e installalo sul negozio: è questo che apre il negozio.",
          "C'è almeno un prodotto con comandi e con «Mostra nel negozio» attivo.",
          "Il plugin è installato, l'ID del negozio e la chiave API sono nella sua configurazione e /quickshop test risponde «Connected to the API successfully.»",
          "«Impostazioni» del negozio mostra «Plugin collegato» nella sezione «COLLEGAMENTO DEL SERVER».",
          "Fai una consegna di prova: genera un voucher, riscattalo sulla pagina del negozio con il tuo nickname e guarda i comandi che vengono eseguiti. Non costa nulla e in «Ordini» comparirà come ordine gratuito.",
        ],
      },
      {
        type: "p",
        text: "Poi condividi il link del pulsante «Vedi» sulla pagina del negozio: https://quickshop.kotelek.dev/shop/<ID del tuo negozio>. Le anteprime dei link su Discord e altrove mostrano il tuo logo e il nome del negozio.",
      },
    ],
  },

  {
    section: "Il tuo negozio",
    slug: "shop-settings",
    title: "Impostazioni del negozio",
    summary: "Ogni opzione della pagina «Impostazioni».",
    blocks: [
      {
        type: "p",
        text: "Apri il negozio e clicca «Impostazioni» (o «Modifica»). Le modifiche si raccolgono nella barra in fondo allo schermo: «Salva le modifiche» (o Ctrl+S / Cmd+S) le salva, «Scarta» le scarta e, se lasci la pagina con modifiche non salvate, ti viene chiesta conferma.",
      },
      {
        type: "table",
        columns: ["Opzione", "Cosa fa", "Limiti"],
        rows: [
          ["«Nome del negozio»", "Compare nell'intestazione del negozio e nelle anteprime dei link.", `Fino a ${MAX_SHOP_NAME} caratteri.`],
          ["«Logo»", "Compare nell'intestazione del negozio e nelle anteprime dei link.", "PNG, JPG, WEBP o GIF, fino a 2 MB."],
          ["«Valuta»", "La valuta in cui pagano i giocatori. Salvarne una nuova ricalcola i prezzi di tutti i prodotti, dettagli sotto.", `Una delle ${CURRENCIES.length} valute supportate.`],
          [
            "«Lingua del negozio»",
            "In questa lingua i giocatori vedono il negozio, il carrello e il pagamento Stripe. Nomi e descrizioni dei prodotti restano come li scrivi tu.",
            `Una delle ${LOCALES.length} lingue supportate.`,
          ],
          [
            "«Indirizzo del network»",
            "L'indirizzo pubblico con cui i giocatori entrano, per esempio play.example.net. Il negozio mostra allora il numero di giocatori in tempo reale e il pulsante «Copia IP». Lascia vuoto per nascondere entrambi.",
            `Fino a ${MAX_NETWORK_ADDRESS} caratteri.`,
          ],
        ],
      },
      { type: "heading", text: "Cambiare valuta" },
      {
        type: "p",
        text: "Salvare una nuova valuta richiede una conferma, poi ricalcola i prezzi di tutti i prodotti e i prezzi originali (barrati) al cambio di oggi, arrotondando al centesimo (allo yen intero per JPY). I giocatori vedono subito i nuovi prezzi. Gli ordini passati mantengono la loro valuta. I codici promozionali percentuali non richiedono modifiche. Vengono convertiti anche i prezzi delle opzioni, i prezzi fissi in promozione, i codici a importo fisso, i carrelli minimi e l'obiettivo mensile.",
      },
      {
        type: "note",
        text: "Se non si riesce a ottenere il cambio di oggi, non viene salvato nulla e il pannello mostra «Today's exchange rate could not be loaded, so nothing was changed.» Riprova tra qualche minuto.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "Il pannello «TEMA» mostra il tema installato. Se il tema ha più di una palette di colori, il proprietario può cambiarla qui e il negozio usa subito i nuovi colori. «Cambia tema» apre il negozio dei temi e «Personalizza l'aspetto» apre la pagina Look del negozio. Vedi [Temi](#themes) e [Look](#look).",
      },
      { type: "heading", text: "Collegare il server" },
      {
        type: "p",
        text: "Questa sezione ti guida nella configurazione del plugin: «Crea una chiave per questo negozio», «Copia ID», incolla i due valori nella configurazione del plugin e il comando /quickshop test. Lo stato sotto cambia quando il plugin si collega a quickshop. Vedi [Installazione del plugin](#install-plugin).",
      },
      { type: "heading", text: "Eliminare il negozio" },
      {
        type: "p",
        text: "Solo il proprietario vede «ZONA PERICOLOSA». «Elimina negozio» elimina definitivamente il negozio insieme a prodotti, modalità server, codici promozionali, voucher, ordini e immagini caricate. Se vuoi conservare lo storico degli ordini, usa prima «Richiedi i tuoi dati» nella pagina «Account». L'eliminazione viene rifiutata quando:",
      },
      {
        type: "list",
        items: [
          "un ordine ha una contestazione aperta su Stripe - aspetta che Stripe la chiuda;",
          "un ordine degli ultimi 120 giorni, pagato o gratuito, non è né consegnato né rimborsato - consegnalo, segnalo come consegnato oppure rimborsalo prima;",
          "un pagamento Stripe di questo negozio è ancora aperto o in attesa di un pagamento differito, per esempio un bonifico bancario - aspetta che venga pagato o scada (i pagamenti scadono dopo circa 30 minuti).",
        ],
      },
    ],
  },
  {
    section: "Il tuo negozio",
    slug: "currencies-languages",
    title: "Valute e lingue",
    summary: "In cosa pagano i giocatori e in che lingua leggono.",
    blocks: [
      { type: "heading", text: "Valute" },
      {
        type: "p",
        text: `Il negozio ha una sola valuta: ${CURRENCY_LIST}. I giocatori pagano sempre in quella - nel negozio non c'è un selettore di valuta. Se è diversa dalla valuta dei tuoi pagamenti, Stripe la converte.`,
      },
      {
        type: "p",
        text: "Ogni ordine a pagamento, dopo i codici promozionali, deve essere almeno il minimo di Stripe per quella valuta. Il carrello mostra il minimo finché il totale è più basso e il pagamento risponde «L'importo minimo dell'ordine è ...» con l'importo. Un ordine gratuito (codice 100% o voucher) non ha minimo. Il prezzo di un prodotto rientra negli intervalli della tabella.",
      },
      {
        type: "table",
        columns: ["Valuta", "Ordine a pagamento minimo", "Prezzo di un prodotto"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY non ha frazioni: i prezzi sono in yen interi.",
          "Se ricevi i pagamenti Stripe in un'altra valuta, Stripe converte il totale e questo deve rispettare anche il minimo di quella valuta (per esempio 2.00 PLN o 15.00 CZK). Un totale troppo basso riceve il messaggio «Questo ordine è inferiore al pagamento minimo che questo negozio può accettare. Aggiungi altri articoli.» I prezzi nella valuta dei pagamenti permettono di evitarlo.",
        ],
      },
      { type: "heading", text: "Lingue" },
      { type: "p", text: `Il negozio parla la lingua impostata in «Impostazioni»: ${LANGUAGE_LIST}. I giocatori non possono cambiarla.` },
      {
        type: "p",
        text: "Vengono tradotti: pulsanti, carrello, messaggi ed errori e la pagina di pagamento Stripe (per l'ucraino Stripe sceglie la lingua da sé). Non vengono tradotti: tutto ciò che scrivi tu (nome del negozio, prodotti, modalità server, MOTD), le e-mail di conferma e le anteprime dei link. I documenti legali esistono in inglese e in polacco; le altre lingue rimandano alla versione inglese.",
      },
    ],
  },
  {
    section: "Il tuo negozio",
    slug: "team",
    title: "Invita persone nel negozio",
    summary: "Lascia che il tuo staff gestisca il negozio senza condividere l'accesso.",
    blocks: [
      {
        type: "p",
        text: `Apri il negozio e clicca «Team» (nel menu del negozio o nella griglia «Gestisci») per invitare qualcuno ad aiutarti. Inviti con un indirizzo e-mail o con il nome utente Discord - quello con la @ con cui si accede, non il nome visualizzato. I posti nel team dipendono dal piano del proprietario del negozio: nessuno con Free, fino a ${PRO_LIMITS.teamMembers} persone per negozio con Pro e ${NETWORK_LIMITS.teamMembers} con Network, inviti in sospeso compresi. Chi è già nel team resta anche se passi a un piano inferiore.`,
      },
      {
        type: "steps",
        items: [
          "Apri il negozio, poi «Team».",
          "Inserisci l'indirizzo e-mail o il nome utente Discord e clicca «Invita».",
          "La persona invitata riceve un'e-mail con un link. Se non c'è un indirizzo a cui inviare l'e-mail, il link finisce negli appunti e lo mandi tu. «Inviti in sospeso» mostra ogni link con un pulsante per copiarlo.",
          "La persona accede con Discord e accetta l'invito. Il negozio compare allora nel suo pannello con l'etichetta «Condiviso con te».",
        ],
      },
      {
        type: "p",
        text: "L'invito funziona solo per la persona indicata: l'invito via e-mail per l'account Discord con quell'indirizzo e-mail, l'invito per nome per l'account con quel nome utente Discord. È valido 7 giorni, da usare o da revocare. Puoi inviare fino a 20 inviti all'ora.",
      },
      {
        type: "p",
        text: "Con Pro ognuno nel team gestisce l'intero negozio: prodotti, modalità server, codici promozionali, voucher, MOTD, ordini e rimborsi. Con Network dai a ogni persona un ruolo che decide cosa può fare, per esempio uno staff di assistenza che gestisce ordini e consegne ma non i prodotti. Anche una chiave API creata da un membro del team funziona per questo negozio, quindi può far girare il plugin sul proprio server.",
      },
      {
        type: "note",
        text: "Solo tu, il proprietario, puoi eliminare il negozio, cambiarne il tema, la palette o il Look, segnare gli ordini come consegnati a mano e invitare o rimuovere persone - il tuo piano, i tuoi altri negozi e i tuoi pagamenti Stripe restano tuoi. Quando rimuovi qualcuno nella pagina «Team», il suo accesso, comprese le sue chiavi API per questo negozio, finisce subito. Un membro del team può anche lasciare il negozio da solo.",
      },
      { type: "heading", text: "Quando un invito viene rifiutato" },
      {
        type: "table",
        columns: ["Messaggio", "Cosa fare"],
        rows: [
          ["«This invitation was sent to ...»", "La persona ha effettuato l'accesso con un altro account Discord. Deve accedere con quello invitato."],
          ["«Sign out and sign in with Discord again ...»", "quickshop non è riuscito a leggere il suo nome utente Discord attuale. Accedere di nuovo lo aggiorna."],
          ["«Più di un account corrisponde a questo nome utente Discord»", "Invita questa persona con l'indirizzo e-mail."],
          ["«Questo invito non è più valido»", "L'invito è scaduto, è stato usato o è stato revocato. Inviane uno nuovo."],
        ],
      },
    ],
  },
  {
    section: "Il tuo negozio",
    slug: "motd",
    title: "Messaggio del giorno (MOTD)",
    summary: "Novità e link in cima al negozio.",
    blocks: [
      {
        type: "p",
        text: "Apri il negozio e clicca «MOTD». Attiva «Mostra nel mio negozio», compila i campi che ti servono e salva (Ctrl+S / Cmd+S). L'anteprima mostra il messaggio su computer e telefono. Non viene mostrato nulla quando l'interruttore è spento o tutti i campi sono vuoti.",
      },
      {
        type: "table",
        columns: ["Campo", "Cos'è", "Limite"],
        rows: [
          ["«Evidenziazione»", "Una riga breve nel banner con un tono: «Info», «Successo», «Avviso» o «Pericolo».", `${MOTD_LIMITS.highlight} caratteri`],
          ["«Titolo»", "Un titolo su una sola riga.", `${MOTD_LIMITS.title} caratteri`],
          [
            "«MESSAGGIO»",
            "Il testo principale. Supporta **grassetto**, *corsivo*, [etichetta](https://example.com) e a capo; tutto il resto appare come testo semplice.",
            `${MOTD_LIMITS.body} caratteri`,
          ],
          ["«AVVISO»", "Una nota più piccola, per esempio gli orari di una manutenzione. Supporta grassetto, corsivo e link.", `${MOTD_LIMITS.notice} caratteri`],
          ["«Link»", "Pulsanti, per esempio Discord o Regolamento.", `Fino a ${MOTD_LIMITS.links}, etichette fino a ${MOTD_LIMITS.linkLabel} caratteri`],
        ],
      },
      { type: "note", text: "Sono accettati solo link https://, senza nome utente e password nell'indirizzo. Dove il MOTD compare nella pagina dipende dal tema." },
    ],
  },

  {
    section: "Vendite",
    slug: "add-products",
    title: "Aggiungi prodotti",
    summary: "Crea gli oggetti che i giocatori possono comprare.",
    blocks: [
      { type: "p", text: `Nel negozio apri «Prodotti» e clicca «Aggiungi un prodotto». Un prodotto ha bisogno di un nome, di un prezzo e di solito dei comandi che lo consegnano. Free mostra fino a ${FREE_LIMITS.activeProductsPerShop} prodotti in un negozio e Pro fino a ${PRO_LIMITS.activeProductsPerShop}; Network non ha limiti di piano. I prodotti nascosti non contano.` },
      {
        type: "table",
        columns: ["Campo", "Cosa fa", "Limiti"],
        rows: [
          ["«Name»", "È ciò che vede il giocatore, per esempio «Rango VIP».", `Obbligatorio, fino a ${PRODUCT_LIMITS.name} caratteri.`],
          ["«Descrizione»", "Visibile sotto il nome nel negozio. Gli a capo vengono mantenuti.", `Facoltativa, fino a ${PRODUCT_LIMITS.description} caratteri.`],
          ["«Immagine del prodotto»", "Visibile accanto al prodotto nella pagina del negozio.", "Facoltativa. PNG, JPG, WEBP o GIF, fino a 2 MB."],
          [
            "«Modalità del server»",
            "Compare quando il negozio ha modalità server. Gli ordini vanno al server di quella modalità. Per impostazione predefinita «Nessuna modalità specifica, compare in Tutti».",
            "Vedi [Modalità server e reti](#server-modes).",
          ],
          ["«Comandi»", "I comandi della console che consegnano l'acquisto. Vedi [Comandi e variabili](#commands).", `Fino a ${PRODUCT_LIMITS.commands} comandi, ${PRODUCT_LIMITS.action} caratteri in totale.`],
          [
            "«Prezzo»",
            "Il prezzo di una unità nella valuta del negozio. Separa i centesimi con un punto, per esempio 9.99; JPY accetta yen interi. Il modulo avvisa quando una unità costa meno del più piccolo ordine a pagamento.",
            "Dall'unità minima a circa 100.000 dollari statunitensi nella tua valuta, vedi [Valute e lingue](#currencies-languages).",
          ],
          ["«Prezzo originale»", "Mostrato accanto al prezzo, barrato, durante una promozione.", "Facoltativo, deve essere più alto del prezzo."],
          [
            "«Limite per ordine»",
            "Il massimo di unità di questo prodotto in un solo ordine. Inserisci 1 per i rank di cui il giocatore ha bisogno una volta sola.",
            `Facoltativo, da 1 a ${PRODUCT_LIMITS.maxPerOrder}. Se è vuoto, ne sono ammesse 64.`,
          ],
          ["«Mostra nel negozio»", "Se è spento, nasconde il prodotto: i giocatori non possono né vederlo né comprarlo, ma i suoi voucher funzionano ancora.", "Attivo per impostazione predefinita."],
        ],
      },
      { type: "p", text: "Un prodotto senza comandi si può vendere, ma consegnarlo non fa nulla sul server - usalo solo per ciò che consegni tu a mano." },
      { type: "heading", text: "Gestire i prodotti" },
      {
        type: "list",
        items: [
          "La pagina «Prodotti» mostra ogni prodotto con prezzo, prezzo promozionale, primo comando e le etichette «Nascosto» e «Max» (limite per ordine). La ricerca trova i prodotti per nome o per comando.",
          "«Modifica» apre il modulo. «Duplica» in cima al modulo apre una copia con i campi compilati e con « (copia)» aggiunto al nome; la copia nasce solo dopo il salvataggio.",
          "Un cambio di prezzo arriva subito nel negozio. Un giocatore che ha già l'oggetto nel carrello pagherà il nuovo prezzo sulla pagina di Stripe.",
          "Nascondere o eliminare un prodotto lo ritira subito dalla vendita. Un giocatore che lo ha nel carrello vedrà «Non più disponibile, rimosso dal tuo carrello» e potrà pagare il resto.",
          "Eliminare un prodotto elimina anche i suoi voucher. Gli ordini già fatti restano, e quelli non consegnati verranno comunque consegnati con i comandi con cui sono stati acquistati.",
        ],
      },
    ],
  },
  {
    section: "Vendite",
    slug: "import",
    title: "Importare da Tebex o CraftingStore",
    summary: "Sposta categorie e pacchetti in pochi minuti.",
    blocks: [
      {
        type: "p",
        text: "Vieni da Tebex o CraftingStore? Apri «Prodotti» nel negozio e clicca «Importa». quickshop legge il tuo catalogo con la tua chiave, mostra cosa ha trovato e copia i pacchetti scelti nel negozio come prodotti nascosti.",
      },
      {
        type: "steps",
        items: [
          "Scegli Tebex o CraftingStore e incolla la chiave. In Tebex è il «Public token» nel pannello del creatore, in «Developers», «API keys». In CraftingStore è il token di uno dei tuoi server, in «Servers» nel suo pannello.",
          "Clicca «Carica i pacchetti». L'elenco mostra nome, prezzo, descrizione e immagine di ogni pacchetto, raggruppati per categoria, insieme a ciò che quickshop non può copiare.",
          "Seleziona i pacchetti che vuoi e clicca «Importa». I pacchetti con lo stesso nome di un prodotto già presente nel negozio sono deselezionati in partenza.",
          "La pagina successiva mostra cosa serve ancora a ogni prodotto. Aprili uno a uno, aggiungi i comandi, controlla il prezzo e attiva «Mostra nel negozio».",
        ],
      },
      { type: "heading", text: "Cosa viene copiato" },
      {
        type: "table",
        columns: ["Nel vecchio negozio", "In quickshop"],
        rows: [
          ["Nome del pacchetto", `Nome del prodotto, fino a ${PRODUCT_LIMITS.name} caratteri.`],
          ["Prezzo", "Lo stesso numero. Non viene convertito se il vecchio negozio usava un'altra valuta, quindi controllalo."],
          ["Descrizione", `Testo semplice senza formattazione (a capo ed elenchi puntati restano), fino a ${PRODUCT_LIMITS.description} caratteri.`],
          ["Immagine", "Copiata in quickshop quando Tebex o CraftingStore la ospitano da sé e si tratta di un PNG, JPG, WEBP o GIF fino a 2 MB."],
          [
            "Categoria",
            "Una modalità server con lo stesso nome (fino a 40 caratteri) e senza indirizzo interno, quindi può consegnarla qualsiasi server. Una sottocategoria diventa la modalità «Categoria / Sottocategoria» e una modalità esistente con lo stesso nome viene riutilizzata. Un negozio può avere fino a 30 modalità; i prodotti oltre questo limite arrivano senza modalità. Disattiva questa opzione per importare senza modalità.",
          ],
          ["Quantità disattivata (Tebex)", "Limite per ordine uguale a 1."],
        ],
      },
      { type: "heading", text: "Cosa completi a mano" },
      {
        type: "list",
        items: [
          "I comandi. Né Tebex né CraftingStore mettono a disposizione di altre app i comandi dei pacchetti, quindi ogni prodotto arriva senza. Vedi [Comandi e variabili](#commands); il nickname dell'acquirente è {player}.",
          "Gli abbonamenti. quickshop vende acquisti singoli, quindi i pacchetti Tebex disponibili solo in abbonamento non vengono importati; i pacchetti venduti in entrambi i modi arrivano come acquisti singoli.",
          "I pacchetti gratuiti, quelli senza prezzo e i prezzi fuori dall'intervallo del tuo negozio non vengono importati. Regala oggetti gratuiti con un voucher o con un codice promozionale del 100%.",
          "Opzioni, variabili, limiti per giocatore, promozioni e sconti non vengono copiati.",
          "Le immagini ospitate altrove non vengono copiate. Caricale nel modulo del prodotto.",
          "I pacchetti delle categorie dinamiche di Tebex, che Tebex non mostra ad altre app.",
        ],
      },
      {
        type: "note",
        text: `La chiave serve solo per questa importazione. quickshop non la salva né la registra nei log e non cambia nulla nel tuo vecchio negozio. I prodotti importati restano nascosti finché non attivi «Mostra nel negozio», quindi i giocatori non vedranno mai un prodotto senza comandi. Fino a ${MAX_IMPORT_PACKAGES} pacchetti per importazione.`,
      },
    ],
  },
  {
    section: "Vendite",
    slug: "commands",
    title: "Comandi e variabili",
    summary: "Cosa viene eseguito sul server quando l'ordine viene consegnato.",
    blocks: [
      {
        type: "p",
        text: `Un prodotto ha fino a ${PRODUCT_LIMITS.commands} comandi della console. Vengono eseguiti dall'alto in basso nella console del server, una volta per ogni unità acquistata: un carrello con 3 chiavi per le casse eseguirà 3 volte il comando della chiave. Ometti la barra iniziale - l'editor la segnala e propone di toglierla.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variabili" },
      { type: "p", text: "Scrivi { in un comando o apri «Variabili» per inserire una variabile. Sotto ogni comando l'editor mostra come verrà eseguito con valori di esempio." },
      {
        type: "table",
        columns: ["Variabile", "Si sostituisce con", "Esempio"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_IT[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} viene compilato dal plugin sul tuo server; funzionano anche {{player}} e %player%. Le altre le compila quickshop quando viene creato l'ordine, quindi funzionano con qualsiasi versione del plugin. {price} ha due decimali (nessuno per JPY). Tutto il resto tra parentesi graffe viene inviato esattamente come lo scrivi, e l'editor ti avvisa.",
      },
      { type: "heading", text: "Preset" },
      {
        type: "p",
        text: "I preset («Preimpostati») inseriscono un comando già pronto con selezionata la parte che di solito cambi, così basta iniziare a scrivere. Richiedono sul tuo server il plugin indicato accanto. I nomi sono quelli del pannello.",
      },
      {
        type: "table",
        columns: ["Preset", "Plugin", "Comando"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Scorciatoie nell'editor" },
      {
        type: "list",
        items: [
          "Invio aggiunge un nuovo comando sotto e divide la riga nel punto del cursore. Backspace in un comando vuoto lo elimina.",
          "Alt+freccia su e Alt+freccia giù spostano il comando; i pulsanti con le frecce fanno lo stesso.",
          "Incollare più righe crea un comando per riga.",
          "Ctrl+Invio o Cmd+Invio salva il prodotto.",
          "Le tabulazioni e gli altri caratteri di controllo vengono scartati.",
        ],
      },
      { type: "note", text: "I comandi vengono copiati in ogni ordine nel momento in cui viene creato. Modificare il prodotto in seguito non cambia gli ordini che aspettano già la consegna." },
    ],
  },
  {
    section: "Vendite",
    slug: "promo-codes",
    title: "Codici promozionali",
    summary: "Offri sconti con i codici.",
    blocks: [
      { type: "p", text: "Apri «Codici sconto» nel negozio. Compila «Codice», «Sconto %» e, se vuoi, «Utilizzi max», poi crea il codice. Funziona subito nel negozio." },
      {
        type: "table",
        columns: ["Campo", "Regole"],
        rows: [
          ["«Codice»", `Fino a ${MAX_CODE_LENGTH} caratteri, senza spazi, univoco nel negozio. Salvato in maiuscolo; i giocatori possono scriverlo con qualsiasi combinazione di maiuscole e minuscole.`],
          ["«Sconto %»", "Un numero intero da 1 a 100."],
          ["«Utilizzi max»", `Vuoto significa nessun limite, altrimenti da 1 a ${MAX_USES}. Un utilizzo conta quando parte un pagamento con il codice e torna indietro se quel pagamento scade non pagato.`],
        ],
      },
      {
        type: "p",
        text: "Ogni codice ha uno stato «Attivo» o «Esaurito» e una barra di utilizzo. «Modifica» cambia lo sconto e il limite di utilizzi; eliminarlo disattiva subito il codice. Un codice può avere una data di scadenza; se non ce l'ha, eliminalo quando la promozione finisce.",
      },
      { type: "heading", text: "Al pagamento" },
      {
        type: "list",
        items: [
          "I giocatori inseriscono il codice nel campo «Codice promo (facoltativo)» del carrello. Lo sconto compare sulla pagina di pagamento di Stripe.",
          "La percentuale si toglie da ogni prodotto nel carrello, arrotondata per unità. Con Pro e Network un codice può anche togliere un importo fisso o valere solo per alcuni prodotti o categorie.",
          "Un codice 100% rende l'ordine gratuito: salta Stripe, non ha minimo e va subito in consegna.",
          "In tutti gli altri casi il totale scontato deve comunque raggiungere il più piccolo ordine a pagamento della tua valuta.",
        ],
      },
      { type: "heading", text: "Codici con limite di utilizzi" },
      {
        type: "p",
        text: "Quando un giocatore avvia un pagamento con un codice, un utilizzo resta riservato per lui per circa 30 minuti, quindi il codice non viene mai usato più volte di quante ne consenta il limite. Un pagamento abbandonato restituisce l'utilizzo quando Stripe lo fa scadere. Con un codice a limite, un acquirente, riconosciuto dall'indirizzo di rete, può avviare un solo pagamento con quel codice ogni mezz'ora (due per i codici con almeno 20 utilizzi), pagato o no; il tentativo successivo vedrà «Hai già un pagamento aperto con questo codice. Completalo o riprova più tardi.» I pagamenti con un codice a limite offrono solo metodi che si confermano subito, senza bonifici o buoni che si regolano in alcuni giorni.",
      },
      { type: "note", text: "Per questo un codice da 1 utilizzo può sembrare usato per al massimo mezz'ora, quando qualcuno resta sulla pagina di Stripe senza pagare." },
    ],
  },
  {
    section: "Vendite",
    slug: "vouchers",
    title: "Voucher",
    summary: "Codici monouso che regalano un prodotto.",
    blocks: [
      { type: "p", text: "Un voucher è un codice monouso che regala una unità di un prodotto. È utile per concorsi, eventi e per aiutare i giocatori." },
      {
        type: "steps",
        items: [
          "Apri «Voucher» nel negozio. Il negozio deve avere almeno un prodotto.",
          "Scegli «Prodotto» e «Quanti», fino a 50 alla volta, e clicca «Genera».",
          "Copia il codice, o tutti i nuovi codici insieme, e distribuiscili. I codici hanno questo aspetto: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "I giocatori li riscattano sulla pagina del tuo negozio: «Riscatta un buono», poi il codice e il nickname del gioco. Non serve alcun pagamento. quickshop registra un ordine gratuito e il plugin lo consegna come tutti gli altri, eseguendo una volta i comandi del prodotto.",
      },
      {
        type: "list",
        items: [
          "Ogni codice funziona una volta. L'elenco mostra «Pronto» o «Riscattato» e da chi; filtra per «Tutti», «Non riscattato» o «Riscattato».",
          "I voucher funzionano anche per i prodotti nascosti, quindi i premi possono restare fuori dal negozio.",
          "Eliminare un voucher lo disattiva subito. Eliminare un prodotto elimina i suoi voucher.",
          "Il negozio deve essere aperto (serve un tema) perché si possano riscattare i voucher.",
        ],
      },
    ],
  },
  {
    section: "Vendite",
    slug: "storefront",
    title: "La pagina del tuo negozio",
    summary: "Cosa vedono e cosa fanno i giocatori nel negozio.",
    blocks: [
      {
        type: "p",
        text: `Il tuo negozio funziona all'indirizzo /shop/<ID del tuo negozio>${DOMAINS ? " e può funzionare anche sul tuo dominio (vedi [Dominio personalizzato](#custom-domain))" : ""}. Il layout dipende dal tema. Le sezioni sono lo slogan, l'indirizzo del server con il numero di giocatori, il MOTD, i prodotti (con la navigazione per modalità server, se le usi) e i migliori acquirenti.`,
      },
      { type: "heading", text: "Comprare" },
      {
        type: "steps",
        items: [
          "Il giocatore aggiunge i prodotti al carrello. Il pulsante + si ferma al limite per ordine di quel prodotto.",
          "Nel carrello inserisce il nickname del gioco e, se ce l'ha, un codice promozionale, poi clicca «Vai alla cassa».",
          "Paga sulla pagina di pagamento di Stripe, nella lingua e nella valuta del tuo negozio, con i [metodi di pagamento](#payment-methods) che Stripe gli propone.",
          "Quando torna nel negozio vede «Ordine completato. Gli articoli verranno consegnati nel gioco dopo la conferma del pagamento.» L'ordine viene registrato quando Stripe conferma il pagamento, anche se il giocatore chiude la scheda, e quickshop invia all'acquirente un'e-mail di conferma con il link alla ricevuta di Stripe (e alla fattura, quando «FATTURE PER GLI ACQUIRENTI» è attivo).",
          "Il plugin consegna l'acquisto sul tuo server, di solito in pochi secondi. Vedi [Come funziona la consegna](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Il nickname deve avere da 3 a 16 lettere, cifre o trattini bassi - come i nomi di Java Edition. Il negozio lo controlla prima del pagamento o del riscatto del voucher, nella lingua del negozio; i nomi Bedrock con spazi o con un punto iniziale vengono rifiutati.",
          "Finché il totale del carrello è inferiore al più piccolo ordine a pagamento della tua valuta, la finestra di pagamento lo segnala.",
          "Un ordine può contenere fino a 20 prodotti diversi e fino a 64 unità di ciascuno.",
          "Il carrello viene salvato nel browser del giocatore, quindi resta anche dopo aver ricaricato la pagina.",
          "Quando usi le modalità server, un solo carrello può contenere prodotti di modalità con indirizzi server diversi. L'ordine viene allora diviso in una parte per server e il plugin di ogni server consegna solo la propria parte, quindi imposta serverInternalIp su ogni backend.",
          "I pagamenti che si confermano in alcuni giorni, per esempio gli addebiti diretti, vengono consegnati quando Stripe li conferma.",
        ],
      },
      { type: "heading", text: "Migliori acquirenti" },
      {
        type: "p",
        text: "La sezione «Migliori acquirenti» mostra i cinque giocatori che hanno speso di più nel negozio, con le loro skin e i totali nella valuta del negozio. Gli ordini rimborsati e quelli pagati in una valuta che il negozio non usa più non contano. La visibilità della sezione dipende dal tema.",
      },
      { type: "heading", text: "Note legali in piccolo" },
      {
        type: "p",
        text: "Il piè di pagina di ogni negozio contiene la frase «quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.» (in inglese, nella formulazione richiesta da Mojang) e i link a termini, informativa sulla privacy e informativa sui cookie. Accanto al pulsante di pagamento il giocatore viene informato che compra da te, il proprietario del negozio, e che quickshop gestisce il pagamento.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Vendite",
    slug: "themes",
    title: "Temi",
    summary: "Cambia l'aspetto del tuo negozio.",
    blocks: [
      {
        type: "p",
        text: "Apri «Temi» nel menu del pannello per sfogliare il negozio dei temi. Cerca per nome, autore, descrizione o tag, filtra per «Tutti», «Gratuiti», «Premium», «In uso» o tag e ordina per «Consigliati», «Nome dalla A alla Z» o «Versione più recente».",
      },
      {
        type: "p",
        text: "Apri un tema per vedere gli screenshot, l'anteprima dal vivo e il confronto affiancato («Confronta affiancati»). In «INSTALLA SU UN NEGOZIO» scegli il negozio e, se il tema ce l'ha, la palette di colori, poi conferma. Il negozio cambia subito; prodotti, ordini e impostazioni restano invariati.",
      },
      {
        type: "list",
        items: [
          "Installare il primo tema apre il nuovo negozio ai giocatori.",
          "Solo il proprietario del negozio può installare un tema o cambiare la palette. I membri del team possono guardare l'anteprima ma non installare.",
          `Una palette è un altro insieme di colori per lo stesso layout. Un tema ha una palette predefinita e fino a ${MAX_PALETTES} aggiuntive. Cambi palette in qualsiasi momento in «Impostazioni» del negozio.`,
          "Un tema segnato «Ritirato» continua a funzionare dove è installato, ma dopo essere passati a un altro non si può tornare a esso.",
        ],
      },
      { type: "heading", text: "Temi premium" },
      {
        type: "p",
        text: "I temi segnati nel negozio dei temi come «Premium», oggi Forge, Nebula, Obsidian, Prism e Realm, sono inclusi nei piani Pro e Network dell'account del proprietario del negozio, pagati o assegnati.",
      },
      {
        type: "list",
        items: [
          "Gli account Free possono aprirli, vedere l'anteprima dal vivo e confrontarli, ma non possono installarli.",
          "Nessun piano permette di usare un tema premium come punto di partenza in «Progetta il tuo», e una bozza iniziata da un tema simile non si può inviare.",
          "Look funziona sui temi premium come su ogni altro.",
          "Quando il piano a pagamento del proprietario finisce, i suoi negozi conservano il tema premium ma mostrano l'aspetto predefinito finché il proprietario non ha di nuovo Pro o Network.",
          "Lo stesso vale quando finisce un Pro o Network assegnato.",
        ],
      },
      { type: "note", text: "Anche un negozio il cui tema è stato rimosso dall'autore continua a funzionare con l'aspetto predefinito. Puoi installare un altro tema in qualsiasi momento." },
    ],
  },
  {
    section: "Vendite",
    slug: "look",
    title: "Aspetto (Look)",
    summary: "Adatta il negozio a te su qualsiasi tema.",
    blocks: [
      {
        type: "p",
        text: "Apri «Aspetto» nel menu del negozio o «Personalizza l'aspetto» in «Impostazioni» del negozio. Look cambia questo solo negozio sopra il tema, senza dover costruire un tema tuo, e funziona con qualsiasi tema, anche premium, con qualsiasi piano. Può cambiarlo solo il proprietario del negozio; i membri del team lo vedono in sola lettura.",
      },
      {
        type: "list",
        items: [
          "«Colori»: le palette del tema e i tuoi colori di accento ed evidenziazione. Accanto all'accento vedi quanto è leggibile sullo sfondo della pagina.",
          "«Tipografia»: i font del testo e dei titoli.",
          "«Intestazione»: lo stile dell'intestazione, l'intestazione fissa e lo stile della sezione iniziale.",
          "«Prodotti»: layout, numero di colonne, stile delle schede, scheda prodotto e etichetta del prezzo.",
          "«Navigazione e pulsanti»: la navigazione per categorie, lo stile e la forma dei pulsanti.",
          "«Sezioni»: l'ordine delle sezioni del negozio.",
          "«Piè di pagina e movimento»: lo stile del piè di pagina e le animazioni di ingresso.",
        ],
      },
      {
        type: "p",
        text: "L'anteprima accanto alle impostazioni è il tuo vero negozio con i tuoi prodotti, su computer o telefono. Le modifiche si vedono lì subito, e i giocatori le vedranno solo dopo che clicchi «Salva» (Ctrl+S). «Predefinito del tema» accanto a un'impostazione ripristina il valore del tema; «Reimposta tutto» cancella tutte le modifiche. Se esci con modifiche non salvate ti viene chiesta conferma.",
      },
      { type: "note", text: "Il tuo Look resta dopo un cambio di palette e dopo un aggiornamento del tema. Vale per il tema che il negozio usa in quel momento, quindi dopo un cambio di tema controlla di nuovo Look." },
    ],
  },
  {
    section: "Vendite",
    slug: "theme-editor",
    title: "Progetta un tuo tema",
    summary: "Costruisci un tema e invialo al negozio dei temi.",
    blocks: [
      {
        type: "p",
        text: "Clicca «Progetta il tuo» nel negozio dei temi. Le bozze le vedi solo tu e non cambiano mai il negozio in funzione; puoi averne fino a 20. Parti da «Vuoto» o da un tema gratuito. I temi premium non possono essere un punto di partenza con nessun piano, e una bozza iniziata da un tema simile non si può inviare.",
      },
      {
        type: "p",
        text: "L'editor raggruppa tutte le opzioni: «Dettagli» (nome, slug, descrizione, versione, tag), «Colori», «Palette», «Tipografia», «Layout» (intestazione, sezione iniziale, layout e colonne dei prodotti, ordine delle sezioni), «Componenti» (pulsanti, campi, schede, arrotondamenti, movimento), «Responsive» e «CSS personalizzato». L'anteprima accanto usa prodotti di esempio nelle larghezze di computer, tablet e telefono. Le modifiche si salvano da sole, Ctrl+S / Cmd+S salva subito e «Torna alla base» torna al tema da cui è partita la bozza.",
      },
      { type: "heading", text: "Regole del CSS personalizzato" },
      {
        type: "list",
        items: [
          "Ogni selettore inizia con .qs-store e usa le classi del negozio stesso. Niente id, niente * e niente !important.",
          "Non consentiti: url(), @import, @font-face, position fixed o sticky, content tra virgolette e tutto il resto che carica file.",
          "@media è l'unica regola @, con al massimo 4 query in una regola. Le regole @ non si possono annidare.",
          "Fino a 64 KB di CSS. Gli errori sono elencati sotto l'editor insieme a cosa correggere.",
        ],
      },
      { type: "heading", text: "Come arrivare al negozio dei temi" },
      {
        type: "p",
        text: "Una bozza non si può installare direttamente su un negozio. Collega GitHub («Collega GitHub»), poi «Invia per la revisione»: quickshop apre una pull request nel repository pubblico quickshop-themes con il tuo nome su GitHub. Il tema passa per «Inviato», «In verifica», «Approvato» e «Pubblicato»; un rifiuto arriva con una nota e sblocca la bozza per le modifiche. Dopo la pubblicazione è un tema gratuito nel negozio, che chiunque, anche tu, può installare. «Aggiorna lo stato» in «I miei invii» controlla la pull request; chiuderla su GitHub ritira l'invio.",
      },
      {
        type: "p",
        text: "Per ritirare un tema, eliminalo dalle bozze o usa «Richiedi l'eliminazione» in «I miei invii». Un tema pubblicato sparisce subito dal negozio dei temi e viene eliminato dopo la conferma di un amministratore; i negozi che lo usano passano all'aspetto predefinito.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Piattaforme supportate",
    summary: "Su quali server, proxy e versioni funziona il plugin.",
    blocks: [
      {
        type: "p",
        text: "Un solo file JAR del plugin supporta tutte le piattaforme. È compilato per Java 8, quindi si carica sia su server vecchi sia su quelli nuovi; solo la parte per Velocity richiede Java 17. È supportato solo Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Piattaforma", "Versioni", "Dove installarlo"],
        rows: [
          ["Spigot e Paper e i loro fork", "Minecraft 1.8.8 e successivi", "Su ogni server che consegna ordini."],
          ["Folia", "1.20.1 e successivi", "Su ogni server che consegna ordini. Il plugin riconosce da solo Folia e usa i suoi scheduler."],
          ["Velocity", "Compilato per l'API Velocity 3.4, Java 17", "Facoltativo, sul proxy, per i prodotti i cui comandi sono comandi del proxy. I server backend hanno comunque bisogno del plugin."],
          ["BungeeCord e Waterfall", "Nessun plugin sul proxy", "Non sul proxy. Installalo su ogni server backend."],
        ],
      },
      {
        type: "p",
        text: "Il negozio accetta solo nickname di Java Edition: da 3 a 16 lettere, cifre o trattini bassi. I nomi con spazi o con un punto iniziale, che hanno spesso i giocatori Bedrock, vengono rifiutati.",
      },
      { type: "heading", text: "Reti BungeeCord e Waterfall" },
      {
        type: "steps",
        items: [
          "Lascia il proxy com'è. Non esiste una versione del plugin per BungeeCord o Waterfall.",
          "Metti lo stesso file JAR nella cartella plugins di ogni server backend che deve consegnare ordini, con lo stesso shopId e la stessa chiave API su ciascuno.",
          "Nel negozio aggiungi una modalità server per ogni backend con il suo indirizzo interno e imposta su ogni backend serverInternalIp su quell'indirizzo.",
          "Assegna una modalità a ogni prodotto, così ogni ordine viene eseguito sul suo backend. Vedi [Modalità server e reti](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "I comandi vengono sempre eseguiti nella console del server backend. Un premio per tutti i server della rete richiede un comando che funzioni dal backend, per esempio un comando di LuckPerms quando LuckPerms condivide i dati tra i tuoi backend.",
      },
      { type: "heading", text: "Reti Velocity" },
      {
        type: "p",
        text: "Installa il plugin su ogni backend, come sopra. Puoi mettere lo stesso file JAR anche sul proxy Velocity per i prodotti i cui comandi sono comandi del proxy, e dare al proxy una modalità tutta sua. Vedi [Installazione del plugin](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Installazione del plugin",
    summary: "Collega il server a quickshop.",
    blocks: [
      {
        type: "p",
        text: "Il plugin gira sul tuo server, chiede a intervalli regolari a quickshop gli ordini pagati ed esegue i loro comandi. Un solo file JAR funziona su Spigot, Paper e i loro fork da Minecraft 1.8.8, su Folia dalla 1.20.1 e sul proxy Velocity (compilato per l'API Velocity 3.4, Java 17). Con BungeeCord e Waterfall installalo sui server backend, non sul proxy (vedi [Piattaforme supportate](#platforms)). Lo scarichi con il pulsante «Scarica» sulla pagina del negozio o dalle release del plugin su GitHub.",
      },
      {
        type: "steps",
        items: [
          "Metti il file JAR nella cartella plugins del server e avvia il server una volta, così crea plugins/quickshop/config.yml.",
          "Crea una chiave API: «Crea una chiave per questo negozio» nella pagina «Impostazioni» del negozio (funziona solo per quel negozio) oppure «Nuova chiave» nella pagina «Account» (funziona per ogni negozio che possiedi o che aiuti a gestire). Copiala subito - viene mostrata una sola volta.",
          "Copia l'ID del negozio con il pulsante «Copia ID» nella stessa pagina «Impostazioni».",
          "Incolla entrambi in config.yml come shopId e apiKey.",
          "Digita /quickshop reload o riavvia il server.",
          "Digita /quickshop test. La risposta «Connected to the API successfully.» significa che è tutto pronto.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<la chiave copiata>'" },
      {
        type: "p",
        text: "/quickshop test richiede il permesso quickshop.test, che gli operatori hanno per impostazione predefinita, e funziona anche dalla console. «Couldn't connect. Check your shopId and apiKey.» significa che quickshop ha rifiutato quella coppia: la chiave è errata o eliminata, l'ID del negozio ha un errore di battitura o la chiave appartiene a un altro negozio. Lo stesso messaggio compare quando quickshop risponde con un errore, quindi se entrambi sono corretti riprova un po' più tardi. Oltre 20 test al minuto per un negozio danno «quickshop is rate limiting this shop right now.» con l'indicazione di quanto aspettare.",
      },
      {
        type: "p",
        text: "«Impostazioni» e la pagina «Account» mostrano quando il plugin si è collegato l'ultima volta a quickshop: «Plugin connected, last seen ...», «Last contact ...» (più di un giorno fa, quindi il server è probabilmente spento) oppure «Nessun plugin si è ancora collegato». Una chiave con la scritta «Mai usata» non ha mai raggiunto quickshop.",
      },
      {
        type: "note",
        text: "Tieni segreta la chiave API. quickshop conserva solo la sua impronta, per questo la chiave completa si vede una sola volta. Se la perdi, eliminala nella pagina «Account» e creane una nuova.",
      },
      { type: "heading", text: "Sul proxy Velocity" },
      {
        type: "p",
        text: "Lo stesso file JAR funziona anche sul proxy, per i prodotti i cui comandi sono comandi del proxy, per esempio lpv user {player} parent add vip per LuckPerms su Velocity. I server backend consegnano comunque i propri ordini con il file JAR nella propria cartella plugins.",
      },
      {
        type: "steps",
        items: [
          "Metti il file JAR nella cartella plugins del proxy e avvia il proxy una volta, così crea plugins/quickshop/config.yml.",
          "Compila shopId e apiKey allo stesso modo. Il proxy può usare la stessa chiave dei backend.",
          "Digita /quickshopv reload, poi /quickshopv test.",
        ],
      },
      { type: "p", text: "Il proxy esegue ogni comando nella propria console. Quando gli ordini li consegnano anche i backend, dai al proxy una modalità server tutta sua, vedi [Modalità server e reti](#server-modes)." },
      {
        type: "note",
        text: "Su Folia non serve impostare nulla di più: il plugin riconosce da solo Folia e usa i suoi scheduler delle regioni. Folia esegue ogni comando della console nella regione globale, quindi un comando del prodotto che cambia qualcosa a un giocatore deve gestire Folia da sé.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Configurazione del plugin",
    summary: "Ogni opzione di config.yml e ogni comando.",
    blocks: [
      {
        type: "p",
        text: "La configurazione è in plugins/quickshop/config.yml. Le chiavi mancanti o scritte male tornano ai valori predefiniti all'avvio e dopo /quickshop reload, che applica subito anche il nuovo intervallo di controllo. Su Velocity il plugin non sovrascrive mai config.yml, quindi i tuoi commenti restano: una chiave mancante o errata viene scritta nel log all'avvio e dopo /quickshopv reload, e il plugin usa il valore predefinito.",
      },
      {
        type: "table",
        columns: ["Chiave", "Cosa fa", "Predefinito"],
        rows: [
          ["shopId", "Il negozio per cui questo server consegna gli ordini. Copialo da «Impostazioni» del negozio.", "vuoto"],
          ["apiKey", "La chiave API di questo negozio. Finché uno dei due è vuoto, il plugin non chiede nulla.", "vuoto"],
          [
            "serverInternalIp",
            "Solo nelle reti: l'indirizzo interno della modalità di questo server, esattamente come nella modalità, per esempio 10.0.0.5:25565, oppure proxy sul proxy Velocity che consegna ordini. Su un server singolo lascia vuoto.",
            "vuoto",
          ],
          ["checkIntervalSeconds", "Ogni quanto chiedere i nuovi ordini, in secondi.", "5, minimo 3"],
          [
            "deliverToOfflinePlayers",
            "true consegna anche quando l'acquirente è offline; false tiene l'ordine finché l'acquirente non è online: su Spigot, Paper e Folia su quel server, su Velocity su qualsiasi server della rete. Vedi [Come funziona la consegna](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true annuncia l'acquisto a tutti, su Velocity a ogni giocatore della rete; false avvisa solo l'acquirente e, se è offline, nessuno.", "true"],
          ["boughtMessage", "Le righe inviate all'acquisto. %player% è l'acquirente e %item% è il prodotto. Una lista vuota non invia nulla.", "messaggio di 4 righe"],
          ["debug", "Più dettagli nel log del server.", "false"],
          ["update-check.enabled", "Cerca su GitHub una release più recente del plugin. I risultati vanno solo nella console.", "true"],
          ["update-check.interval-hours", "Ore tra un controllo e l'altro; 0 controlla solo all'avvio.", "24, nell'intervallo da 1 a 720"],
          ["update-check.download", "In più scarica e verifica un file JAR più recente in plugins/quickshop/updates/. Lo sostituisci tu a mano.", "false"],
        ],
      },
      { type: "heading", text: "Comandi" },
      {
        type: "table",
        columns: ["Comando", "Cosa fa", "Permesso"],
        rows: [
          ["/quickshop help", "Elenca i comandi. /qs è un alias più corto di /quickshop.", "nessuno"],
          ["/quickshop test", "Verifica che shopId e apiKey formino una coppia valida.", "quickshop.test (operatori)"],
          ["/quickshop reload", "Ricarica config.yml.", "quickshop.reload (operatori)"],
          ["/quickshopv help, test, reload", "Gli stessi comandi sul proxy Velocity, per non coprire mai /quickshop sui backend. /qsv è un alias più corto.", "gli stessi permessi"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin dà entrambi i permessi. Velocity non ha operatori, quindi assegnali lì con un plugin dei permessi, per esempio LuckPerms; la console del proxy può sempre eseguire questi comandi. Il plugin si collega sempre a https://quickshop.kotelek.dev; non c'è un indirizzo da impostare. La vecchia chiave apiBaseUrl viene ignorata, e Spigot, Paper e Folia la tolgono anche dalla configurazione.",
      },
      { type: "heading", text: "Aggiornamenti" },
      {
        type: "p",
        text: "Quando update-check.enabled è attivo, il plugin chiede a GitHub l'ultima release del plugin quickshop, saltando le release di prova, e scrive nella console solo quando ce n'è una più recente. Niente cambia da solo.",
      },
      {
        type: "p",
        text: "Con update-check.download: true il plugin scarica anche il nuovo file JAR in plugins/quickshop/updates/ e lo verifica: SHA-256 con il checksum che GitHub pubblica per la release (saltato quando la release non ce l'ha), la dimensione e che sia davvero un file di plugin. Non sostituisce mai il file JAR in uso. Per aggiornare, ferma il server, sostituisci il file JAR nella cartella plugins e riavvia il server.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Come funziona la consegna",
    summary: "Cosa succede dopo un acquisto.",
    blocks: [
      {
        type: "p",
        text: "Quando Stripe conferma il pagamento, quickshop registra l'ordine insieme ai suoi comandi. Ogni pochi secondi (checkIntervalSeconds) il plugin chiede gli ordini non consegnati, ne prende in carico ciascuno (quickshop lo segna subito come consegnato, così nessun altro server lo prende), poi esegue i suoi comandi nella console. Un ordine pagato di solito arriva nel gioco in pochi secondi.",
      },
      {
        type: "list",
        items: [
          "Server spento al momento dell'acquisto: l'ordine aspetta in quickshop e viene consegnato alla prossima richiesta del plugin.",
          "Acquirente offline: per impostazione predefinita l'ordine viene consegnato comunque. Vedi sotto «Quando l'acquirente è offline».",
          "Ogni comando di ogni prodotto viene eseguito una volta per unità acquistata, uno dopo l'altro, al massimo 50 comandi per tick del server. Un comando che fallisce finisce nel log e gli altri vengono eseguiti comunque.",
          "Dopo un acquisto il plugin invia boughtMessage a tutti o solo all'acquirente.",
          "Sul proxy Velocity gli ordini vengono eseguiti uno dopo l'altro nella console del proxy, e un comando che dura più di 30 secondi viene scritto nel log prima che parta il successivo.",
          "Un ordine il cui nickname non è un nome Minecraft valido non viene mai eseguito e resta non consegnato; finisce nel log una volta.",
          "Gli ordini rimborsati non vengono mai consegnati. Un ordine con una contestazione aperta viene trattenuto finché Stripe non chiude la contestazione.",
        ],
      },
      { type: "heading", text: "Quando l'acquirente è offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, l'impostazione predefinita, esegue i comandi anche quando l'acquirente non è online. Un comando che richiede un giocatore nel gioco, per esempio give, non funziona se è offline, quindi usa comandi che funzionano per giocatori offline, per esempio quelli di LuckPerms.",
          "Con false il plugin lo controlla prima di prendere in carico: l'ordine di un acquirente offline resta in quickshop come «In attesa» e viene riesaminato alle richieste successive, e consegnato quando il plugin lo incontra mentre l'acquirente è online.",
          "Su Spigot, Paper e Folia online significa su quel server, quindi in una rete l'acquirente deve essere sul backend che consegna l'ordine. Sul proxy Velocity significa su qualsiasi server della rete.",
          "Questa impostazione è separata per ogni server, nel suo config.yml, e riguarda ogni ordine che quel server consegna. Non si può impostare per un singolo prodotto.",
          "Se l'acquirente esce tra la presa in carico e l'esecuzione dei comandi, l'ordine aspetta nel registro delle consegne del plugin, anche se il pannello mostra già «Consegnato», e viene eseguito quando torna. Quando 256 ordini simili riempiono il registro, i più vecchi vengono consegnati comunque, con un avviso nella console.",
        ],
      },
      { type: "heading", text: "Presa in carico una sola volta" },
      {
        type: "p",
        text: "Ogni presa in carico ha un token che il plugin scrive in plugins/quickshop/delivery-journal.json prima di chiedere. Se la risposta alla presa in carico si perde per strada, il plugin prende di nuovo in carico l'ordine con lo stesso token. Se il server si blocca a metà di un ordine, il plugin continua dall'ultimo comando registrato, e il comando in esecuzione al momento del blocco non viene ripetuto: il log del server lo indica, così puoi controllarlo ed eseguirlo tu. Un ordine il cui registro va perso dopo la presa in carico viene segnato come consegnato ma non viene eseguito, perciò tieni plugins/quickshop su un disco che sopravvive al riavvio. Un altro server, o una presa in carico senza token, riceve la risposta che l'ordine è già stato consegnato. Non modificare il registro mentre il server è in funzione.",
      },
      {
        type: "note",
        text: "Il plugin legge gli ordini a pagine di al massimo 50 elementi e al massimo 512 KiB. Un ordine troppo grande per una pagina viene elencato senza comandi e non viene mai preso in carico: esegui tu i suoi comandi, poi usa «Segna come consegnato» nell'ordine. Gli ordini dopo di lui vengono consegnati normalmente.",
      },
      { type: "p", text: "La pagina dell'ordine nel pannello mostra «Consegnato» con l'ora oppure «Non consegnato», il server a cui l'ordine è destinato e i comandi esatti che contiene." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Modalità server e reti",
    summary: "Instradare gli ordini in una rete BungeeCord, Waterfall o Velocity.",
    blocks: [
      {
        type: "p",
        text: "Hai una rete con più server backend - SkyBlock, BedWars e così via - dietro BungeeCord, Waterfall o Velocity? Apri «Modalità del server» nel negozio e aggiungi una modalità per ciascuno: logo, «Nome della modalità» e «Indirizzo interno» di quel server backend.",
      },
      {
        type: "steps",
        items: [
          "Aggiungi una modalità per server backend, ognuna con il suo indirizzo interno, per esempio 10.0.0.5:25565.",
          "Installa il plugin su ogni server backend, con lo stesso shopId.",
          "Nella configurazione di ogni server imposta serverInternalIp sull'indirizzo di quel server. Deve corrispondere esattamente alla modalità - stesso testo, stesse maiuscole e minuscole, stessa porta.",
          "Assegna a ogni prodotto un «Modalità del server».",
        ],
      },
      {
        type: "p",
        text: "Ogni ordine viene instradato all'indirizzo della modalità dei suoi prodotti, e un backend esegue solo gli ordini instradati a lui. Nel negozio i giocatori scelgono una modalità e vedono i suoi prodotti; le modalità senza prodotti non vengono mostrate. Un solo carrello può contenere prodotti di più modalità; l'ordine viene allora diviso in una parte per server.",
      },
      {
        type: "p",
        text: "Se una modalità cambia durante un pagamento, un ordine pagato può contenere prodotti per più server. quickshop lo divide allora: ogni server riceve solo i comandi dei suoi prodotti, come consegna separata, e l'ordine ha lo stato «Consegnato» quando ogni parte è stata consegnata. La pagina dell'ordine elenca le parti in «CONSEGNE». Funziona con qualsiasi versione del plugin.",
      },
      { type: "heading", text: "Consegna sul proxy Velocity" },
      {
        type: "p",
        text: "Su Velocity il plugin può girare anche sul proxy stesso, per i prodotti i cui comandi sono comandi del proxy, per esempio lpv user {player} parent add vip. Aggiungi una modalità per il proxy con un indirizzo interno, per esempio proxy, imposta serverInternalIp: 'proxy' nel config.yml del proxy e assegna la modalità a ogni prodotto. Senza questo il proxy può prendere in carico un ordine destinato a un backend, e un comando come give non esiste nella console del proxy.",
      },
      {
        type: "p",
        text: "Il proxy esegue solo gli ordini della sua modalità e gli ordini senza modalità, e considera online l'acquirente quando è su qualsiasi server della rete. I backend mantengono le loro modalità come sopra.",
      },
      { type: "heading", text: "Regole da conoscere" },
      {
        type: "list",
        items: [
          "Un prodotto senza modalità («Nessuna modalità specifica, compare in Tutti») non ha un indirizzo. I suoi ordini vanno al backend che li prende in carico per primo. In una rete assegna una modalità a ogni prodotto, a meno che possa consegnarlo qualsiasi server.",
          "Un backend con serverInternalIp vuoto esegue ogni ordine, anche quelli instradati ad altri server. In una rete impostalo su ogni backend.",
          "Una modalità senza indirizzo interno funziona come nessuna modalità: i suoi ordini li consegna qualsiasi server. Usala per raggruppare i prodotti nel negozio senza instradare gli ordini.",
          "Cambiare l'indirizzo di una modalità sposta i suoi ordini in attesa al nuovo indirizzo, e il pannello dice quanti erano. Gli ordini che il plugin ha già preso in carico restano dove sono stati eseguiti. Imposta anche serverInternalIp sul server al nuovo indirizzo. Se un'altra modalità usa ancora il vecchio indirizzo, si spostano solo gli ordini composti esclusivamente da prodotti di quella modalità.",
          "Eliminare una modalità sposta i suoi prodotti in «Tutti», senza modalità.",
          "Fino a 30 modalità per negozio, nomi fino a 40 caratteri, indirizzi fino a 100.",
        ],
      },
      { type: "note", text: "Un server singolo non ha bisogno di nulla di tutto questo - lascia vuoto «Modalità del server» e serverInternalIp, e ogni ordine verrà consegnato su quell'unico server." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Contatore giocatori in tempo reale",
    summary: "Mostra quanti giocatori sono online.",
    blocks: [
      {
        type: "p",
        text: "In «Impostazioni» del negozio imposta «Indirizzo del network» - l'indirizzo pubblico con cui i giocatori entrano (in una rete il tuo proxy, per esempio play.tuoserver.it). La pagina del negozio mostrerà allora quanti giocatori sono online e il pulsante «Copia IP». Lascia vuoto per nascondere entrambi.",
      },
      {
        type: "p",
        text: "Il numero viene da un servizio pubblico sullo stato dei server Minecraft, viene tenuto in memoria per circa un minuto e si aggiorna da solo mentre la pagina è aperta. Quando il server non è raggiungibile il numero si nasconde e si vede solo l'indirizzo.",
      },
      { type: "note", text: "È l'indirizzo pubblico, non l'indirizzo interno di una modalità server." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Chiavi API",
    summary: "Cosa può fare una chiave e quale API sta dietro al plugin.",
    blocks: [
      {
        type: "table",
        columns: ["Chiave", "Dove", "Funziona per"],
        rows: [
          ["Chiave del negozio", "«Impostazioni» del negozio, «Crea una chiave per questo negozio»", "Solo quel negozio."],
          ["Chiave dell'account", "«Account», «Chiavi API», «Nuova chiave»", "Ogni negozio che possiedi o che aiuti a gestire, ora e in futuro."],
        ],
      },
      {
        type: "list",
        items: [
          "Puoi avere fino a 10 chiavi e crearne fino a 10 all'ora. Una chiave ha 64 caratteri; quickshop conserva solo la sua impronta e i primi 8 caratteri, per questo la si vede per intero una sola volta.",
          "La pagina «Account» elenca ogni chiave con l'ambito («Tutti i tuoi negozi» oppure «Solo» e il nome del negozio) e la data dell'ultimo utilizzo. Una chiave eliminata lì smette subito di funzionare.",
          "Una chiave può solo elencare gli ordini non consegnati, prenderli in carico, segnalare un comando non riuscito e testare la connessione. Non cambia prodotti, non fa rimborsi e non vede i bonifici.",
          "L'accesso viene verificato a ogni richiesta: la chiave smette di funzionare per un negozio che lasci. Le chiavi vengono eliminate insieme all'account e le chiavi del negozio insieme al negozio.",
        ],
      },
      { type: "heading", text: "Per i tuoi strumenti" },
      { type: "p", text: "Il plugin usa quattro endpoint e puoi chiamarli anche tu. Invia la chiave nell'header x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Cosa fa"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Verifica la chiave e l'ID del negozio. Risponde con il nome del negozio."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Ordini non consegnati, non rimborsati e senza contestazione, dal più vecchio: id, product, nickname, server e actions (comandi). Facoltativi limit (da 1 a 50), ip (solo ordini per quell'indirizzo o senza indirizzo e la parte di quel server negli ordini per più server) e cursor (next_cursor della pagina precedente).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Prende in carico un ordine: JSON { shop_id, order_id, claim_token }. Risponde claimed: true, 409 already_delivered, refunded, disputed o oversized, 404 Order not found oppure 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Un ordine i cui prodotti vanno a più server viene elencato come una voce per server, con ID <order id>~<part>; ognuna la prendi in carico come un ordine normale. Prendere in carico il solo ID dell'ordine viene rifiutato con il codice 409.",
      },
      {
        type: "p",
        text: "Errori: 400 per shop_id, order_id o claim_token mancante o errato, 401 Missing API key o Invalid API key, 404 No shop with that id for this key e 429 con l'header Retry-After (in secondi) quando un negozio chiede troppo spesso: 20 test, 180 elenchi di ordini e 300 prese in carico al minuto, in comune per tutti i server del negozio. Ultimo utilizzo e ultimo contatto cambiano solo per le richieste che superano il controllo della chiave e del limite.",
      },
      { type: "heading", text: "Segnalazioni dai plugin più recenti" },
      { type: "p", text: "Le versioni più recenti del plugin possono comunicare a quickshop qualcosa in più. È tutto facoltativo: le versioni del plugin precedenti alla 1.10.0 non inviano nulla di tutto ciò e funzionano come prima. La richiesta degli ordini può aggiungere questi parametri, che quickshop salva al massimo una volta al minuto per server e mostra nella pagina «Server» del negozio. Un valore che non riesce a leggere viene scartato e la richiesta risponde come al solito." },
      {
        type: "table",
        columns: ["Parametro", "Valore"],
        rows: [
          ["players", "Giocatori online, un numero intero fino a 100.000."],
          ["max_players", "Posti per i giocatori, un numero intero fino a 100.000. Se players è più alto, players viene scartato."],
          ["platform", "Il software del server, per esempio Paper 1.21.4: fino a 40 lettere, cifre, spazi e . _ ( ) + / -"],
          ["version", "La versione del plugin: fino a 32 lettere, cifre e . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail segnala che l'esecuzione di un ordine non è riuscita: JSON { shop_id, order_id, claim_token, error }, dove order_id può essere una voce <order id>~<part>. Con il token della presa in carico di un ordine o di una parte, l'ordine torna non consegnato con l'errore e non viene eseguito di nuovo finché il venditore non ritenta la consegna o non lo segna come consegnato. Senza token, un ordine non ancora preso in carico resta in attesa, quindi il plugin lo riprova a una richiesta successiva. Il venditore vede l'errore nella pagina dell'ordine come «ULTIMO ERRORE» e nella sua cronologia. Lo stesso errore segnalato di nuovo viene registrato una sola volta. Risponde recorded: true o false, 409 already_delivered, refunded o disputed, oppure 404 Order not found, e accetta 120 segnalazioni al minuto per negozio." },
    ],
  },

  {
    section: "Ordini e denaro",
    slug: "orders",
    title: "Ordini",
    summary: "Segui ogni vendita dal pagamento alla consegna.",
    blocks: [
      {
        type: "p",
        text: "Apri «Ordini» nel negozio per vedere i suoi ordini dal più recente, oppure «Ultimi ordini» nella home del pannello per tutti i tuoi negozi. Se ne caricano 100 alla volta; «Carica ordini più vecchi» in fondo all'elenco ne carica altri 100. Cerca per prodotto, giocatore o ID dell'ordine e filtra per stato, tra gli ordini caricati. I riquadri contano gli ordini dell'elenco e «Ricavi trattenuti in questo elenco» somma quelli non rimborsati, separatamente per ogni valuta.",
      },
      {
        type: "table",
        columns: ["Stato", "Significato"],
        rows: [
          ["«In attesa»", "Pagato, in attesa che il plugin lo consegni."],
          ["«Consegnato»", "Il plugin ha preso in carico l'ordine ed esegue i suoi comandi nel gioco."],
          ["«Non riuscito»", "Un comando non è riuscito sul server. Risolvi la causa, poi usa «Ritenta la consegna» o segna l'ordine come consegnato."],
          ["«Trattenuto»", "Trattenuto perché il pagamento è contestato. Il plugin non lo consegna finché Stripe non chiude la contestazione."],
          ["«Rimborsato»", "I soldi sono tornati all'acquirente. Non entra nei totali e non verrà mai consegnato."],
        ],
      },
      {
        type: "p",
        text: "La pagina dell'ordine mostra il nickname del gioco, l'e-mail dell'acquirente da Stripe, il totale, l'ora dell'ordine e della consegna, il server a cui l'ordine è instradato, l'ID dell'ordine e i comandi di consegna. Gli ordini gratuiti da un codice 100% o da un voucher hanno totale 0 e non hanno e-mail.",
      },
      { type: "heading", text: "Segna come consegnato" },
      {
        type: "p",
        text: "Il proprietario del negozio può chiudere a mano un ordine in attesa: quando ha consegnato lui stesso gli oggetti o quando il plugin non può consegnarlo (troppo grande per il plugin, oppure un ordine per più server precedente alla divisione degli ordini). «Segna come consegnato» chiede conferma, poi registra l'ordine come «Consegnato a mano», con data e persona. Il plugin non lo eseguirà mai in seguito, anche se lo aveva già in coda, e l'ordine smette di bloccare l'eliminazione del negozio. Non si può annullare, e gli ordini rimborsati e quelli con una contestazione aperta non si possono segnare così.",
      },
      { type: "note", text: "A un ordine rimasto bloccato come «In attesa» è dedicata una sezione in [Risoluzione dei problemi](#troubleshooting)." },
    ],
  },
  {
    section: "Ordini e denaro",
    slug: "refunds-disputes",
    title: "Rimborsi e contestazioni",
    summary: "Restituisci i soldi e gestisci gli storni.",
    blocks: [
      {
        type: "p",
        text: "Nella pagina dell'ordine «Rimborsa l'ordine» restituisce all'acquirente l'intero importo dal tuo account Stripe, e quickshop ti restituisce la sua commissione su quell'importo. Non si può annullare. Un ordine non consegnato non verrà più consegnato; gli oggetti già consegnati nel gioco non vengono ritirati automaticamente, quindi toglili tu se serve.",
      },
      {
        type: "list",
        items: [
          "Un rimborso completo fatto nella dashboard di Stripe segna qui l'ordine come rimborsato, ma non restituisce la commissione della piattaforma; rimborsa da quickshop per riavere la commissione. Un rimborso parziale fatto in Stripe lascia l'ordine invariato.",
          "Dopo un rimborso completo l'acquirente riceve un'e-mail che dice che i soldi gli tornano. Quando il pagamento ha una fattura, ogni rimborso riceve una nota di credito, anche parziale e fatto nella dashboard di Stripe, e l'e-mail la linka.",
          "Gli ordini gratuiti non hanno un pagamento, quindi non c'è nulla da rimborsare.",
          "Se Stripe rifiuta, non viene rimborsato nulla e il messaggio indica il motivo, per esempio una contestazione sul pagamento o un saldo Stripe troppo basso.",
          "I membri del team possono rimborsare gli ordini dei negozi che aiutano a gestire.",
        ],
      },
      { type: "heading", text: "Contestazioni" },
      {
        type: "p",
        text: "Quando un acquirente contesta il pagamento presso la sua banca, l'ordine ha lo stato «Contestato» e, se non era ancora stato consegnato, viene trattenuto, così non viene consegnato nulla finché i soldi sono contestati. Rispondi nella dashboard di Stripe prima della scadenza di Stripe. Vincere, o chiudere come richiesta di informazioni, libera l'ordine trattenuto e lo consegna; perdere fa sì che l'ordine conti come rimborsato. Un ordine consegnato resta consegnato in entrambi i casi.",
      },
      { type: "note", text: "Sei tu il venditore di tutto ciò che vende il tuo negozio, quindi rimborsi e storni li gestisci da solo, sul tuo account Stripe." },
    ],
  },
  {
    section: "Ordini e denaro",
    slug: "fees-and-payouts",
    title: "Commissioni e bonifici",
    summary: "Quanto paghi e come ricevi i soldi.",
    blocks: [
      {
        type: "p",
        text: `Aprire un negozio è gratis. quickshop trattiene su ogni vendita una commissione della piattaforma che dipende dal piano del proprietario del negozio: ${FEE} con Free, ${PRO_FEE} con Pro e ${PLANS.NETWORK.feePercent === 0 ? "nessuna" : NETWORK_FEE} con Network. Stripe aggiunge la sua commissione di elaborazione, addebitata sul tuo saldo Stripe. La pagina «Portafoglio» mostra la commissione che vale per te, anche una tariffa individuale, se ne è stata concordata una con te.`,
      },
      {
        type: "p",
        text: "Stripe trattiene la commissione della piattaforma al momento della vendita, quindi dopo non c'è nulla da pagare. Rimborsare un ordine da quickshop ti restituisce la commissione. Gli ordini gratuiti non hanno costi. Ogni mese ricevi un documento con le commissioni pagate nel mese precedente; vedi [Fatture e ricevute](#invoices).",
      },
      {
        type: "p",
        text: "Stripe versa automaticamente il saldo sul tuo conto bancario secondo il suo normale calendario. Non ci sono richieste di bonifico né attese di quickshop. «Portafoglio» mostra il tuo guadagno in ogni valuta dopo i rimborsi e i tuoi ultimi 30 giorni.",
      },
      { type: "note", text: "Sei tu il venditore di tutto ciò che vende il tuo negozio, quindi imposte, rimborsi e storni li gestisci da parte tua e nella tua dashboard di Stripe." },
    ],
  },
  {
    section: "Ordini e denaro",
    slug: "invoices",
    title: "Fatture e ricevute",
    summary: "Quali documenti ricevono tu e i tuoi acquirenti.",
    blocks: [
      {
        type: "p",
        text: "Ricevono documenti tre tipi di pagamento: ciò che i giocatori pagano ai tuoi negozi, dove il venditore sei tu, e ciò che paghi tu per il piano e per le commissioni trattenute sulle tue vendite, dove il venditore è quickshop.",
      },
      { type: "heading", text: "Ricevute per gli acquirenti" },
      {
        type: "list",
        items: [
          "Ogni ordine pagato riceve da quickshop un'e-mail di conferma all'indirizzo che l'acquirente ha dato a Stripe: articoli, totale, ID dell'ordine e link alla ricevuta di Stripe, che mostra il nome della tua attività e i dati pubblici del tuo account Stripe.",
          "Anche Stripe può inviare una propria ricevuta. Nella dashboard di Stripe attiva «Successful payments» e «Refunds» in «Settings», «Customer emails» e imposta il branding e i dati pubblici dell'attività; è ciò che vedono gli acquirenti.",
          "Gli ordini gratuiti non hanno un pagamento, quindi non hanno ricevuta.",
        ],
      },
      { type: "heading", text: "Fatture per gli acquirenti" },
      { type: "p", text: "Disattivate per impostazione predefinita. Attiva «FATTURE PER GLI ACQUIRENTI» nella pagina «Portafoglio» e Stripe emetterà dal tuo account Stripe una fattura pagata per ogni pagamento." },
      {
        type: "list",
        items: [
          "Il pagamento chiede allora un indirizzo di fatturazione e permette di comprare come azienda, con ragione sociale e partita IVA, che finiscono sulla fattura.",
          "La fattura usa le tue impostazioni delle fatture in Stripe: numerazione e prefisso, piè di pagina, branding e il tuo codice fiscale. Impostali nella dashboard di Stripe in «Settings», «Billing», «Invoices» prima di attivare l'opzione.",
          "L'e-mail di conferma linka il PDF della fattura. Stripe invia la fattura anche da sé quando «Successful payments» è attivo.",
          "Stripe addebita una commissione per ogni fattura emessa così, sul tuo saldo Stripe.",
          "Questa impostazione appartiene al tuo account Stripe, quindi vale anche per le vendite su quickpay, e funziona per i pagamenti avviati un minuto dopo la modifica.",
          "Quando è disattivata, un acquirente che ha bisogno di una fattura la chiede a te, e tu la emetti nel tuo programma di contabilità o nella dashboard di Stripe. L'ordine mostra la sua e-mail.",
        ],
      },
      { type: "heading", text: "Rimborsi e note di credito" },
      {
        type: "p",
        text: "Un rimborso completo invia all'acquirente un'e-mail che dice che i soldi gli tornano, con la ricevuta di Stripe. Quando il pagamento ha una fattura, quickshop emette sul tuo account Stripe una nota di credito per ogni rimborso, anche quelli fatti nella dashboard di Stripe, e l'e-mail del rimborso la linka. I rimborsi parziali ricevono una nota di credito per l'importo rimborsato, senza e-mail. Una nota di credito che non è stato possibile emettere finisce nel log e si può emettere dalla fattura nella dashboard di Stripe.",
      },
      { type: "heading", text: "Fatture per il tuo piano" },
      {
        type: "list",
        items: [
          "Ogni pagamento di Pro o Network riceve una fattura nella valuta scelta al pagamento: PLN, EUR o USD. «Account», «Fatture» le elenca con il PDF e il link alla pagina della fattura di Stripe, e in più una nota di credito per ogni importo rimborsato, anche parziale.",
          "Il passaggio tra Pro e Network Stripe lo calcola in proporzione, e la fattura lo mostra.",
          "Il pagamento chiede nome e cognome e indirizzo di fatturazione. Ragione sociale e codice fiscale sono facoltativi: come privato li lasci vuoti e i documenti mostrano solo nome, cognome e indirizzo. «Dati di fatturazione» apre la pagina di fatturazione di Stripe, dove li cambi per i documenti successivi.",
        ],
      },
      { type: "heading", text: "Documenti con le commissioni della piattaforma" },
      {
        type: "list",
        items: [
          "Il secondo giorno di ogni mese ogni venditore che nel mese precedente ha pagato commissioni riceve un documento che le elenca separatamente per ogni app, quickshop e quickpay, e per ogni valuta.",
          "Le commissioni sono già state trattenute da ogni vendita, quindi il documento viene emesso come pagato. Non c'è nulla da pagare.",
          "Un documento di Stripe riguarda una sola valuta, quindi se vendi in più valute ricevi un documento per ciascuna.",
          "Li vedi in «Fatture» nella pagina «Account», sotto le fatture del piano, con il PDF.",
        ],
      },
      {
        type: "p",
        text: "Le fatture del piano, i documenti con le commissioni e le note di credito relative riportano nome e indirizzo dell'emittente e l'indicazione che l'emittente è esente da IVA ai sensi dell'art. 113 comma 1 della legge polacca sull'IVA, quindi non espongono IVA e questa non viene applicata.",
      },
      {
        type: "note",
        text: "Sei tu il venditore nei tuoi negozi, quindi IVA e altre imposte sulle tue vendite sono a tuo carico, e quickshop non aggiunge imposte ai tuoi pagamenti. La commissione della piattaforma è visibile su ogni pagamento nella dashboard di Stripe come commissione dell'applicazione (application fee).",
      },
    ],
  },
  {
    section: "Ordini e denaro",
    slug: "analytics",
    title: "Vendite e statistiche",
    summary: "Come leggere i grafici delle vendite.",
    blocks: [
      {
        type: "p",
        text: "La pagina del negozio mostra un grafico delle vendite degli ultimi 7, 30, 90 o 365 giorni, con ricavo, numero di ordini (compresi quelli gratuiti) e la variazione di entrambi rispetto allo stesso numero di giorni precedente. Gli ordini rimborsati vengono sempre esclusi.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Grafici delle vendite", `${ANALYTICS_DAYS.BASIC} giorni`, `${ANALYTICS_DAYS.PRO} giorni`, `${ANALYTICS_DAYS.NETWORK} giorni`],
          ["Intervalli", "7g e 30g", "7g, 30g e 90g", "7g, 30g, 90g e 365g"],
          ["Confronto con il periodo precedente", "7g", "7g e 30g", "7g, 30g e 90g"],
        ],
      },
      {
        type: "p",
        text: "I riquadri sotto il grafico - ultime 24 ore, 7 giorni, 30 giorni e guadagno totale - non dipendono dal piano. La home del pannello somma i negozi di cui sei proprietario, senza quelli condivisi con te: numero di negozi, prodotti venduti (ordini non rimborsati), guadagno e i tuoi ultimi 30 giorni. Lo storico limita solo i grafici; nessun piano elimina ordini.",
      },
    ],
  },
  {
    section: "Ordini e denaro",
    slug: "payment-methods",
    title: "Metodi di pagamento",
    summary: "Quali metodi di pagamento vedono gli acquirenti e come aggiungerne altri.",
    blocks: [
      {
        type: "p",
        text: "Il pagamento funziona sul tuo account Stripe, e Stripe sceglie i metodi da mostrare a ogni acquirente: quelli attivi sul tuo account che si adattano al paese dell'acquirente, alla valuta del negozio e all'importo. Carte, Apple Pay e Google Pay funzionano quasi ovunque. I metodi locali, come BLIK, Przelewy24, iDEAL, Bancontact ed EPS, compaiono dove sono adatti.",
      },
      {
        type: "p",
        text: "La pagina «Portafoglio» elenca i metodi attivi sul tuo account e quelli attivati ma ancora in attesa di Stripe. «Attiva altri su Stripe» apre la dashboard di Stripe in «Settings», «Payment methods». Alcuni metodi richiedono da te dati aggiuntivi prima che Stripe li attivi.",
      },
      {
        type: "table",
        columns: ["Metodo", "Valuta del negozio", "Da sapere"],
        rows: [
          ["Carte, Apple Pay, Google Pay, Link", "Qualsiasi", "Apple Pay e Google Pay compaiono sui dispositivi e nei browser in cui l'acquirente li ha configurati."],
          ["BLIK", "PLN", "Gli acquirenti in Polonia confermano il pagamento con un codice dell'app della banca."],
          ["Przelewy24", "PLN o EUR", "Bonifici online rapidi in Polonia."],
          ["iDEAL", "EUR", "Pagamenti bancari online nei Paesi Bassi."],
          ["Bancontact", "EUR", "Pagamenti con carta e con app in Belgio."],
          ["EPS", "EUR", "Pagamenti bancari online in Austria."],
          [
            "Addebito diretto SEPA e altri addebiti diretti",
            "Dipende dal metodo",
            "Il pagamento si regola in alcuni giorni. L'ordine viene registrato e consegnato solo allora. Il pagamento nasconde questi metodi quando è stato usato un codice promozionale con limite di utilizzi.",
          ],
        ],
      },
      { type: "heading", text: "Non disponibili" },
      {
        type: "list",
        items: [
          "PayPal. Tramite Stripe PayPal è disponibile solo per i marketplace che ricevono i pagamenti loro stessi. Stripe non lo offre a piattaforme come quickshop, dove ogni venditore riceve i pagamenti direttamente sul proprio account.",
          "paysafecard. Stripe non supporta paysafecard. Servirebbe un accordo a parte con paysafecard e un percorso di pagamento fuori da Stripe, che quickshop non ha.",
        ],
      },
      { type: "heading", text: "Rimborsi" },
      {
        type: "p",
        text: "Il rimborso torna sul metodo con cui ha pagato l'acquirente. Per i metodi diversi dalle carte Stripe ha bisogno di un saldo disponibile sufficiente sul tuo account, altrimenti il rimborso fallisce invece di restare in attesa. BLIK, Przelewy24, iDEAL, Bancontact ed EPS confermano il pagamento subito, quindi la consegna è veloce come con una carta.",
      },
    ],
  },
  {
    section: "Guida del venditore",
    slug: "healthy-stripe-account",
    title: "Tieni in ordine il tuo account Stripe",
    summary: "Piccole impostazioni che fanno arrivare i bonifici e riducono le contestazioni.",
    blocks: [
      {
        type: "p",
        text: "Stripe osserva con attenzione gli account che vendono articoli digitali. La maggior parte dei problemi nasce da un acquirente che non riconosce il pagamento o non riesce a contattarti. Queste impostazioni richiedono pochi minuti nella dashboard di Stripe e ne evitano la maggior parte.",
      },
      {
        type: "list",
        items: [
          "Descrizione sull'estratto conto. In «Settings», «Business details» imposta il nome che conoscono i tuoi giocatori, per esempio il nome del server. Gli acquirenti lo vedono sull'estratto conto della banca, e un nome che nessuno riconosce è un motivo frequente di contestazioni.",
          "E-mail di contatto e sito. Aggiungi ai dati pubblici un'e-mail di contatto, un numero di telefono se ce l'hai e il link al negozio. Stripe li mostra sulle ricevute. Le linee guida di Mojang richiedono anche che gli acquirenti possano contattarti in un modo diverso da una chat o dal link di un forum.",
          "Prodotti chiari. Scrivi con precisione cosa dà il pacchetto, su quale server e per quanto tempo. «VIP per 30 giorni su Survival: /hat e nickname dorato» è meglio di «VIP».",
          "Regole di rimborso. Mettile nel negozio e nel regolamento del server e rispettale. Vedi [Minorenni e rimborsi](#minors-and-refunds).",
          "Registro delle consegne. Ogni ordine conserva il nickname del giocatore, l'e-mail dell'acquirente, l'ora della consegna e i comandi eseguiti. Conserva anche i log del server. Sono le tue prove quando un pagamento finisce in contestazione.",
          "Rispondi a Stripe. Quando Stripe chiede documenti o dati, rispondi in fretta. La pagina «Portafoglio» mostra quando Stripe sta aspettando qualcosa.",
          "Tieni basse le contestazioni. I circuiti delle carte includono le attività con molte contestazioni in programmi di monitoraggio. Rimborsa un errore in buona fede prima che l'acquirente vada in banca.",
        ],
      },
      { type: "note", text: "L'account Stripe è tuo ed è soggetto direttamente ai termini di Stripe. quickshop non può togliere una restrizione che Stripe imponga all'account." },
    ],
  },
  {
    section: "Guida del venditore",
    slug: "disputes",
    title: "Contestazioni e chargeback",
    summary: "Cosa succede quando un acquirente va in banca e come rispondere.",
    blocks: [
      {
        type: "p",
        text: "Una contestazione, cioè un chargeback, inizia quando un acquirente chiede alla sua banca di annullare un pagamento con carta. Stripe preleva subito dal tuo saldo l'importo contestato ed eventualmente la commissione per la contestazione, poi te lo comunica. A quel punto accetti la contestazione oppure invii le prove prima della scadenza, di solito da 7 a 21 giorni a seconda del circuito della carta. Decide la banca dell'acquirente.",
      },
      {
        type: "p",
        text: "Gli acquirenti di solito possono aprire una contestazione fino a circa 120 giorni dopo il pagamento. quickshop segna l'ordine come «Contestato» e, se non era ancora stato consegnato, lo trattiene finché Stripe non chiude la contestazione.",
      },
      { type: "heading", text: "Come rispondere a una contestazione" },
      {
        type: "steps",
        items: [
          "Apri la contestazione nella dashboard di Stripe e annota il motivo e la scadenza.",
          "Apri l'ordine in quickshop. Annota il nickname del giocatore, l'e-mail dell'acquirente, l'ora dell'ordine e della consegna e i comandi eseguiti.",
          "Aggiungi le prove che il giocatore ha ricevuto l'acquisto: log del server con i comandi, l'ingresso del giocatore nel server dopo l'acquisto e l'uso di ciò che ha comprato.",
          "Aggiungi le tue regole di rimborso e i messaggi scambiati con l'acquirente.",
          "Scrivi un riepilogo breve e concreto e invialo. Stripe accetta una sola risposta, quindi allega tutto insieme.",
        ],
      },
      {
        type: "table",
        columns: ["Motivo", "Cosa aiuta"],
        rows: [
          [
            "Frode (Fraudulent)",
            "La prova che ha comprato il giocatore titolare della carta: lo stesso giocatore è entrato nel server prima e dopo l'acquisto, ha usato gli oggetti o aveva già comprato prima senza problemi. Se il pagamento è stato confermato con 3D Secure, Stripe lo allega per te.",
          ],
          ["Prodotto non ricevuto (Product not received)", "L'ora della consegna e i comandi dalla pagina dell'ordine e i log del server che mostrano che gli oggetti sono arrivati."],
          ["Prodotto non accettabile (Product unacceptable)", "La descrizione del prodotto al momento dell'acquisto e ciò che il giocatore ha ricevuto."],
          ["Pagamento non riconosciuto (Unrecognized)", "La tua descrizione sull'estratto conto, l'e-mail di conferma e i dati dell'ordine. Spesso l'acquirente semplicemente non ha riconosciuto il nome."],
          ["Duplicato (Duplicate)", "La prova che ogni pagamento era un ordine separato, oppure il rimborso del duplicato."],
          ["Rimborso non elaborato (Credit not processed)", "Le tue regole di rimborso e il motivo per cui questo ordine non rientrava, oppure la prova del rimborso."],
        ],
      },
      { type: "heading", text: "Richieste di informazioni" },
      {
        type: "p",
        text: "Alcune contestazioni iniziano con una richiesta di informazioni, cioè una richiesta di dati prima del chargeback. Rispondi sempre. Una richiesta ignorata di solito si trasforma in un chargeback che non si può vincere.",
      },
      { type: "heading", text: "Quando accettare" },
      {
        type: "p",
        text: "Se l'acquirente ha ragione o l'importo non vale il tuo tempo, accetta la contestazione. Una contestazione persa qui conta come rimborso, e un ordine trattenuto non verrà più consegnato. Un rimborso fatto prima che l'acquirente apra la contestazione permette di evitare del tutto la commissione per la contestazione.",
      },
    ],
  },
  {
    section: "Guida del venditore",
    slug: "minors-and-refunds",
    title: "Minorenni e rimborsi",
    summary: "Molti giocatori hanno meno di 18 anni. Preparati.",
    blocks: [
      {
        type: "p",
        text: "Molti giocatori di Minecraft sono bambini o ragazzi, e alcuni pagano con la carta di un genitore senza chiedere. Quando il genitore vede l'addebito, spesso chiama la banca e tu ricevi una contestazione per frode difficile da vincere. Regole chiare e un rimborso rapido costano meno di una contestazione persa.",
      },
      {
        type: "list",
        items: [
          "Scrivi le regole di rimborso e mostrale nel negozio e nel regolamento del server. Scrivi quando rimborsi, per esempio per un pagamento senza il consenso del titolare della carta, per un ordine che non è mai arrivato o per un duplicato.",
          "Scrivi che i giocatori sotto i 18 anni, prima di comprare, hanno bisogno del consenso di un genitore o di chi ne fa le veci.",
          "Quando un genitore ti segnala un acquisto che non ha approvato, rimborsa l'ordine, poi togli gli oggetti nel gioco. Un rimborso rapido di solito ferma la contestazione.",
          "Rispondi in fretta alle richieste di rimborso, per e-mail. Le linee guida di Mojang richiedono anche che gli acquirenti abbiano accesso allo storico dei loro pagamenti e acquisti; la pagina «Ordini» trova ogni ordine di un giocatore dal nickname.",
          "In alcuni paesi i consumatori hanno il diritto di recedere da un acquisto online, con regole particolari per i contenuti digitali consegnati subito. Cosa vale dipende da dove ti trovi tu e dove si trovano i tuoi acquirenti, quindi verifica le norme locali sui consumatori.",
        ],
      },
      {
        type: "note",
        text: "«Rimborsa l'ordine» nella pagina dell'ordine restituisce all'acquirente l'intero importo, e quickshop ti restituisce la sua commissione. Non si può annullare, e gli oggetti già consegnati restano nel gioco, a meno che tu non li tolga.",
      },
    ],
  },
  {
    section: "Guida del venditore",
    slug: "fraud",
    title: "Frodi, Radar e 3D Secure",
    summary: "Tieni lontane dal negozio le carte rubate.",
    blocks: [
      {
        type: "p",
        text: "Gli articoli digitali consegnati in pochi secondi attirano le carte rubate. Una contestazione per frode ti costa il pagamento, gli oggetti e una commissione, quindi conviene fermare la frode presto.",
      },
      { type: "heading", text: "Cosa fa Stripe" },
      {
        type: "list",
        items: [
          "Radar, il sistema di Stripe per rilevare le frodi, controlla i pagamenti con carta e blocca i più rischiosi. I pagamenti in quickshop avvengono direttamente sul tuo account, quindi valgono le tue impostazioni e regole di Radar.",
          "3D Secure chiede all'acquirente di confermare il pagamento nella sua banca, di solito nell'app della banca. Il pagamento lo usa quando lo richiede la banca o la normativa, come l'autenticazione forte del cliente europea (SCA), e quando lo chiede Radar.",
          "Quando un pagamento confermato con 3D Secure finisce poi in contestazione come frode, la perdita di solito passa alla banca della carta. Stripe non lo garantisce per nessun singolo pagamento.",
          "Con Radar for Fraud Teams, un'aggiunta a pagamento di Stripe, puoi scrivere regole tue, per esempio richiedere 3D Secure sopra un certo importo o bloccare i paesi in cui non vendi mai.",
        ],
      },
      { type: "heading", text: "Segnali di una carta rubata" },
      {
        type: "list",
        items: [
          "Più ordini di fila per un solo giocatore, ciascuno con una carta o un'e-mail diversa.",
          "Un giocatore del tutto nuovo che compra subito i pacchetti più cari.",
          "Molti piccoli pagamenti, il che può significare che qualcuno sta provando delle carte.",
          "Un'e-mail che non c'entra nulla con il giocatore, oppure un indirizzo usa e getta.",
        ],
      },
      { type: "heading", text: "Cosa fare" },
      {
        type: "list",
        items: [
          "Rimborsa un pagamento che ritieni una frode prima che diventi una contestazione, e togli gli oggetti. Un rimborso costa meno di una contestazione.",
          "Controlla nella dashboard di Stripe i pagamenti segnalati da Radar.",
          "Banna i giocatori che continuano a provarci. Un ordine in contestazione non ancora consegnato resta trattenuto finché Stripe non chiude la contestazione.",
        ],
      },
    ],
  },
  {
    section: "Guida del venditore",
    slug: "minecraft-rules",
    title: "Cosa possono vendere i server Minecraft",
    summary: "Le linee guida di Mojang in parole semplici.",
    blocks: [
      {
        type: "p",
        text: "Se vendi qualsiasi cosa su un server Minecraft, ti si applicano le Minecraft Usage Guidelines di Mojang, ed è Mojang a decidere se un dato modo di guadagnare è in linea con esse. Questo è un breve riepilogo. Leggi le linee guida complete su minecraft.net/usage-guidelines, perché ogni tanto cambiano.",
      },
      { type: "heading", text: "Puoi vendere" },
      {
        type: "list",
        items: [
          "L'accesso al server, allo stesso prezzo per tutti e con lo stesso accesso per chiunque paghi.",
          "Cosmetici, come cappelli, animali, particelle, colori della chat o etichette del nickname. Non mantelli né nulla che somigli a un mantello di Minecraft.",
          "Extra che influenzano il gioco, purché non rovinino la partita agli altri giocatori e non diano un vantaggio nella competizione.",
          "Valuta nel gioco, se non si può incassare, trasferire su altri server né scambiare con denaro vero e non somiglia ai Minecoins.",
          "Donazioni, purché il donatore non riceva nulla che possa usare solo lui. I premi per tutto il server quando si raggiunge l'obiettivo di una raccolta vanno bene.",
        ],
      },
      { type: "heading", text: "Non puoi" },
      {
        type: "list",
        items: [
          "Vendere vantaggi sugli altri giocatori, cioè il cosiddetto pay-to-win: per esempio armi, armature o kit per il PvP più forti, o progressi che gli altri non raggiungono senza pagare.",
          "Vendere mantelli né nulla che voglia somigliare a un mantello.",
          "Vendere nulla di inadatto a tutte le fasce d'età. Le linee guida citano il gioco d'azzardo come inadatto, quindi rifletti bene prima di vendere premi casuali a pagamento, come le chiavi per le casse.",
          "Condizionare l'accesso al server al possesso di un altro prodotto o servizio.",
          "Far sembrare il negozio ufficiale o collegato a Mojang o Microsoft.",
        ],
      },
      { type: "heading", text: "Cosa devi mostrare" },
      {
        type: "list",
        items: [
          "Un avviso del tipo «NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT» nel negozio, sul sito e negli annunci. Il negozio quickshop lo mostra nel piè di pagina; aggiungilo anche sulle tue pagine.",
          "Chi gestisce il server e vende gli oggetti e come contattarti per gli acquisti. Il link a una chat o a un forum non basta, quindi indica un'e-mail.",
          "Tutti i contenuti e i prezzi, prima che il giocatore entri nel server o si registri.",
          "Lo storico dei pagamenti e degli acquisti per chiunque ti abbia pagato. Lo garantiscono le e-mail di conferma e la tua pagina «Ordini».",
          "Che sei responsabile dei dati e della privacy dei tuoi giocatori.",
        ],
      },
    ],
  },
  {
    section: "Guida del venditore",
    slug: "taxes",
    title: "Imposte e ruolo del venditore",
    summary: "Il venditore sei tu. Cosa significa, a grandi linee.",
    blocks: [
      {
        type: "p",
        text: "quickshop ti dà un negozio, il pagamento e la consegna, ma il venditore sei tu. I pagamenti avvengono sul tuo account Stripe, gli acquirenti comprano da te e le imposte sulle tue vendite sono a tuo carico. quickshop non aggiunge imposte ai tuoi pagamenti e non dichiara né versa nulla per te.",
      },
      { type: "heading", text: "Vendere come privato" },
      {
        type: "p",
        text: "Molti proprietari di server iniziano senza un'attività, e Stripe permette di registrarsi come privato. In molti paesi però vendere con regolarità per guadagnare è un'attività economica, anche se è piccola. Può significare registrarsi, tenere la contabilità, pagare le imposte sul reddito dei guadagni oppure applicare l'IVA o l'imposta sulle vendite. In alcuni paesi ci sono soglie sotto le quali parte di questi obblighi non si applica, e per gli articoli digitali le regole possono dipendere da dove abita l'acquirente.",
      },
      {
        type: "list",
        items: [
          "Se vendere con regolarità ti rende un imprenditore dove vivi e se devi registrarti.",
          "Come vengono tassati i tuoi guadagni e quale contabilità devi tenere. Aiutano i report di Stripe e la tua pagina «Ordini».",
          "Se devi applicare IVA, GST o imposta sulle vendite, da quale importo e per quali acquirenti.",
          "Se gli acquirenti devono ricevere una fattura o uno scontrino in una forma precisa. «FATTURE PER GLI ACQUIRENTI» nella pagina «Portafoglio» fa emettere le fatture a Stripe per te.",
          "Se hai meno di 18 anni, parlane prima con un genitore o con chi ne fa le veci. Se puoi avere un account Stripe o svolgere un'attività dipende dai termini di Stripe e dalla legge locale.",
        ],
      },
      {
        type: "note",
        text: "Sono informazioni generali, non una consulenza legale o fiscale, e le norme cambiano da paese a paese. Prima di iniziare a vendere, chiedi all'ufficio delle imposte locale o a un commercialista e conserva la risposta per iscritto.",
      },
    ],
  },

  {
    section: "Profilo",
    slug: "plans",
    title: "Piani: Free, Pro e Network",
    summary: "Inizia gratis e passa a un piano superiore quando cresci.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Prezzo al mese", "Gratis, per sempre", planPrices("PRO"), planPrices("NETWORK")],
          ["Commissione della piattaforma sulle vendite", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Commissioni di elaborazione Stripe", "Pagate a Stripe", "Pagate a Stripe", "Pagate a Stripe"],
          ["I tuoi negozi", ...planCount("shops", "Illimitati")],
          ["Server per negozio", ...planCount("serversPerShop", "Illimitati")],
          ["Prodotti visibili per negozio", ...planCount("activeProductsPerShop", "Illimitati")],
          ["Membri del team per negozio", ...planSeats("Solo il proprietario", "{n}, con ruoli")],
          ["Grafici delle vendite", `${ANALYTICS_DAYS.BASIC} giorni`, `${ANALYTICS_DAYS.PRO} giorni`, `${ANALYTICS_DAYS.NETWORK} giorni`],
          ["Prodotti, pagamento, consegna tramite plugin, voucher e codici sconto", "Sì", "Sì", "Sì"],
          ["Varianti, pacchetti e scorte", ...planHas("advancedProducts", "Sì", "No")],
          ["Promozioni e pubblicazioni programmate", ...planHas("scheduledPromotions", "Sì", "No")],
          ["Codici sconto avanzati", ...planHas("advancedCoupons", "Sì", "No")],
          ["Temi premium", ...planHas("premiumThemes", "Sì", "No")],
          ...(DOMAINS ? [["Dominio personalizzato", DOMAINS_ON_BASIC ? "Sì" : "No", "Sì", "Sì"]] : []),
          ["Widget del negozio e aspetto avanzato", ...planHas("advancedAppearance", "Sì", "No")],
          ["Nascondere «Powered by quickshop»", ...planHas("branding", "Sì", "No")],
          ["Report avanzati, esportazioni CSV e backup del negozio", ...planHas("exports", "Sì", "No")],
          ["CSS personalizzato", ...planHas("customCss", "Sì", "No")],
          ["Ruoli del team", ...planHas("advancedRoles", "Sì", "No")],
          ["API REST in sola lettura", ...planHas("apiAccess", "Sì", "No")],
          ["Panoramica di tutti i negozi e i server", ...planHas("networkManagement", "Sì", "No")],
          ["Assistenza prioritaria", ...planHas("prioritySupport", "Sì", "No")],
        ],
      },
      {
        type: "p",
        text: "Illimitati vuol dire senza limite del piano, entro un uso corretto. I prodotti visibili sono quelli non nascosti, un server è un indirizzo interno nelle tue modalità server e i membri del team includono gli inviti in sospeso. Le commissioni di elaborazione di Stripe non fanno parte di nessun piano: Stripe le trattiene dal tuo saldo Stripe.",
      },
      { type: "heading", text: "Cosa include ogni piano" },
      {
        type: "p",
        text: `Con Free apri ${FREE_LIMITS.shops} negozio con ${FREE_LIMITS.serversPerShop} server e fino a ${FREE_LIMITS.activeProductsPerShop} prodotti visibili. Vendi ranghi, kit e chiavi consegnati dal plugin, offri codici sconto con una percentuale, un limite di utilizzi e una data di fine, usi i temi standard, una barra degli annunci e un widget della community, e vedi grafici delle vendite di ${ANALYTICS_DAYS.BASIC} giorni. Ogni piano ha la pagina «Server» e, su ogni ordine, una cronologia della consegna, dal pagamento fino al server che l'ha eseguita. Solo tu gestisci il negozio.`,
      },
      {
        type: "p",
        text: `Pro è per i server in crescita: fino a ${PRO_LIMITS.shops} negozi, ${PRO_LIMITS.serversPerShop} server e ${PRO_LIMITS.activeProductsPerShop} prodotti visibili per negozio, ${PRO_LIMITS.teamMembers} membri del team per negozio, grafici delle vendite di ${ANALYTICS_DAYS.PRO} giorni e una commissione della piattaforma del ${PRO_FEE}. Aggiunge:`,
      },
      {
        type: "list",
        items: [
          "Varianti e pacchetti: vendi il VIP da 30, 90 e 365 giorni come opzioni di un solo prodotto, raggruppa prodotti in pacchetti e smetti di vendere alla scorta che imposti.",
          "Promozioni e pubblicazioni programmate: una promozione o un nuovo prodotto inizia e finisce agli orari che scegli.",
          "Codici sconto avanzati: un importo fisso, una data di inizio, un carrello minimo, codici solo per alcuni prodotti o categorie e un limite per giocatore.",
          DOMAINS
            ? "Temi premium, un dominio personalizzato, widget del negozio per un obiettivo di vendita e gli acquisti recenti, e impostazioni avanzate dell'aspetto."
            : "Temi premium, widget del negozio per un obiettivo di vendita e gli acquisti recenti, e impostazioni avanzate dell'aspetto.",
          "Report avanzati, esportazioni CSV di ordini e vendite e un backup dell'intero negozio.",
          "Controllo del branding, per esempio nascondere «Powered by quickshop» nel tuo negozio.",
        ],
      },
      {
        type: "p",
        text: `Network è per reti con tanti server e uno staff: nessuna commissione della piattaforma (${NETWORK_FEE}), nessun limite di piano su negozi, server o prodotti, ${NETWORK_LIMITS.teamMembers} membri del team per negozio e grafici delle vendite di ${ANALYTICS_DAYS.NETWORK} giorni. Include tutto Pro e aggiunge:`,
      },
      {
        type: "list",
        items: [
          "Ruoli del team, così lo staff di assistenza gestisce ordini e consegne senza toccare prodotti o bonifici.",
          "Un'API REST in sola lettura per i tuoi strumenti e le tue dashboard.",
          "CSS personalizzato sopra qualsiasi tema.",
          "Un'unica panoramica di tutti i tuoi negozi e server.",
          "Assistenza prioritaria.",
        ],
      },
      {
        type: "p",
        text: "Un amministratore può anche assegnare a un account Pro o Network, con una data di fine o senza. La pagina «Account» mostra allora il piano come assegnato e fino a quando; ottieni il più alto tra il piano che paghi e quello assegnato, e quando l'assegnazione finisce torna a valere il piano che paghi.",
      },
      {
        type: "p",
        text: "Per un piano a pagamento paghi in PLN, EUR o USD. Il pagamento suggerisce la valuta in base alla lingua del browser e puoi cambiarla; l'abbonamento e le sue fatture restano in quella valuta. Le commissioni di elaborazione di Stripe valgono con ogni piano, e una commissione individuale concordata con te sostituisce la tariffa del piano.",
      },
      {
        type: "p",
        text: "Pagamento, bonifici, plugin, modalità server, voucher, MOTD e la pagina Look funzionano allo stesso modo con ogni piano. Nessun piano elimina ordini; lo storico dei grafici limita solo ciò che i grafici mostrano.",
      },
      { type: "heading", text: "Cambiare piano" },
      {
        type: "p",
        text: "Apri «Account», poi «Vedi i piani» o «Gestisci il piano». Da Free, scegliere Pro o Network apre un pagamento Stripe che chiede un indirizzo di fatturazione; ragione sociale e codice fiscale sono facoltativi. Il piano cambia dopo la conferma del pagamento e si rinnova ogni mese finché non lo annulli.",
      },
      {
        type: "p",
        text: "Con un piano a pagamento «Passa a Pro» o «Passa a Network» apre una pagina di Stripe che, prima della conferma, mostra l'importo proporzionale al resto del periodo di fatturazione. L'abbonamento mantiene la sua valuta; per pagare in un'altra, annulla il piano e iniziane uno nuovo quando il vecchio è finito.",
      },
      { type: "p", text: "«Passa a Free» apre la pagina di fatturazione di Stripe, dove annulli il piano. Il piano resta attivo fino alla fine del periodo pagato, e la pagina «Account» mostra fino a quando." },
      { type: "p", text: "Ogni pagamento riceve una fattura, visibile in «Fatture» nella pagina «Account» con il PDF. Vedi [Fatture e ricevute](#invoices)." },
      {
        type: "p",
        text: `Passare a un piano inferiore non cancella nulla. Negozi, server, prodotti e membri del team oltre i nuovi limiti continuano a funzionare; semplicemente non puoi aggiungerne altri finché sei oltre un limite. Tornando a Free, le nuove vendite hanno la commissione ${FEE}, i grafici delle vendite più lunghi si bloccano${DOMAINS && !DOMAINS_ON_BASIC ? ", i domini personalizzati smettono di aprire il negozio ma restano salvati" : ""}, i negozi con un tema premium passano all'aspetto predefinito e il CSS personalizzato non viene più applicato. Le promozioni programmate che hai già impostato continuano a funzionare.`,
      },
      { type: "note", text: "quickshop e quickpay hanno un account in comune, quindi un solo piano copre entrambi." },
    ],
  },
  {
    section: "Profilo",
    slug: "api",
    title: "API REST",
    summary: "Leggi ordini, prodotti e vendite dai tuoi strumenti.",
    blocks: [
      { type: "p", text: "Il piano Network include un'API REST in sola lettura per i negozi di cui sei proprietario. Usala per alimentare un bot Discord, un foglio di calcolo o la tua dashboard. Non modifica mai nulla nei tuoi negozi." },
      { type: "heading", text: "Chiavi API" },
      { type: "p", text: `Apri «Account» nella dashboard e cerca «API Network». Scegli «Tutti i tuoi negozi» o un solo negozio, poi fai clic su «Nuova chiave API». La chiave inizia con qsa_ e viene mostrata per intero una sola volta, quindi copiala subito. Puoi tenere fino a ${MAX_API_KEYS} chiavi API, vedere quando ciascuna è stata usata l'ultima volta e revocarne una qualsiasi.` },
      { type: "note", text: "Le chiavi API e le chiavi del plugin sono separate. Una chiave del plugin non funziona mai con l'API REST e una chiave API non funziona mai nel plugin. Tratta le chiavi API come password." },
      { type: "p", text: "Solo il proprietario di un negozio può creare una chiave per quel negozio. I negozi che aiuti solo a gestire come membro del team non fanno parte dell'API. La chiave controlla il tuo piano a ogni richiesta: se il piano non include più l'accesso all'API, le richieste vengono rifiutate con 403 e il codice plan_feature finché non torni a Network. La revoca di una chiave funziona con qualsiasi piano." },
      { type: "heading", text: "Inviare richieste" },
      { type: "p", text: "Invia la chiave nell'header Authorization come token Bearer. Ogni risposta è in JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Cosa restituisce"],
        rows: [
          ["GET /api/v1/shops", "I negozi che la chiave può leggere, dal più vecchio: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Ordini, dal più recente. limit (da 1 a ${ORDER_PAGE_MAX}, predefinito ${ORDER_PAGE_DEFAULT}), cursor (il next_cursor della pagina precedente) e since (una data ISO 8601 o secondi Unix; ordini creati in quel momento o dopo).`],
          ["GET /api/v1/shops/{id}/products", `Tutti i prodotti, nascosti compresi, in un ordine stabile. limit (da 1 a ${ORDER_PAGE_MAX}, predefinito ${ORDER_PAGE_DEFAULT}) e cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Incassi e numero di ordini per giorno UTC negli ultimi days giorni, oggi compreso, esclusi gli ordini rimborsati. days da 1 a ${PLANS.NETWORK.analyticsDays}, predefinito 30.`],
        ],
      },
      { type: "p", text: "Ordini e prodotti arrivano a pagine come { \"data\": [...], \"next_cursor\": \"...\" }. Rimanda next_cursor come cursor per la pagina successiva; quando è null non ce ne sono altre. I negozi arrivano come { \"data\": [...] } e le vendite come un unico oggetto { \"data\": {...} }. Gli orari sono in secondi Unix, i giorni delle vendite sono date YYYY-MM-DD e gli importi sono semplici numeri." },
      {
        type: "list",
        items: [
          "Un ordine ha id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed e created_at. Gli indirizzi email degli acquirenti non fanno mai parte dell'API.",
          "Un prodotto ha id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at e updated_at.",
          "Le vendite hanno currency, days, revenue, orders e series, con una voce { day, revenue, orders } per giorno.",
        ],
      },
      { type: "heading", text: "Errori e limiti" },
      { type: "p", text: "Un errore è un JSON con error: true e un message, e la maggior parte degli errori ha anche un code." },
      {
        type: "table",
        columns: ["Stato", "Significato"],
        rows: [
          ["400", "Un parametro non è valido (codice bad_request), per esempio un valore di cursor, since o days. Il messaggio dice quale."],
          ["401", "La chiave manca, è sbagliata, è stata revocata o non è una chiave API (codice unauthorized)."],
          ["403", "Il tuo piano non include l'accesso all'API (codice plan_feature)."],
          ["404", "Nessun negozio con quell'id per questa chiave (codice not_found): non è tuo, oppure la chiave è per un altro negozio."],
          ["429", `Troppe richieste. Ogni chiave può fare ${API_REQUESTS_PER_MINUTE} richieste al minuto; aspetta i secondi indicati da Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Profilo",
    slug: "account",
    title: "Il tuo account",
    summary: "Accesso, chiavi, esportazione dei dati ed eliminazione dell'account.",
    blocks: [
      {
        type: "p",
        text: "Accedi con Discord; non c'è una password. La pagina «Account» contiene il tuo piano, le fatture del piano, i documenti con le commissioni e le note di credito in «Fatture», le chiavi API in «Chiavi API», «Richiedi i tuoi dati» e «Elimina account».",
      },
      { type: "heading", text: "Fatture" },
      {
        type: "p",
        text: "«Fatture» elenca i tuoi documenti più recenti, fino a 24 fatture e 24 note di credito: le fatture del piano con numero, data, totale e stato («Pagata», «Da pagare», «Annullata» o «Non pagata»), i documenti mensili in «COMMISSIONI DELLA PIATTAFORMA» e sotto di essi le note di credito, ognuno con il PDF. «Dati di fatturazione» apre la pagina di fatturazione di Stripe, dove cambi nome e cognome o ragione sociale, indirizzo, codice fiscale o e-mail sui documenti successivi; ragione sociale e codice fiscale sono facoltativi. Il pulsante compare quando hai già un profilo di fatturazione, cioè dopo il primo pagamento del piano o il primo documento con le commissioni.",
      },
      { type: "heading", text: "Scarica i tuoi dati" },
      {
        type: "p",
        text: "«Inviami i miei dati via email» invia alla tua e-mail di Discord un file con tutto ciò che è registrato sul tuo account in quickshop e quickpay - negozi, prodotti, ordini, server, pagine, vendite e acquisti. Puoi chiederlo due volte all'ora.",
      },
      { type: "heading", text: "Eliminare l'account" },
      {
        type: "p",
        text: "quickshop e quickpay hanno un account in comune, quindi l'eliminazione chiude entrambi e non si può annullare. La pagina successiva elenca tutto ciò che va prima sistemato e chiede di scrivere una frase di conferma.",
      },
      {
        type: "list",
        items: [
          "Elimina prima i tuoi negozi. Questo elimina definitivamente i loro ordini, quindi scarica prima i tuoi dati.",
          "Annulla il piano Pro o Network e aspetta che l'abbonamento finisca.",
          "Le questioni di quickpay, come i pagamenti dai server Discord, gli abbonamenti dei siti, le contestazioni aperte e le richieste di bonifico in sospeso, le sistemi in quickpay.",
        ],
      },
      {
        type: "p",
        text: "Vengono eliminati subito: l'accesso con Discord, tutte le sessioni, le chiavi API del plugin, le tue appartenenze ai negozi di altre persone, gli inviti mandati a te e il tuo nome, l'e-mail, l'avatar e il nome utente Discord. Senza il tuo nome e la tua e-mail restano: i registri delle vendite di quickpay, richiesti dalle norme contabili e dalle regole sugli storni. L'account Stripe in sé non viene eliminato - lo gestisci in Stripe. Accedere di nuovo più tardi crea un account nuovo e vuoto.",
      },
    ],
  },
  {
    section: "Profilo",
    slug: "legal",
    title: "Termini, privacy e cookie",
    summary: "Documenti e scelte che riguardano te e i tuoi acquirenti.",
    blocks: [
      {
        type: "p",
        text: "I Termini, le Condizioni per i venditori, l'Accordo sul trattamento dei dati personali, l'Informativa sulla privacy e l'Informativa sui cookie sono pubblicati in polacco e in inglese. Creare un negozio, collegare Stripe e acquistare un piano chiedono di accettare le versioni aggiornate, quando sono cambiate.",
      },
      { type: "p", text: "Il venditore sei tu: i tuoi acquirenti comprano da te e quickshop gestisce il pagamento sul tuo account Stripe. Il negozio lo dice agli acquirenti accanto al pulsante di pagamento." },
      {
        type: "p",
        text: "quickshop usa cookie essenziali per far funzionare l'accesso. Il conteggio delle visite con Vercel Analytics si attiva solo dopo che clicchi «Accetta le statistiche»; «Rifiuta le statistiche» lo lascia spento. Puoi cambiare la scelta in qualsiasi momento con «Cookie settings» nella pagina dell'Informativa sui cookie.",
      },
      {
        type: "note",
        text: "quickshop non è un prodotto Minecraft ufficiale e non è approvato da Mojang o Microsoft né associato a loro. Assicurati che ciò che vendi sia conforme all'EULA di Minecraft e alle linee guida di Mojang sull'uso commerciale.",
      },
    ],
  },

  {
    section: "Aiuto",
    slug: "troubleshooting",
    title: "Risoluzione dei problemi",
    summary: "Problemi comuni e cosa farne.",
    blocks: [
      { type: "heading", text: "L'ordine resta «In attesa»" },
      {
        type: "list",
        items: [
          "Il server è acceso e «Impostazioni» del negozio mostra «Plugin collegato»? Se no, controlla shopId e apiKey e digita /quickshop test, e su Velocity /quickshopv test.",
          "Apri la pagina «Server» del negozio: elenca ogni server il cui plugin interroga quickshop, quando ciascuno si è fatto sentire l'ultima volta e gli ordini che lo aspettano. La pagina dell'ordine mostra la cronologia della consegna (inviato, consegnato, riprovato o segnato a mano), l'ultimo errore segnalato da un plugin più recente e, quando serve, «Ritenta la consegna».",
          "In una rete: il SERVER dell'ordine corrisponde esattamente al serverInternalIp di un backend, con le stesse maiuscole e minuscole e la stessa porta? Un backend riceve solo gli ordini per il suo indirizzo, quindi una mancata corrispondenza lascia l'ordine come «In attesa» senza alcuna riga nel log. Cambiare l'indirizzo di una modalità sposta i suoi ordini in attesa, quindi imposta anche serverInternalIp al nuovo indirizzo.",
          "deliverToOfflinePlayers è false e l'acquirente è offline? L'ordine verrà consegnato quando entra nel server.",
          "L'ordine è «Trattenuto»? Un pagamento contestato aspetta Stripe.",
          "Guarda il log del server. Il plugin scrive nel log una volta quando salta un ordine con un nickname non valido o troppo grande per l'API (esegui tu i suoi comandi, poi «Segna come consegnato»). Gli ordini trattenuti per gli acquirenti offline finiscono nel log solo con debug: true.",
          "La pagina dell'ordine dice «CONSEGNA A MANO»? L'ordine riguarda più server ed è stato registrato prima che gli ordini venissero divisi. Esegui i suoi comandi sui server giusti, poi «Segna come consegnato».",
        ],
      },
      { type: "heading", text: "Messaggi che vedono i giocatori" },
      { type: "p", text: "I giocatori vedono i messaggi nella lingua del negozio. Qui sotto sono nella versione italiana." },
      {
        type: "table",
        columns: ["Messaggio", "Perché", "Cosa fare"],
        rows: [
          ["Questo negozio non è ancora aperto", "Il negozio non ha ancora un tema.", "Installa un tema sul negozio."],
          ["Questo negozio non può ancora ricevere pagamenti", "Stripe non è collegato oppure non è pronto.", "Completa Stripe nella pagina «Portafoglio»."],
          ["L'importo minimo dell'ordine è ...", "Il totale dopo i codici promozionali è inferiore al minimo di Stripe per la valuta.", "Aggiungi articoli. Gli articoli gratuiti funzionano con un codice 100% o un voucher."],
          [
            "Questo ordine è inferiore al pagamento minimo che questo negozio può accettare",
            "Dopo la conversione nella valuta dei pagamenti il totale è inferiore al minimo di quella valuta.",
            "Aggiungi articoli oppure imposta i prezzi del negozio nella valuta dei pagamenti.",
          ],
          ["Questo negozio è chiuso", "Il voucher di un negozio il cui proprietario ha eliminato l'account o lo sta eliminando.", "Non c'è nulla da fare; il negozio non consegna più oggetti."],
          ["Non più disponibile, rimosso dal tuo carrello", "Un prodotto è stato nascosto o eliminato dopo il caricamento della pagina.", "Nulla; il resto si può comprare ancora."],
          ["Inserisci il tuo nome nel gioco: da 3 a 16 lettere, cifre o trattini bassi", "Il nickname non è un nome di Java Edition.", "Usa il nickname esatto di Minecraft."],
          ["Questo codice non è valido / Questo codice è esaurito", "Codice errato oppure senza utilizzi rimasti.", "Controllalo nella pagina «Codici sconto»."],
          ["Hai già un pagamento aperto con questo codice", "Un utilizzo è riservato a un pagamento non completato.", "Completalo oppure aspetta circa 30 minuti."],
          ["Questo codice buono non è valido / Questo buono è già stato riscattato", "Codice errato oppure già usato.", "Controllalo nella pagina «Voucher»."],
          ["Impossibile avviare il pagamento", "Stripe ha rifiutato il pagamento.", "Riprova oppure controlla il tuo account Stripe."],
          ["Too many requests (sempre in inglese)", "Troppi tentativi in un minuto.", "Aspetta un minuto."],
        ],
      },
      { type: "heading", text: "Messaggi che vedi tu" },
      {
        type: "table",
        columns: ["Messaggio", "Cosa fare"],
        rows: [
          [
            "«Couldn't connect. Check your shopId and apiKey.» (nel gioco)",
            "Copia di nuovo entrambi da «Impostazioni». Neanche una chiave eliminata o una chiave di un negozio usata per un altro negozio funziona. Se entrambi sono corretti, quickshop ha risposto con un errore: riprova un po' più tardi.",
          ],
          ["«quickshop is rate limiting this shop right now. Try again in ...» (nel gioco)", "Oltre 20 test al minuto per questo negozio. Aspetta quanto indicato."],
          ["«Nessun plugin si è ancora collegato»", "Nessun plugin si è ancora collegato a quickshop per questo negozio. Controlla la configurazione, ricarica, poi prova."],
          ["«... includes up to ... stores. ... raises the limit.»", "Il limite di negozi del tuo piano. I tuoi negozi continuano a funzionare; elimina un negozio che non ti serve più oppure passa a un piano superiore in «Account»."],
          ["«Impossibile caricare il tasso di cambio di oggi, quindi non è stato cambiato nulla»", "Salvare una nuova valuta richiede il cambio. Riprova tra qualche minuto."],
          ["«... have an open Stripe dispute / are not delivered yet / are still open»", "Il negozio non si può ancora eliminare. Vedi [Impostazioni del negozio](#shop-settings)."],
          ["«Questo tema è incluso nei piani Pro e Network»", "I temi premium richiedono Pro o Network sull'account del proprietario del negozio."],
          ["«Solo il proprietario del negozio può cambiare il tema»", "Chiedi al proprietario di installarlo."],
          ["«You can keep at most 10 credentials»", "Elimina una chiave inutilizzata nella pagina «Account»."],
        ],
      },
      { type: "p", text: "Non si carica niente? La pagina di stato mostra se funzionano quickshop, la sua API e i domini personalizzati: https://status.kotelek.dev" },
      { type: "p", text: "Ancora non funziona? Chiedi nel Discord di quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
