import { HOME_LANG_COOKIE } from "@/lib/home-lang";
import { LOCALE_CODES } from "@/lib/locales";

// The docs speak every store language: ?lang= in the link wins, then the language saved
// on the homepage or in the docs (the qs_lang cookie), then the browser, then English.
export const DOCS_LANGS = Object.freeze([...LOCALE_CODES]);
export const DOCS_LANG_COOKIE = HOME_LANG_COOKIE;

// Browser tags whose language the docs speak under another code.
const ALIASES = Object.freeze({ no: "nb", nn: "nb" });

export function normaliseDocsLang(value) {
  const lang = typeof value === "string" ? value.trim().toLowerCase() : "";
  return DOCS_LANGS.includes(lang) ? lang : null;
}

/** The best docs language in an Accept-Language header, or null. */
export function docsLangFromHeader(header) {
  const ranked = String(header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((param) => param.trim().match(/^q=([\d.]+)$/)).find(Boolean);
      const base = tag.trim().toLowerCase().split("-")[0];
      return { lang: normaliseDocsLang(ALIASES[base] ?? base), q: q ? Number(q[1]) : 1, index };
    })
    .filter((entry) => entry.lang && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked[0]?.lang ?? null;
}

export function pickDocsLang({ query, cookie, acceptLanguage } = {}) {
  const asked = Array.isArray(query) ? query[0] : query;
  return normaliseDocsLang(asked) ?? normaliseDocsLang(cookie) ?? docsLangFromHeader(acceptLanguage) ?? "en";
}

// Matches [label](#slug), the only link the docs text may carry.
export const DOCS_LINK = /\[([^\]]+)\]\(#([a-z0-9-]+)\)/g;

export function plainDocsText(text) {
  return String(text ?? "").replace(DOCS_LINK, "$1");
}

export const DOCS_UI = Object.freeze({
  en: Object.freeze({
    title: "Documentation",
    description: "Learn how to set up a quickshop item shop for your game server: create a shop, connect Stripe, add products, install the plugin and get paid.",
    search: "Search docs",
    noMatch: 'No pages match "{query}".',
    menu: "Menu",
    close: "Close",
    back: "Back to site",
    previous: "Previous",
    next: "Next",
    language: "Language",
    nav: "Documentation pages",
    copyright: "Copyright \u00a9",
  }),
  pl: Object.freeze({
    title: "Dokumentacja",
    description: "Dowiedz się, jak uruchomić sklep quickshop dla swojego serwera Minecraft: załóż sklep, połącz Stripe, dodaj produkty, zainstaluj plugin i zarabiaj.",
    search: "Szukaj w dokumentacji",
    noMatch: "Brak stron pasujących do „{query}”.",
    menu: "Menu",
    close: "Zamknij",
    back: "Wróć na stronę",
    previous: "Poprzednia",
    next: "Następna",
    language: "Język",
    nav: "Strony dokumentacji",
    copyright: "\u00a9",
  }),
  de: Object.freeze({
    title: "Dokumentation",
    description: "So richtest du einen quickshop-Itemshop für deinen Spieleserver ein: Shop erstellen, Stripe verbinden, Produkte anlegen, das Plugin installieren und Geld verdienen.",
    search: "In der Dokumentation suchen",
    noMatch: "Keine Seiten gefunden für „{query}“.",
    menu: "Menü",
    close: "Schließen",
    back: "Zurück zur Website",
    previous: "Zurück",
    next: "Weiter",
    language: "Sprache",
    nav: "Seiten der Dokumentation",
    copyright: "\u00a9",
  }),
  fr: Object.freeze({
    title: "Documentation",
    description: "Découvrez comment lancer une boutique quickshop pour votre serveur de jeu : créez une boutique, connectez Stripe, ajoutez des produits, installez le plugin et encaissez vos ventes.",
    search: "Rechercher dans la documentation",
    noMatch: "Aucune page ne correspond à « {query} ».",
    menu: "Menu",
    close: "Fermer",
    back: "Retour au site",
    previous: "Précédent",
    next: "Suivant",
    language: "Langue",
    nav: "Pages de la documentation",
    copyright: "\u00a9",
  }),
  es: Object.freeze({
    title: "Documentación",
    description: "Aprende a configurar una tienda quickshop para tu servidor de Minecraft: crea una tienda, conecta Stripe, añade productos, instala el plugin y empieza a cobrar.",
    search: "Buscar en la documentación",
    noMatch: "Ninguna página coincide con \"{query}\".",
    menu: "Menú",
    close: "Cerrar",
    back: "Volver al sitio",
    previous: "Anterior",
    next: "Siguiente",
    language: "Idioma",
    nav: "Páginas de la documentación",
    copyright: "Copyright \u00a9",
  }),
  it: Object.freeze({
    title: "Documentazione",
    description: "Scopri come aprire un negozio quickshop per il tuo server di gioco: crea un negozio, collega Stripe, aggiungi prodotti, installa il plugin e incassa.",
    search: "Cerca nella documentazione",
    noMatch: "Nessuna pagina corrisponde a \"{query}\".",
    menu: "Menu",
    close: "Chiudi",
    back: "Torna al sito",
    previous: "Precedente",
    next: "Successivo",
    language: "Lingua",
    nav: "Pagine della documentazione",
    copyright: "\u00a9",
  }),
  pt: Object.freeze({
    title: "Documentação",
    description: "Aprenda a montar uma loja de itens para o seu servidor de jogo: crie uma loja, conecte o Stripe, adicione produtos, instale o plugin e receba.",
    search: "Buscar na documentação",
    noMatch: "Nenhuma página corresponde a \"{query}\".",
    menu: "Menu",
    close: "Fechar",
    back: "Voltar ao site",
    previous: "Anterior",
    next: "Próxima",
    language: "Idioma",
    nav: "Páginas da documentação",
    copyright: "Copyright \u00a9",
  }),
  cs: Object.freeze({
    title: "Dokumentace",
    description: "Zjisti, jak spustit obchod quickshop pro svůj herní server: založ obchod, připoj Stripe, přidej produkty, nainstaluj plugin a vydělávej.",
    search: "Hledat v dokumentaci",
    noMatch: "Žádné stránky neodpovídají „{query}“.",
    menu: "Menu",
    close: "Zavřít",
    back: "Zpět na web",
    previous: "Předchozí",
    next: "Další",
    language: "Jazyk",
    nav: "Stránky dokumentace",
    copyright: "Copyright \u00a9",
  }),
  tr: Object.freeze({
    title: "Dokümantasyon",
    description: "Oyun sunucun için quickshop eşya mağazasını nasıl kuracağını öğren: mağaza oluştur, Stripe'ı bağla, ürün ekle, plugin'i kur ve ödeme al.",
    search: "Dokümanlarda ara",
    noMatch: "\"{query}\" ile eşleşen sayfa yok.",
    menu: "Menü",
    close: "Kapat",
    back: "Siteye dön",
    previous: "Önceki",
    next: "Sonraki",
    language: "Dil",
    nav: "Dokümantasyon sayfaları",
    copyright: "Telif hakkı \u00a9",
  }),
  uk: Object.freeze({
    title: "Документація",
    description: "Дізнайся, як запустити магазин quickshop для свого ігрового сервера: створи магазин, підключи Stripe, додай товари, встанови плагін і отримуй гроші.",
    search: "Пошук у документації",
    noMatch: "Немає сторінок за запитом «{query}».",
    menu: "Меню",
    close: "Закрити",
    back: "Назад на сайт",
    previous: "Попередня",
    next: "Наступна",
    language: "Мова",
    nav: "Сторінки документації",
    copyright: "\u00a9",
  }),
  ja: Object.freeze({
    title: "ドキュメント",
    description: "ゲームサーバー向けのアイテムショップ quickshop を立ち上げる方法を説明します。ショップの作成、Stripe の接続、商品の追加、プラグインの導入、売上の受け取りまでを扱います。",
    search: "ドキュメントを検索",
    noMatch: "「{query}」に一致するページはありません。",
    menu: "メニュー",
    close: "閉じる",
    back: "サイトに戻る",
    previous: "前へ",
    next: "次へ",
    language: "言語",
    nav: "ドキュメントのページ",
    copyright: "\u00a9",
  }),
  nl: Object.freeze({
    title: "Documentatie",
    description: "Leer hoe je een quickshop-itemshop voor je gameserver opzet: maak een shop, koppel Stripe, voeg producten toe, installeer de plugin en word betaald.",
    search: "Zoeken in de documentatie",
    noMatch: "Geen pagina's gevonden voor \"{query}\".",
    menu: "Menu",
    close: "Sluiten",
    back: "Terug naar de site",
    previous: "Vorige",
    next: "Volgende",
    language: "Taal",
    nav: "Documentatiepagina's",
    copyright: "\u00a9",
  }),
  sv: Object.freeze({
    title: "Dokumentation",
    description: "Lär dig hur du sätter upp en quickshop-butik för föremål till din spelserver: skapa en butik, anslut Stripe, lägg till produkter, installera pluginet och få betalt.",
    search: "Sök i dokumentationen",
    noMatch: "Inga sidor matchar \"{query}\".",
    menu: "Meny",
    close: "Stäng",
    back: "Tillbaka till sidan",
    previous: "Föregående",
    next: "Nästa",
    language: "Språk",
    nav: "Dokumentationssidor",
    copyright: "\u00a9",
  }),
  nb: Object.freeze({
    title: "Dokumentasjon",
    description: "Lær hvordan du setter opp en quickshop-butikk for Minecraft-serveren din: opprett en butikk, koble til Stripe, legg til produkter, installer pluginen og få betalt.",
    search: "Søk i dokumentasjonen",
    noMatch: "Ingen sider samsvarer med «{query}».",
    menu: "Meny",
    close: "Lukk",
    back: "Tilbake til nettstedet",
    previous: "Forrige",
    next: "Neste",
    language: "Språk",
    nav: "Dokumentasjonssider",
    copyright: "\u00a9",
  }),
  da: Object.freeze({
    title: "Dokumentation",
    description: "Lær, hvordan du opsætter en quickshop-butik til din spilserver: opret en butik, forbind Stripe, tilføj produkter, installer pluginet og få penge ind.",
    search: "Søg i dokumentationen",
    noMatch: "Ingen sider matcher \"{query}\".",
    menu: "Menu",
    close: "Luk",
    back: "Tilbage til siden",
    previous: "Forrige",
    next: "Næste",
    language: "Sprog",
    nav: "Dokumentationssider",
    copyright: "\u00a9",
  }),
  fi: Object.freeze({
    title: "Dokumentaatio",
    description: "Opi perustamaan quickshop-tuotekauppa pelipalvelimellesi: luo kauppa, yhdistä Stripe, lisää tuotteita, asenna plugin ja saa maksut.",
    search: "Hae dokumentaatiosta",
    noMatch: "Mikään sivu ei vastaa hakua \"{query}\".",
    menu: "Valikko",
    close: "Sulje",
    back: "Takaisin sivustolle",
    previous: "Edellinen",
    next: "Seuraava",
    language: "Kieli",
    nav: "Dokumentaation sivut",
    copyright: "Copyright \u00a9",
  }),
  sk: Object.freeze({
    title: "Dokumentácia",
    description: "Zisti, ako spustiť obchod quickshop pre svoj herný server: založ obchod, pripoj Stripe, pridaj produkty, nainštaluj plugin a zarábaj.",
    search: "Hľadať v dokumentácii",
    noMatch: "Žiadne stránky nezodpovedajú „{query}“.",
    menu: "Menu",
    close: "Zavrieť",
    back: "Späť na stránku",
    previous: "Predchádzajúca",
    next: "Ďalšia",
    language: "Jazyk",
    nav: "Stránky dokumentácie",
    copyright: "\u00a9",
  }),
  hu: Object.freeze({
    title: "Dokumentáció",
    description: "Ismerd meg, hogyan állíts be egy quickshop tárgyboltot a játékszerveredhez: bolt létrehozása, Stripe csatlakoztatása, termékek hozzáadása, a plugin telepítése és a kifizetések fogadása.",
    search: "Keresés a dokumentációban",
    noMatch: "Nincs találat erre: \"{query}\".",
    menu: "Menü",
    close: "Bezárás",
    back: "Vissza az oldalra",
    previous: "Előző",
    next: "Következő",
    language: "Nyelv",
    nav: "Dokumentációs oldalak",
    copyright: "Copyright \u00a9",
  }),
  ro: Object.freeze({
    title: "Documentație",
    description: "Află cum îți pornești magazinul quickshop pentru serverul tău de joc: creează un magazin, conectează Stripe, adaugă produse, instalează pluginul și încasează bani.",
    search: "Caută în documentație",
    noMatch: "Nicio pagină nu se potrivește cu „{query}”.",
    menu: "Meniu",
    close: "Închide",
    back: "Înapoi la site",
    previous: "Anterioară",
    next: "Următoarea",
    language: "Limbă",
    nav: "Paginile documentației",
    copyright: "\u00a9",
  }),
});
