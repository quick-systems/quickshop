// Turkish documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Turkish versions show them.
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

export const CURRENCY_NAMES_TR = Object.freeze({
  PLN: "Polonya zlotisi",
  EUR: "euro",
  USD: "ABD doları",
  GBP: "İngiliz sterlini",
  CAD: "Kanada doları",
  AUD: "Avustralya doları",
  CHF: "İsviçre frangı",
  SEK: "İsveç kronu",
  NOK: "Norveç kronu",
  DKK: "Danimarka kronu",
  CZK: "Çek korunası",
  BRL: "Brezilya reali",
  JPY: "Japon yeni",
});

export const LANGUAGE_NAMES_TR = Object.freeze({
  en: "İngilizce",
  pl: "Lehçe",
  de: "Almanca",
  fr: "Fransızca",
  es: "İspanyolca",
  it: "İtalyanca",
  pt: "Portekizce (Brezilya)",
  nl: "Felemenkçe",
  sv: "İsveççe",
  nb: "Norveççe",
  da: "Danca",
  fi: "Fince",
  cs: "Çekçe",
  sk: "Slovakça",
  hu: "Macarca",
  ro: "Romence",
  tr: "Türkçe",
  uk: "Ukraynaca",
  ja: "Japonca",
});

export const VARIABLE_DESCRIPTIONS_TR = Object.freeze({
  player: "Alıcının Minecraft takma adı",
  product: "Bu ürünün adı",
  price: "Mağazandaki tek bir adedin fiyatı, promosyon kodlarından önce",
  currency: "Mağazanın para birimi kodu",
  shop: "Mağazanın adı",
  order_id: "Siparişin kimliği, günlüklerde ve alıcıya destek verirken işe yarar",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Yok" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_TR[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_TR[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("tr-TR");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("tr-TR")} - ${max.toLocaleString("tr-TR")}`];
});

const CUSTOM_DOMAIN = {
  section: "Satış",
  slug: "custom-domain",
  title: "Özel alan adı",
  summary: "Mağazanı kendi alan adında aç, örneğin shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Mağazan quickshop bağlantısı yerine sahip olduğun bir alan adında çalışabilir, örneğin shop.example.com. Ödeme, plugin ve teslimat aynı şekilde çalışır. Alıcılar Stripe'ta ödemeyi yaptıktan sonra senin alan adına döner, quickshop bağlantısı da çalışmaya devam eder.",
    },
    { type: "heading", text: "Kurulum" },
    {
      type: "steps",
      items: [
        "Mağazanın “Ayarlar” sayfasını aç, “Özel alan adı” bölümünü bul, alan adını yaz ve “Alan adı ekle”e tıkla. Panel, bu alan adının DNS'ini nerede yönettiğini gösterir, örneğin Cloudflare.",
        DOMAIN_CONNECT
          ? "Panel “Cloudflare ile bağlan” öneriyorsa tıkla, gerekirse Cloudflare'a giriş yap ve değişikliği onayla. Cloudflare iki kaydı da “DNS only” ayarıyla ekler ve seni “Ayarlar”e geri gönderir, DNS orada kendiliğinden kontrol edilir. Aksi halde ya da istersen “Kayıtları elle ekle”e tıkla."
          : "Alan adının DNS'ini yönettiğin yere giriş yap (alan adı sağlayıcında, Cloudflare'da, OVH'de vb.).",
        `${DOMAIN_CONNECT ? "Kayıtları elle eklemek için her birini" : "Her kaydı"} paneldeki tabloda yazdığı gibi tam olarak oluştur: tür, ad, değer ve Cloudflare'da “Proxy status” ayarı “DNS only” olmalı.`,
        "Birkaç dakika bekle ve “DNS'i kontrol et”e tıkla. İki test de geçince alan adının durumu “Live” olur.",
        "Alan adını aç. İlk ziyaret birkaç saniye sürebilir, çünkü HTTPS sertifikası o sırada oluşturulur.",
      ],
    },
    { type: "heading", text: "Kayıtlar" },
    {
      type: "table",
      columns: ["Alan adın", "Kayıt", "Değer", "Proxy"],
      rows: [
        ["Alt alan adı, örn. shop.example.com", "shop adlı CNAME", PROXY_HOST, "DNS only"],
        ["Kök alan adı, örn. example.com", "@ adlı A kaydı", "Panelde gösterilen IP adresi", "DNS only"],
        ["Hepsi", "_quickshop.shop adlı TXT (kök alan adı için _quickshop)", "quickshop-verify= ve panelde gösterilen kod", "Proxy yok"],
      ],
    },
    {
      type: "p",
      text: "TXT kaydı alan adının sana ait olduğunu doğrular ve onu bu mağazaya bağlar, böylece başkası bağlayamaz. Silme. Adları, çoğu DNS sağlayıcısının istediği gibi kendi alan adına göre yaz: shop, @ ya da _quickshop.shop. Sağlayıcın tam ad istiyorsa, örneğin _quickshop.shop.example.com, panelde her kaydın altında gösterilen gri adı kullan.",
    },
    {
      type: "note",
      text: "Cloudflare'da CNAME veya A kaydında “DNS only” (gri bulut) olmalı, asla “Proxied” (turuncu bulut) olmamalı. Turuncu bulut quickshop adresini gizler, bu yüzden “DNS'i kontrol et” geçmez ve alan adı HTTPS sertifikası alamaz. Panel, proxy anahtarı olan her kaydın yanında “DNS only” yazar.",
    },
    {
      type: "note",
      text: `En kolayı alt alan adıdır. Çoğu sağlayıcıda kök alan adında CNAME kaydı olamaz, bu yüzden A kaydı kullanılır. Kök alan adında ${PROXY_HOST} adresini gösteren ALIAS, ANAME veya CNAME flattening de çalışır. Mağaza kendi alan adını (example.com) ya da onun tek bir alt alan adını (shop.example.com) kullanabilir, a.shop.example.com gibi daha derin bir alt alan adını kullanamaz.`,
    },
    { type: "heading", text: "Ne kadar sürer" },
    {
      type: "p",
      text: "Çoğu sağlayıcı yeni kayıtları birkaç dakikada yayınlar, bazıları birkaç saatte, nadir durumlarda ise 48 saate kadar sürer. “DNS'i kontrol et” kayıtları her seferinde baştan kontrol eder, bu yüzden test henüz geçmiyorsa daha sonra tekrar tıkla. Değiştirilen bir kayıt eski TTL süresi kadar önbellekte kalabilir, bu yüzden kurulum sırasında 300 saniyelik bir TTL işe yarar.",
    },
    { type: "heading", text: "Planlar ve ekip" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Özel alan adı her planda çalışır."
        : "Özel alan adı Pro ve Network planlarında vardır. Mağaza sahibi Free planına dönerse alan adı mağazayı açmayı bırakır ama kayıtlı kalır ve sahip Pro veya Network'e geçer geçmez yeniden çalışır.",
    },
    { type: "p", text: "Alan adını yalnızca mağaza sahibi ekleyebilir, bağlayabilir, kontrol edebilir veya kaldırabilir. Giriş, panel ve hukuki belgeler her zaman doğrudan quickshop üzerinde açılır." },
    { type: "heading", text: "Alan adını kaldırma" },
    { type: "p", text: "“Ayarlar” içinde “Kaldır”a tıkla. Mağaza o alan adında hemen çalışmayı bırakır; ardından kayıtları DNS sağlayıcında sil." },
    { type: "heading", text: "Sorun giderme" },
    {
      type: "table",
      columns: ["Gördüğün", "Çözüm"],
      rows: [
        ["“Not pointing to quickshop yet: No CNAME record / No A record”", "Kayıt eksik ya da henüz yayınlanmadı. Adını kontrol et ve birkaç dakika bekle."],
        ["“Cloudflare proxy'si üzerinden”", "Kayıtta “Proxied” (turuncu bulut) var. Cloudflare'da kaydı düzenle ve “Proxy status” ayarını “DNS only” (gri bulut) yap."],
        ["“Başka bir yere işaret ediyor”", "CNAME veya A kaydının değeri farklı. Panelde yazan değerle değiştir."],
        ["“Başka bir kayıt engel oluyor”", "Fazladan bir A veya AAAA (IPv6) kaydı başka yeri gösteriyor, bu yüzden bazı ziyaretçiler mağazaya ulaşamaz. Mesajda belirtilen kaydı sil."],
        ["“Sahiplik TXT kaydı henüz bulunamadı”", "Panelde yazan ad ve değerle bir TXT kaydı oluştur, sonra birkaç dakika bekle."],
        ["“Sahiplik TXT kaydında başka bir değer var”", "Değeri panelden bir kez daha kopyala, tırnak işareti ve boşluk olmadan."],
        [
          "“Bu alan adı başka bir quickshop mağazasına bağlı”",
          "Biri onu daha önce eklemiş. Alan adı senin ise gösterilen TXT kaydını ekle, aynı ada sahip diğer tüm quickshop-verify= TXT kayıtlarını sil, birkaç dakika bekle ve alan adını yeniden ekle: senin mağazana taşınır.",
        ],
        ["“Kök alan adları henüz kullanılamıyor”", "Bir alt alan adı kullan, örneğin shop.example.com."],
        [
          "Tarayıcıda sertifika veya gizlilik uyarısı",
          "Bir dakika bekle ve sayfayı yenile; sertifika ilk ziyarette oluşturulur. Uyarı kalıyorsa “DNS'i kontrol et”e tıkla: alan adının durumu “Live” olmalı.",
        ],
        ["Alan adında düz bir “Bulunamadı” sayfası", "Alan adının durumu “Live” değil: henüz doğrulanmadı, mağaza henüz açık değil ya da sahibinin Pro veya Network planı yok."],
      ],
    },
  ],
};

export const DOCS_TR = [
  {
    section: "İlk adımlar",
    slug: "introduction",
    title: "Giriş",
    summary: "quickshop nedir ve satış nasıl işler.",
    blocks: [
      {
        type: "p",
        text: "quickshop, oyun sunucunda eşya satmanı sağlar - rankler, anahtarlar, kitler ve gerisi - ve oyuncu ödediği anda bunları otomatik olarak teslim eder. Bugün Spigot ve Paper'da 1.8.8'den itibaren, Folia'da 1.20.1'den itibaren Minecraft Java Edition sunucuları ile BungeeCord, Waterfall ve Velocity ağları desteklenir. Başka oyunlar daha sonra gelecek. Ayrıntılar için [Desteklenen platformlar](#platforms) makalesine bak.",
      },
      {
        type: "p",
        text: "Sistemin üç parçası var. Panelde mağazalarını, ürünlerini ve ödemelerini kurarsın. Oyuncular mağaza sayfasından alışveriş yapar. Sunucundaki quickshop plugin'i ödenmiş siparişleri alır ve komutlarını konsolda çalıştırır.",
      },
      {
        type: "p",
        text: "Para sende kalır. Ödemeler kendi Stripe hesabında oluşur, quickshop bakiyeni asla tutmaz ve Stripe parayı olağan takvimine göre banka hesabına gönderir. Ücretsiz başla; daha düşük komisyon ya da daha fazla mağaza işine yaradığında Pro veya Network'e geç.",
      },
      {
        type: "note",
        text: "Giriş için bir Discord hesabına, ülkende ödeme kabul edebilen bir Stripe hesabına ve plugin kurabildiğin bir Minecraft sunucusuna ihtiyacın var. Panel Türkçe de kullanılabilir; düğme adları burada tırnak içinde verilir.",
      },
      {
        type: "p",
        text: "Yeni mi başlıyorsun? Sırayla [Mağaza oluştur](#create-a-shop), [Stripe'ı bağla](#connect-stripe) ve [Yayına geçmeden önce kontrol listesi](#go-live) makalelerini oku. [Sorun giderme](#troubleshooting) en sık görülen mesajları toplar ve ne yapacağını söyler.",
      },
    ],
  },
  {
    section: "İlk adımlar",
    slug: "create-a-shop",
    title: "Mağaza oluştur",
    summary: "İlk mağazanı bir dakikada aç.",
    blocks: [
      { type: "p", text: "Discord ile giriş yap, paneli aç ve “Yeni mağaza”a tıkla. Sihirbaz beş şey sorar ve yanında mağazanın canlı önizlemesini gösterir:" },
      {
        type: "table",
        columns: ["Adım", "Ne seçmeli"],
        rows: [
          ["“Name”", `Mağaza başlığında görünen ad, en fazla ${MAX_SHOP_NAME} karakter.`],
          ["“Oyun”", "Minecraft. Başka oyunlar daha sonra gelecek."],
          ["“Para birimi”", "Oyuncuların ödeme yaptığı para birimi. Ürün fiyatlarını bununla belirlersin ve Stripe bununla tahsil eder. Bkz. [Para birimleri ve diller](#currencies-languages)."],
          [
            "“Dil”",
            "Mağazanın, sepetin, mesajların ve Stripe ödemesinin dili. Başlangıçta tarayıcının dilidir; PLN veya JPY gibi bir para birimi seçmek, sen kendin seçene kadar uygun dili önerir.",
          ],
          ["“Gözden geçir”", "Her şeyi kontrol et ve “Mağaza oluştur”a tıkla. “Düzenle” istediğin adıma geri götürür."],
        ],
      },
      { type: "p", text: "Adı, para birimini ve dili sonradan mağazanın “Ayarlar” sayfasından değiştirebilirsin." },
      { type: "heading", text: "Oluşturduktan sonra" },
      {
        type: "p",
        text: "Mağaza sayfasına gelirsin. Burada toplam kazancı, satış grafiğini, son 24 saatin, 7 günün ve 30 günün gelirini ve “Yönet” ızgarasını görürsün: “Ürünler”, “Sunucu modları”, “Promosyon kodları”, “Voucher'lar”, “Siparişler”, “Ekip”, “MOTD” ve “Ayarlar”. “Düzenle” ayarları açar, “Gör” mağaza sayfasını yeni sekmede açar.",
      },
      {
        type: "note",
        text: "Yeni mağaza henüz açık değildir. Sayfası “not found” döner ve bir tema kurana kadar ödeme reddedilir. “Bir tema seç” afişi seni oraya götürür. Bkz. [Yayına geçmeden önce kontrol listesi](#go-live).",
      },
      { type: "heading", text: "Kaç mağaza" },
      {
        type: "p",
        text: `Free'de kendine ait ${SHOP_LIMIT} mağaza, Pro'da en fazla ${PRO_LIMITS.shops} mağaza açabilirsin; Network'te adil kullanım çerçevesinde plan sınırı yoktur. Başkalarının seninle paylaştığı mağazalar sayılmaz. Genelde sunucu veya ağ başına bir mağaza açılır. Daha küçük bir plana geçtiğinde mevcut mağazaların çalışmaya devam eder; yalnızca yenisini açamazsın.`,
      },
      {
        type: "p",
        text: "quickshop güncel belgeleri kabul etmeni isterse listelenen belgeleri oku, kutuyu işaretle ve devam et. Göz atma, veri dışa aktarma ve hesabı silme bunu asla gerektirmez.",
      },
    ],
  },
  {
    section: "İlk adımlar",
    slug: "connect-stripe",
    title: "Stripe'ı bağla",
    summary: "Satışa başlamadan önce ödemeleri kur.",
    blocks: [
      {
        type: "p",
        text: "Panel menüsünden “Cüzdan”ı aç ve “Stripe'ı bağla”a tıkla. Stripe kendi sayfalarında işletme ve banka hesabı bilgilerini ister, sonra seni geri gönderir. Bunu yapmadan hiçbir şey satamazsın, çünkü ödemeler doğrudan senin hesabına gider.",
      },
      {
        type: "table",
        columns: ["Durum", "Ne anlama gelir"],
        rows: [
          ["“Bağlı değil”", "Henüz bir Stripe hesabın yok. “Stripe'ı bağla”a tıkla."],
          ["“Kurulum bitmedi”", "Stripe'ın hâlâ bilgiye ihtiyacı var. “Stripe kurulumunu bitir”a tıkla; sayfa Stripe'ın kaç maddeyi beklediğini gösterir."],
          [
            "“İncelemede”",
            "Bilgiler gönderildi ve Stripe inceliyor. Genelde bir güne kadar sürer ve yapman gereken bir şey yoktur. Test modundaki bir hesap, canlı moda geçirene kadar burada kalabilir.",
          ],
          ["“Bağlı”", "Satış yapabilirsin. Sayfa ülkeni ve ödeme alacağın para birimini gösterir."],
        ],
      },
      {
        type: "p",
        text: "Durumun altındaki liste “İşletme bilgileri gönderildi”, “Kart ödemeleri açık” ve “Bankana para aktarımı açık” adımlarını izler. “Stripe paneli” Stripe hesabını açar; ödemeleri, iadeleri, itirazları ve ödemeye çıkan tutarları orada görürsün. Bağlandıktan sonra aşağıdaki “ALICILAR İÇİN FATURALAR” anahtarı satışların için Stripe faturalarını açar (bkz. [Faturalar ve makbuzlar](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop kart bilgilerini ya da Stripe API anahtarlarını asla görmez. Tek bir Stripe hesabı tüm mağazalarına yeter. Ekip üyesi olarak yalnızca yönetmene yardım ettiğin mağazalar ödemeleri senin değil, sahiplerinin Stripe hesabına alır.",
      },
    ],
  },
  {
    section: "İlk adımlar",
    slug: "go-live",
    title: "Yayına geçmeden önce kontrol listesi",
    summary: "Oyuncular alışverişe başlamadan önce mağazanın ihtiyaç duyduğu her şey.",
    blocks: [
      {
        type: "steps",
        items: [
          "“Cüzdan” sayfası Stripe'ı “Bağlı” olarak gösteriyor.",
          "Mağazada bir tema var. “Temalar”i aç, bir tema seç ve mağazaya kur - mağazayı açan şey tam olarak budur.",
          "Komutları olan ve “Mağazada göster” açık en az bir ürün var.",
          "Plugin kurulu, mağaza kimliği ve API anahtarı yapılandırmasında ve /quickshop test “Connected to the API successfully.” yanıtını veriyor.",
          "Mağazanın “Ayarlar” sayfası “SUNUCUNU BAĞLAMA” bölümünde “Plugin bağlı” gösteriyor.",
          "Deneme teslimatı yap: bir voucher oluştur, mağaza sayfasında kendi takma adınla kullan ve komutların çalışmasını izle. Hiçbir şeye mal olmaz ve “Siparişler” içinde ücretsiz sipariş olarak görünür.",
        ],
      },
      {
        type: "p",
        text: "Sonra mağaza sayfasındaki “Gör” düğmesinin bağlantısını paylaş: https://quickshop.kotelek.dev/shop/<mağazanın kimliği>. Discord'daki ve başka yerlerdeki bağlantı önizlemeleri logonu ve mağaza adını gösterir.",
      },
    ],
  },

  {
    section: "Mağazan",
    slug: "shop-settings",
    title: "Mağaza ayarları",
    summary: "“Ayarlar” sayfasındaki her seçenek.",
    blocks: [
      {
        type: "p",
        text: "Mağazanı aç ve “Ayarlar”e (veya “Düzenle”e) tıkla. Değişiklikler ekranın altındaki çubukta toplanır: “Değişiklikleri kaydet” (veya Ctrl+S / Cmd+S) kaydeder, “Vazgeç” vazgeçer; kaydedilmemiş değişiklikler varken sayfadan çıkarsan sorulur.",
      },
      {
        type: "table",
        columns: ["Seçenek", "Ne yapar", "Sınırlar"],
        rows: [
          ["“Mağaza adı”", "Mağaza başlığında ve bağlantı önizlemelerinde görünür.", `En fazla ${MAX_SHOP_NAME} karakter.`],
          ["“Logo”", "Mağaza başlığında ve bağlantı önizlemelerinde görünür.", "PNG, JPG, WEBP veya GIF, en fazla 2 MB."],
          ["“Para birimi”", "Oyuncuların ödeme yaptığı para birimi. Yenisini kaydetmek tüm ürünlerin fiyatlarını yeniden hesaplar, ayrıntılar aşağıda.", `Desteklenen ${CURRENCIES.length} para biriminden biri.`],
          [
            "“Mağaza dili”",
            "Oyuncular mağazayı, sepeti ve Stripe ödemesini bu dilde görür. Ürün adları ve açıklamaları senin yazdığın gibi kalır.",
            `Desteklenen ${LOCALES.length} dilden biri.`,
          ],
          [
            "“Ağ adresi”",
            "Oyuncuların girdiği herkese açık adres, örneğin play.example.net. Mağaza bu durumda canlı oyuncu sayısını ve “IP'yi kopyala” düğmesini gösterir. İkisini de gizlemek için boş bırak.",
            `En fazla ${MAX_NETWORK_ADDRESS} karakter.`,
          ],
        ],
      },
      { type: "heading", text: "Para birimini değiştirme" },
      {
        type: "p",
        text: "Yeni para birimini kaydetmek onay ister, ardından tüm ürünlerin fiyatlarını ve özgün (üstü çizili) fiyatlarını bugünün kuruyla yeniden hesaplar; sonuç kuruşa (JPY için tam yene) yuvarlanır. Oyuncular yeni fiyatları hemen görür. Eski siparişler kendi para birimini korur. Yüzdelik promosyon kodlarında değişiklik gerekmez. Seçenek fiyatları, sabit indirimli fiyatlar, sabit tutarlı kodlar, minimum sepet tutarları ve aylık hedef de çevrilir.",
      },
      {
        type: "note",
        text: "Bugünün kuru alınamazsa hiçbir şey kaydedilmez ve panel “Today's exchange rate could not be loaded, so nothing was changed.” mesajını gösterir. Birkaç dakika sonra tekrar dene.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "“TEMA” paneli kurulu temayı gösterir. Temanın birden fazla renk paleti varsa sahibi buradan paletleri değiştirebilir ve mağaza yeni renkleri hemen kullanır. “Temayı değiştir” tema mağazasını, “Görünümü özelleştir” ise mağazanın Look sayfasını açar. Bkz. [Temalar](#themes) ve [Look](#look).",
      },
      { type: "heading", text: "Sunucunu bağlama" },
      {
        type: "p",
        text: "Bu bölüm plugin kurulumunda yol gösterir: “Bu mağaza için anahtar oluştur”, “Kimliği kopyala”, iki değeri plugin yapılandırmasına yapıştırma ve /quickshop test komutu. Plugin quickshop'a bağlandığında alttaki durum değişir. Bkz. [Plugin kurulumu](#install-plugin).",
      },
      { type: "heading", text: "Mağazayı silme" },
      {
        type: "p",
        text: "“TEHLİKELİ BÖLGE”u yalnızca sahibi görür. “Mağazayı sil” mağazayı ürünleri, sunucu modları, promosyon kodları, voucherlar, siparişler ve yüklenen görsellerle birlikte kalıcı olarak siler. Sipariş geçmişini saklamak istiyorsan önce “Hesap” sayfasındaki “Verilerini iste” seçeneğini kullan. Silme şu durumlarda reddedilir:",
      },
      {
        type: "list",
        items: [
          "bir siparişin Stripe'ta açık bir itirazı var - Stripe kapatana kadar bekle;",
          "son 120 gün içindeki ücretli veya ücretsiz bir sipariş ne teslim edilmiş ne de iade edilmiş - önce teslim et, teslim edildi olarak işaretle ya da parayı iade et;",
          "bu mağazada hâlâ açık bir Stripe ödemesi var veya banka havalesi gibi gecikmeli bir ödeme bekleniyor - ödenmesini ya da süresinin dolmasını bekle (ödemelerin süresi yaklaşık 30 dakikada dolar).",
        ],
      },
    ],
  },
  {
    section: "Mağazan",
    slug: "currencies-languages",
    title: "Para birimleri ve diller",
    summary: "Oyuncuların neyle ödediği ve hangi dilde okuduğu.",
    blocks: [
      { type: "heading", text: "Para birimleri" },
      {
        type: "p",
        text: `Bir mağazanın tek bir para birimi vardır: ${CURRENCY_LIST}. Oyuncular her zaman bununla öder - mağazada para birimi anahtarı yoktur. Ödeme alacağın para biriminden farklıysa Stripe dönüştürür.`,
      },
      {
        type: "p",
        text: "Promosyon kodlarından sonra her ücretli siparişin tutarı, o para birimi için Stripe'ın minimumuna eşit veya daha fazla olmalıdır. Toplam düşük olduğu sürece sepet minimumu gösterir ve ödeme, tutarla birlikte “Minimum sipariş tutarı ...” yanıtını verir. Ücretsiz siparişin (100% kod veya voucher) minimumu yoktur. Tek bir ürünün fiyatı tablodaki aralıklara uymalıdır.",
      },
      {
        type: "table",
        columns: ["Para birimi", "En küçük ücretli sipariş", "Tek ürünün fiyatı"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY'nin kesirli birimi yoktur: fiyatlar tam yen olarak girilir.",
          "Stripe ödemelerini başka bir para biriminde alıyorsan Stripe toplamı dönüştürür ve toplam o para biriminin minimumunu da karşılamalıdır (örneğin 2.00 PLN veya 15.00 CZK). Çok düşük bir toplam “Bu sipariş, mağazanın kabul edebileceği en düşük ödemenin altında. Daha fazla ürün ekle.” mesajını alır. Fiyatları ödeme aldığın para biriminde belirlemek bunu önler.",
        ],
      },
      { type: "heading", text: "Diller" },
      { type: "p", text: `Mağaza, “Ayarlar” içinde ayarlanan dilde konuşur: ${LANGUAGE_LIST}. Oyuncular dili değiştiremez.` },
      {
        type: "p",
        text: "Çevrilenler: düğmeler, sepet, mesajlar ve hatalar ile Stripe ödeme sayfası (Ukraynacada Stripe dili kendisi seçer). Çevrilmeyenler: kendi yazdığın her şey (mağaza adı, ürünler, sunucu modları, MOTD), makbuz e-postaları ve bağlantı önizlemeleri. Hukuki sayfalar İngilizce ve Lehçe vardır; diğer diller İngilizce sürümlere bağlanır.",
      },
    ],
  },
  {
    section: "Mağazan",
    slug: "team",
    title: "Mağazana insan davet et",
    summary: "Girişini paylaşmadan ekibin mağazayı yönetmesine izin ver.",
    blocks: [
      {
        type: "p",
        text: `Birini yardıma çağırmak için mağazanı aç ve “Ekip”e tıkla (mağaza menüsünde veya “Yönet” ızgarasında). E-posta adresiyle ya da Discord kullanıcı adıyla davet edersin - görünen ad değil, giriş yapılan @'li ad. Ekip koltukları mağaza sahibinin planıyla gelir: Free'de yoktur, Pro'da mağaza başına en fazla ${PRO_LIMITS.teamMembers} kişi, Network'te ${NETWORK_LIMITS.teamMembers} kişidir ve bekleyen davetler de buna dahildir. Daha küçük bir plana geçildiğinde zaten ekipte olan kişiler kalır.`,
      },
      {
        type: "steps",
        items: [
          "Mağazanı, sonra “Ekip”i aç.",
          "E-posta adresini veya Discord kullanıcı adını yaz ve “Davet et”a tıkla.",
          "Davet edilen kişi bağlantılı bir e-posta alır. E-posta gönderilebilecek bir adres yoksa bağlantı panoya kopyalanır ve onu kendin gönderirsin. “Bekleyen davetler” her bağlantıyı bir kopyalama düğmesiyle gösterir.",
          "Kişi Discord ile giriş yapar ve daveti kabul eder. Mağaza o zaman onun panelinde “Seninle paylaşıldı” etiketiyle görünür.",
        ],
      },
      {
        type: "p",
        text: "Davet yalnızca belirttiği kişi için çalışır: e-posta daveti o e-posta adresine sahip Discord hesabı için, kullanıcı adı daveti o Discord kullanıcı adına sahip hesap için. 7 gün geçerlidir; kullanılana ya da geri çekilene kadar durur. Saatte en fazla 20 davet gönderebilirsin.",
      },
      {
        type: "p",
        text: "Pro'da ekipteki herkes mağazanın tamamını yönetir: ürünleri, sunucu modlarını, promosyon kodlarını, voucherları, MOTD'yi, siparişleri ve iadeleri. Network'te her kişiye ne yapabileceğini belirleyen bir rol verirsin; örneğin siparişlerle ve teslimatlarla ilgilenen ama ürünlere dokunmayan destek ekibi. Bir ekip üyesinin oluşturduğu API anahtarı da bu mağaza için çalışır, yani üye plugin'i kendi sunucusunda çalıştırabilir.",
      },
      {
        type: "note",
        text: "Mağazayı silmek, temasını, paletini veya Look'unu değiştirmek, siparişleri elle teslim edildi olarak işaretlemek, insanları davet etmek ve çıkarmak yalnızca sana, sahibine aittir - planın, diğer mağazaların ve Stripe ödemelerin sende kalır. “Ekip” sayfasında birini çıkardığında, bu mağaza için oluşturduğu API anahtarları dahil erişimi hemen sona erer. Ekip üyesi mağazadan kendisi de ayrılabilir.",
      },
      { type: "heading", text: "Davet reddedildiğinde" },
      {
        type: "table",
        columns: ["Mesaj", "Ne yapmalı"],
        rows: [
          ["“This invitation was sent to ...”", "Kişi başka bir Discord hesabıyla giriş yapmış. Davet edilen hesapla giriş yapsın."],
          ["“Sign out and sign in with Discord again ...”", "quickshop kişinin güncel Discord kullanıcı adını okuyamadı. Yeniden giriş yapmak onu yeniler."],
          ["“Birden fazla hesap bu Discord kullanıcı adıyla eşleşiyor”", "Bu kişiyi e-posta adresiyle davet et."],
          ["“Bu davet artık geçerli değil”", "Davetin süresi dolmuş, kullanılmış veya geri çekilmiş. Yeni bir davet gönder."],
        ],
      },
    ],
  },
  {
    section: "Mağazan",
    slug: "motd",
    title: "Günün mesajı (MOTD)",
    summary: "Mağazanın en üstünde haberler ve bağlantılar.",
    blocks: [
      {
        type: "p",
        text: "Mağazanı aç ve “MOTD”ye tıkla. “Mağazamda göster”u aç, ihtiyacın olan alanları doldur ve kaydet (Ctrl+S / Cmd+S). Önizleme mesajı bilgisayarda ve telefonda gösterir. Anahtar kapalıysa ya da tüm alanlar boşsa hiçbir şey görünmez.",
      },
      {
        type: "table",
        columns: ["Alan", "Nedir", "Sınır"],
        rows: [
          ["“Vurgu”", "Bir tonu olan afişteki kısa satır: “Bilgi”, “Başarı”, “Uyarı” veya “Tehlike”.", `${MOTD_LIMITS.highlight} karakter`],
          ["“Başlık”", "Tek satırlık başlık.", `${MOTD_LIMITS.title} karakter`],
          [
            "“MESAJ”",
            "Ana metin. **kalın**, *italik*, [etiket](https://example.com) ve satır sonlarını destekler; geri kalan her şey düz metin olarak görünür.",
            `${MOTD_LIMITS.body} karakter`,
          ],
          ["“DUYURU”", "Daha küçük bir not, örneğin bakım saatleri. Kalın, italik ve bağlantıları destekler.", `${MOTD_LIMITS.notice} karakter`],
          ["“Bağlantılar”", "Düğmeler, örneğin Discord veya Kurallar.", `En fazla ${MOTD_LIMITS.links}, etiketler en fazla ${MOTD_LIMITS.linkLabel} karakter`],
        ],
      },
      { type: "note", text: "Yalnızca https:// bağlantıları kabul edilir, adreste kullanıcı adı ve parola olmamalıdır. MOTD'nin sayfada nerede görüneceği temaya bağlıdır." },
    ],
  },

  {
    section: "Satış",
    slug: "add-products",
    title: "Ürün ekle",
    summary: "Oyuncuların satın alabileceği eşyaları oluştur.",
    blocks: [
      { type: "p", text: `Mağazanda “Ürünler”ı aç ve “Ürün ekle”a tıkla. Bir ürün için ad, fiyat ve genellikle onu teslim eden komutlar gerekir. Bir mağazada Free en fazla ${FREE_LIMITS.activeProductsPerShop}, Pro en fazla ${PRO_LIMITS.activeProductsPerShop} ürün gösterir; Network'te plan sınırı yoktur. Gizlenen ürünler sayılmaz.` },
      {
        type: "table",
        columns: ["Alan", "Ne yapar", "Sınırlar"],
        rows: [
          ["“Name”", "Oyuncunun gördüğü ad, örn. “VIP rankı”.", `Zorunlu, en fazla ${PRODUCT_LIMITS.name} karakter.`],
          ["“Açıklama”", "Mağazada adın altında görünür. Satır sonları korunur.", `İsteğe bağlı, en fazla ${PRODUCT_LIMITS.description} karakter.`],
          ["“Ürün görseli”", "Mağaza sayfasında ürünün yanında görünür.", "İsteğe bağlı. PNG, JPG, WEBP veya GIF, en fazla 2 MB."],
          [
            "“Sunucu modu”",
            "Mağazanın sunucu modları varsa görünür. Siparişler o modun sunucusuna gider. Varsayılan “Belirli bir mod yok, Tümü'nde görünür”.",
            "Bkz. [Sunucu ve ağ modları](#server-modes).",
          ],
          ["“Komutlar”", "Satın alınanı teslim eden konsol komutları. Bkz. [Komutlar ve değişkenler](#commands).", `En fazla ${PRODUCT_LIMITS.commands} komut, toplam ${PRODUCT_LIMITS.action} karakter.`],
          [
            "“Fiyat”",
            "Mağaza para biriminde tek bir adedin fiyatı. Kuruşları nokta ile ayır, örn. 9.99; JPY tam yen kabul eder. Form, tek bir adet en küçük ücretli siparişten ucuzsa uyarır.",
            "En küçük birimden para biriminde yaklaşık 100.000 ABD dolarına kadar, bkz. [Para birimleri ve diller](#currencies-languages).",
          ],
          ["“Asıl fiyat”", "İndirimdeyken fiyatın yanında üstü çizili görünür.", "İsteğe bağlı, fiyattan yüksek olmalı."],
          [
            "“Sipariş başına sınır”",
            "Bir siparişteki bu üründen en fazla adet. Oyuncunun yalnızca bir kez ihtiyaç duyduğu rankler için 1 yaz.",
            `İsteğe bağlı, 1 ile ${PRODUCT_LIMITS.maxPerOrder} arası. Boş bırakılırsa 64 olur.`,
          ],
          ["“Mağazada göster”", "Kapalıyken ürün gizlenir: oyuncular onu göremez ve satın alamaz, ama voucherları çalışmaya devam eder.", "Varsayılan açık."],
        ],
      },
      { type: "p", text: "Komutsuz bir ürün satılabilir, ancak teslimatı sunucuda hiçbir şey yapmaz - bunu yalnızca kendin elle teslim ettiğin şeyler için kullan." },
      { type: "heading", text: "Ürünleri yönetme" },
      {
        type: "list",
        items: [
          "“Ürünler” sayfası her ürünü fiyatı, indirimli fiyatı, ilk komutu ve “Gizli” ile “Max” (sipariş başına sınır) etiketleriyle gösterir. Arama kutusu ürünleri ada veya komuta göre bulur.",
          "“Düzenle” formu açar. Formun üstündeki “Çoğalt”, alanları doldurulmuş ve adına “ (kopya)” eklenmiş bir kopya açar; kopya yalnızca kaydettiğinde oluşur.",
          "Fiyat değişikliği mağazaya hemen yansır. Sepetinde zaten ürün olan bir oyuncu yeni fiyatı Stripe sayfasında öder.",
          "Bir ürünü gizlemek veya silmek onu satıştan hemen kaldırır. Sepetinde o ürün olan oyuncu “Artık satışta değil, sepetinden çıkarıldı” mesajını görür ve kalanı ödeyebilir.",
          "Bir ürünü silmek voucherlarını da siler. Verilmiş siparişler kalır ve teslim edilmemiş olanlar, satın alındıkları komutlarla teslim edilmeye devam eder.",
        ],
      },
    ],
  },
  {
    section: "Satış",
    slug: "import",
    title: "Tebex veya CraftingStore'dan içe aktarma",
    summary: "Kategorilerini ve paketlerini dakikalar içinde taşı.",
    blocks: [
      {
        type: "p",
        text: "Tebex veya CraftingStore'dan mı geçiyorsun? Mağazanda “Ürünler”ı aç ve “İçe aktar”a tıkla. quickshop anahtarınla kataloğunu okur, bulduklarını gösterir ve seçtiğin paketleri mağazana gizli ürünler olarak kopyalar.",
      },
      {
        type: "steps",
        items: [
          "Tebex'i veya CraftingStore'u seç ve anahtarını yapıştır. Tebex'te bu, oluşturucu panelinde “Developers”, “API keys” altındaki “Public token”dır. CraftingStore'da, panelinde “Servers” altındaki sunucularından birinin token'ıdır.",
          "“Paketleri yükle”a tıkla. Liste her paketin adını, fiyatını, açıklamasını ve görselini kategoriye göre gruplayarak, quickshop'un neleri kopyalayamadığıyla birlikte gösterir.",
          "İstediğin paketleri işaretle ve “İçe aktar”a tıkla. Mağazada zaten bulunan bir ürünle aynı ada sahip paketlerin işareti başlangıçta kaldırılmıştır.",
          "Sonraki sayfa her ürünün hâlâ neye ihtiyacı olduğunu gösterir. Her birini aç, komutları ekle, fiyatı kontrol et ve “Mağazada göster”u aç.",
        ],
      },
      { type: "heading", text: "Neler kopyalanır" },
      {
        type: "table",
        columns: ["Eski mağazanda", "quickshop'ta"],
        rows: [
          ["Paket adı", `Ürün adı, en fazla ${PRODUCT_LIMITS.name} karakter.`],
          ["Fiyat", "Aynı sayı. Eski mağaza başka bir para birimi kullanıyorsa dönüştürülmez, o yüzden kontrol et."],
          ["Açıklama", `Biçimlendirmesiz düz metin (satır sonları ve madde işaretleri korunur), en fazla ${PRODUCT_LIMITS.description} karakter.`],
          ["Görsel", "Tebex veya CraftingStore onu kendi sunucusunda barındırıyorsa ve 2 MB'a kadar PNG, JPG, WEBP veya GIF ise quickshop'a kopyalanır."],
          [
            "Kategori",
            "Aynı adlı (en fazla 40 karakter) ve dahili adresi olmayan bir sunucu modu, bu yüzden her sunucu onu teslim edebilir. Alt kategori “Kategori / Alt kategori” adlı bir mod olur, aynı adlı mevcut bir mod yeniden kullanılır. Bir mağazada en fazla 30 mod olabilir; bu sınırı aşan ürünler modsuz gelir. Modsuz içe aktarmak için bu seçeneği kapat.",
          ],
          ["Kapalı miktar (Tebex)", "Sipariş başına sınır 1."],
        ],
      },
      { type: "heading", text: "Neleri elle tamamlarsın" },
      {
        type: "list",
        items: [
          "Komutlar. Ne Tebex ne de CraftingStore paket komutlarını başka uygulamalara açar, bu yüzden her ürün komutsuz gelir. Bkz. [Komutlar ve değişkenler](#commands); alıcının takma adı {player}'dır.",
          "Abonelikler. quickshop tek seferlik satın alma satar, bu yüzden yalnızca abonelik olarak sunulan Tebex paketleri içe aktarılmaz; iki şekilde de satılan paketler tek seferlik satın alma olarak gelir.",
          "Ücretsiz paketler, fiyatsız paketler ve mağazanın aralığı dışındaki fiyatlar içe aktarılmaz. Ücretsiz eşyaları voucher veya 100% promosyon koduyla dağıt.",
          "Seçenekler, değişkenler, oyuncu başına sınırlar, kampanyalar ve indirimler kopyalanmaz.",
          "Başka yerde barındırılan görseller kopyalanmaz. Onları ürün formunda yükle.",
          "Tebex'in diğer uygulamalara göstermediği, Tebex'in dinamik kategorilerindeki paketler.",
        ],
      },
      {
        type: "note",
        text: `Anahtar yalnızca bu içe aktarma için kullanılır. quickshop onu kaydetmez veya günlüğe yazmaz ve eski mağazanda hiçbir şeyi değiştirmez. İçe aktarılan ürünler “Mağazada göster”u açana kadar gizlidir, bu yüzden oyuncular komutsuz bir ürünü asla görmez. Tek içe aktarmada en fazla ${MAX_IMPORT_PACKAGES} paket.`,
      },
    ],
  },
  {
    section: "Satış",
    slug: "commands",
    title: "Komutlar ve değişkenler",
    summary: "Sipariş teslim edilirken sunucuda ne çalışır.",
    blocks: [
      {
        type: "p",
        text: `Bir ürünün en fazla ${PRODUCT_LIMITS.commands} konsol komutu olabilir. Komutlar sunucu konsolunda yukarıdan aşağıya, satın alınan her adet için bir kez çalışır: 3 sandık anahtarı olan bir sepet anahtar komutunu 3 kez çalıştırır. Baştaki eğik çizgiyi yazma - editör onu işaretler ve kaldırmayı önerir.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Değişkenler" },
      { type: "p", text: "Bir değişken eklemek için komuta { yaz veya “Değişkenler”ı aç. Editör her komutun altında, örnek değerlerle nasıl çalışacağını gösterir." },
      {
        type: "table",
        columns: ["Değişken", "Yerine geçen", "Örnek"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_TR[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} sunucundaki plugin tarafından doldurulur; {{player}} ve %player% de çalışır. Diğerlerini quickshop sipariş verilirken doldurur, bu yüzden plugin'in her sürümünde çalışırlar. {price} iki ondalık basamaklıdır (JPY için hiç yok). Süslü parantez içindeki diğer her şey yazdığın gibi gönderilir ve editör bu konuda uyarır.",
      },
      { type: "heading", text: "Şablonlar" },
      {
        type: "p",
        text: "Şablonlar (“Hazır ayarlar”), genelde değiştirdiğin kısmı seçili halde hazır bir komut ekler, böylece yazmaya başlaman yeter. Yanlarında belirtilen plugin'in sunucunda kurulu olması gerekir. Adlar panelde göründüğü gibidir.",
      },
      {
        type: "table",
        columns: ["Şablon", "Plugin", "Komut"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Editör kısayolları" },
      {
        type: "list",
        items: [
          "Enter aşağıya yeni bir komut ekler ve satırı imlecin olduğu yerden böler. Boş bir komutta Backspace onu siler.",
          "Alt+yukarı ok ve Alt+aşağı ok komutu taşır; ok düğmeleri de aynısını yapar.",
          "Birkaç satır yapıştırmak her satır için bir komut oluşturur.",
          "Ctrl+Enter veya Cmd+Enter ürünü kaydeder.",
          "Sekmeler ve diğer kontrol karakterleri reddedilir.",
        ],
      },
      { type: "note", text: "Komutlar her siparişe, sipariş verildiği anda kopyalanır. Ürünü sonradan düzenlemek, teslim edilmeyi bekleyen siparişleri değiştirmez." },
    ],
  },
  {
    section: "Satış",
    slug: "promo-codes",
    title: "Promosyon kodları",
    summary: "Kodlarla indirim ver.",
    blocks: [
      { type: "p", text: "Mağazanda “Promosyon kodları”u aç. “Kod”, “İndirim %” ve istersen “Maks. kullanım” alanlarını doldur, sonra kodu oluştur. Kod mağazada hemen çalışır." },
      {
        type: "table",
        columns: ["Alan", "Kurallar"],
        rows: [
          ["“Kod”", `En fazla ${MAX_CODE_LENGTH} karakter, boşluksuz, mağazada benzersiz. Büyük harfle kaydedilir; oyuncular onu istedikleri harf boyutuyla yazabilir.`],
          ["“İndirim %”", "1 ile 100 arasında tam sayı."],
          ["“Maks. kullanım”", `Boş bırakmak sınırsız demektir, aksi halde 1 ile ${MAX_USES} arası. Kodlu ödeme başladığında kullanım sayılır; o ödeme ödenmeden zaman aşımına uğrarsa geri verilir.`],
        ],
      },
      {
        type: "p",
        text: "Her kodun durumu “Aktif” veya “Tükendi” olur ve bir kullanım çubuğu vardır. “Düzenle” indirimi ve kullanım sınırını değiştirir; silmek kodu hemen devre dışı bırakır. Bir kodun bitiş tarihi olabilir; yoksa kampanya bitince kodu sil.",
      },
      { type: "heading", text: "Ödeme sırasında" },
      {
        type: "list",
        items: [
          "Oyuncular kodu sepetteki “Promosyon kodu (isteğe bağlı)” alanına yazar. İndirim Stripe ödeme sayfasında görünür.",
          "Yüzde, sepetteki her üründen düşülür ve adet başına yuvarlanır. Pro ve Network'te bir kod sabit bir tutar da düşebilir veya yalnızca bazı ürünler ya da kategoriler için geçerli olabilir.",
          "100% kod siparişi ücretsiz yapar: Stripe atlanır, minimum yoktur ve sipariş hemen teslimata gider.",
          "Diğer durumlarda indirimden sonraki toplam yine de para biriminin en küçük ücretli siparişine ulaşmalıdır.",
        ],
      },
      { type: "heading", text: "Kullanım sınırlı kodlar" },
      {
        type: "p",
        text: "Oyuncu kodlu bir ödeme başlattığında, onun için yaklaşık 30 dakika boyunca bir kullanım ayrılır, böylece kod sınırın izin verdiğinden fazla kullanılamaz. Terk edilen ödeme, Stripe onu sonlandırdığında kullanımı geri verir. Sınırlı bir kodda, ağ adresine göre tanınan tek bir alıcı yarım saatte o kodla bir ödeme başlatabilir (en az 20 kullanımlı kodlarda iki), ödense de ödenmese de; sonraki deneme “Bu kodla açık bir ödemen zaten var. Onu tamamla veya daha sonra tekrar dene.” mesajını görür. Sınırlı kodlu ödemelerde yalnızca anında onaylanan yöntemler sunulur; birkaç günde sonuçlanan havale veya kuponlar sunulmaz.",
      },
      { type: "note", text: "Bu yüzden 1 kullanımlık bir kod, biri Stripe sayfasında oturup ödeme yapmıyorsa en fazla yarım saat boyunca kullanılmış gibi görünebilir." },
    ],
  },
  {
    section: "Satış",
    slug: "vouchers",
    title: "Voucherlar",
    summary: "Bir ürünü ücretsiz veren tek kullanımlık kodlar.",
    blocks: [
      { type: "p", text: "Voucher, bir ürünün bir adedini ücretsiz veren tek kullanımlık koddur. Yarışmalarda, etkinliklerde ve oyunculara destek verirken işe yarar." },
      {
        type: "steps",
        items: [
          "Mağazanda “Voucher'lar”ı aç. Mağazada en az bir ürün olmalı.",
          "“Ürün” ve “Kaç tane” seç, tek seferde en fazla 50, ve “Oluştur”e tıkla.",
          "Kodu ya da tüm yeni kodları birlikte kopyala ve dağıt. Kodlar şöyle görünür: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Oyuncular onları mağaza sayfanda kullanır: “Kupon kodu kullan”, sonra kod ve oyundaki takma ad. Ödeme gerekmez. quickshop ücretsiz bir sipariş kaydeder ve plugin onu diğerleri gibi teslim eder, ürünün komutlarını bir kez çalıştırır.",
      },
      {
        type: "list",
        items: [
          "Her kod bir kez çalışır. Liste “Hazır” veya “Kullanıldı” durumunu ve kimin kullandığını gösterir; “Tümü”, “Kullanılmadı” veya “Kullanıldı” ile filtrele.",
          "Voucherlar gizli ürünler için de çalışır, yani ödüller mağaza dışında kalabilir.",
          "Bir voucher'ı silmek onu hemen devre dışı bırakır. Bir ürünü silmek voucherlarını da siler.",
          "Voucherların kullanılabilmesi için mağaza açık olmalıdır (tema gerekir).",
        ],
      },
    ],
  },
  {
    section: "Satış",
    slug: "storefront",
    title: "Mağaza sayfan",
    summary: "Oyuncuların mağazada gördükleri ve yaptıkları.",
    blocks: [
      {
        type: "p",
        text: `Mağazan /shop/<mağazanın kimliği> adresinde çalışır${DOMAINS ? " ve kendi alan adında da çalışabilir (bkz. [Özel alan adı](#custom-domain))" : ""}. Yerleşim temaya bağlıdır. Bölümler: slogan, oyuncu sayısıyla sunucu adresi, MOTD, ürünler (kullanıyorsan sunucu modlarına göre gezinme ile) ve en çok alanlar.`,
      },
      { type: "heading", text: "Satın alma" },
      {
        type: "steps",
        items: [
          "Oyuncu ürünleri sepete ekler. + düğmesi ürünün sipariş başına sınırında durur.",
          "Sepette oyundaki takma adını ve varsa promosyon kodunu yazar, sonra “Ödemeye geç”e tıklar.",
          "Stripe ödeme sayfasında, mağazanın dilinde ve para biriminde, Stripe'ın önerdiği [ödeme yöntemleriyle](#payment-methods) öder.",
          "Mağazaya dönünce “Satın alma tamamlandı. Ödeme onaylandıktan sonra ürünlerin oyun içinde teslim edilecek.” mesajını görür. Sipariş, oyuncu sekmeyi kapatsa bile Stripe ödemeyi onayladığında kaydedilir ve quickshop alıcıya, Stripe makbuzuna (ve “ALICILAR İÇİN FATURALAR” açıksa faturaya) bağlantı içeren bir onay e-postası gönderir.",
          "Plugin satın alınanı sunucunda, genelde birkaç saniyede teslim eder. Bkz. [Teslimat nasıl çalışır](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Takma ad 3 ile 16 arası harf, rakam veya alt çizgi içermelidir - Java Edition adları gibi. Mağaza bunu ödemeden veya voucher kullanımından önce, mağazanın dilinde kontrol eder; boşluklu veya başında nokta olan Bedrock adları reddedilir.",
          "Sepet toplamı para biriminin en küçük ücretli siparişinden düşük olduğu sürece ödeme penceresi bunu bildirir.",
          "Bir sipariş en fazla 20 farklı ürün ve her üründen en fazla 64 adet içerebilir.",
          "Sepet oyuncunun tarayıcısında saklanır, bu yüzden sayfayı yenilemek onu boşaltmaz.",
          "Sunucu modlarını kullanırken tek bir sepet, farklı sunucu adresli modlardaki ürünleri içerebilir. Sipariş bu durumda her sunucu için bir parçaya bölünür ve her sunucunun eklentisi yalnızca kendi parçasını teslim eder, bu yüzden her backend'de serverInternalIp ayarla.",
          "Birkaç günde onaylanan ödemeler, örneğin otomatik ödeme talimatı, Stripe onayladığında teslim edilir.",
        ],
      },
      { type: "heading", text: "En çok alanlar" },
      {
        type: "p",
        text: "“En çok alanlar” bölümü, mağazada en çok harcayan beş oyuncuyu, skinleri ve mağaza para biriminde toplamlarıyla gösterir. İade edilen siparişler ve mağazanın artık kullanmadığı bir para biriminde ödenen siparişler sayılmaz. Bölümün görünüp görünmediği temaya bağlıdır.",
      },
      { type: "heading", text: "Küçük harfler" },
      {
        type: "p",
        text: "Her mağazanın alt bilgisinde “quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” cümlesi (İngilizce, Mojang'ın istediği metinle) ve şartlara, gizlilik politikasına ve çerez politikasına bağlantılar bulunur. Ödeme düğmesinin yanında oyuncu, senden, yani mağaza sahibinden satın aldığını ve ödemeyi quickshop'un yürüttüğünü öğrenir.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Satış",
    slug: "themes",
    title: "Temalar",
    summary: "Mağazanın görünümünü değiştir.",
    blocks: [
      {
        type: "p",
        text: "Tema mağazasına göz atmak için panel menüsünden “Temalar”i aç. Ada, yazara, açıklamaya veya etikete göre ara, “Tümü”, “Ücretsiz”, “Premium”, “Kullanımda” veya bir etikete göre filtrele ve “Önerilen”, “Ada göre A-Z” veya “En yeni sürüm” ile sırala.",
      },
      {
        type: "p",
        text: "Ekran görüntülerini, canlı önizlemeyi ve yan yana karşılaştırmayı (“Yan yana karşılaştır”) görmek için bir tema aç. “BİR MAĞAZAYA KUR” altında bir mağaza ve temanın varsa bir renk paleti seç, sonra onayla. Mağaza hemen değişir; ürünler, siparişler ve ayarlar aynı kalır.",
      },
      {
        type: "list",
        items: [
          "İlk temayı kurmak yeni mağazayı oyunculara açar.",
          "Tema yalnızca mağaza sahibi tarafından kurulabilir veya paleti değiştirilebilir. Ekip üyeleri önizleyebilir ama kuramaz.",
          `Palet, aynı yerleşim için başka bir renk takımıdır. Bir temanın varsayılan bir paleti ve ${MAX_PALETTES} adede kadar ek paleti olur. Paletleri istediğin zaman mağazanın “Ayarlar” sayfasında değiştirirsin.`,
          "“Emekliye ayrıldı” olarak işaretlenen bir tema kurulu olduğu yerde çalışmaya devam eder, ancak başka bir temaya geçince ona geri dönemezsin.",
        ],
      },
      { type: "heading", text: "Premium temalar" },
      {
        type: "p",
        text: "Tema mağazasında “Premium” olarak işaretlenen temalar, bugün Forge, Nebula, Obsidian, Prism ve Realm, mağaza sahibinin hesabında ücretli veya verilmiş Pro ve Network planlarına dahildir.",
      },
      {
        type: "list",
        items: [
          "Free hesaplar onları açabilir, canlı önizleyebilir ve karşılaştırabilir, ancak kuramaz.",
          "Hiçbir plan, “Kendininkini tasarla” içinde premium temayı başlangıç noktası olarak kullanmaya izin vermez ve böyle bir temayla başlayan taslak gönderilemez.",
          "Look premium temalarda diğer temalarla aynı şekilde çalışır.",
          "Sahibin ücretli planı bittiğinde mağazaları premium temayı korur ama sahibi yeniden Pro veya Network'e sahip olana kadar varsayılan görünümü gösterir.",
          "Verilmiş Pro veya Network bittiğinde de aynısı olur.",
        ],
      },
      { type: "note", text: "Teması yazarı tarafından kaldırılan bir mağaza da varsayılan görünümle çalışmaya devam eder. Başka bir temayı istediğin zaman kurabilirsin." },
    ],
  },
  {
    section: "Satış",
    slug: "look",
    title: "Görünüm (Look)",
    summary: "Mağazayı herhangi bir temanın üstünde kendine göre ayarla.",
    blocks: [
      {
        type: "p",
        text: "Mağaza menüsünden “Görünüm”u ya da mağazanın “Ayarlar” sayfasından “Görünümü özelleştir”u aç. Look yalnızca bu mağazayı temanın üstünde değiştirir, kendi temanı yapman gerekmez ve her temayla, premium olanlar dahil, her planda çalışır. Onu yalnızca mağaza sahibi değiştirebilir; ekip üyeleri salt okunur görür.",
      },
      {
        type: "list",
        items: [
          "“Renkler”: temanın paletleri ile kendi vurgu ve öne çıkarma renklerin. Vurgu renginin yanında sayfa üzerinde ne kadar okunaklı olduğu görünür.",
          "“Tipografi”: metin ve başlık yazı tipleri.",
          "“Üst bilgi”: başlık stili, sabit başlık ve karşılama bölümü stili.",
          "“Ürünler”: yerleşim, sütun sayısı, kart stili, ürün kartı ve fiyat rozeti.",
          "“Gezinme ve butonlar”: kategori gezinmesi, düğme stili ve şekli.",
          "“Bölümler”: mağaza bölümlerinin sırası.",
          "“Alt bilgi ve hareket”: alt bilgi stili ve giriş animasyonları.",
        ],
      },
      {
        type: "p",
        text: "Ayarların yanındaki önizleme, bilgisayarda veya telefonda, ürünlerinle birlikte gerçek mağazandır. Değişiklikler orada hemen görünür, oyuncular onları ancak “Kaydet”e (Ctrl+S) tıkladıktan sonra görür. Bir ayarın yanındaki “Temanın varsayılanı” temadaki değeri geri getirir; “Tümünü sıfırla” tüm değişiklikleri temizler. Kaydedilmemiş değişikliklerle çıkarken sorulur.",
      },
      { type: "note", text: "Look ayarların palet değiştirdiğinde ve tema güncellendiğinde korunur. Mağazanın o an kullandığı temaya uygulanır, bu yüzden temayı değiştirdikten sonra Look'a bir kez daha bak." },
    ],
  },
  {
    section: "Satış",
    slug: "theme-editor",
    title: "Kendi temanı tasarla",
    summary: "Bir tema oluştur ve tema mağazasına gönder.",
    blocks: [
      {
        type: "p",
        text: "Tema mağazasında “Kendininkini tasarla”a tıkla. Taslakları yalnızca sen görürsün ve çalışan mağazayı asla değiştirmezler; en fazla 20 taslağın olabilir. “Boş” ile veya ücretsiz bir temayla başla. Premium temalar hiçbir planda başlangıç noktası olamaz ve böyle bir temayla başlayan taslak gönderilemez.",
      },
      {
        type: "p",
        text: "Editör tüm seçenekleri gruplar: “Ayrıntılar” (ad, slug, açıklama, sürüm, etiketler), “Renkler”, “Paletler”, “Tipografi”, “Yerleşim” (başlık, karşılama bölümü, ürün yerleşimi ve sütunları, bölüm sırası), “Bileşenler” (düğmeler, alanlar, kartlar, köşe yuvarlaklığı, hareket), “Duyarlı” ve “Özel CSS”. Yandaki önizleme örnek ürünleri bilgisayar, tablet ve telefon genişliklerinde kullanır. Değişiklikler kendiliğinden kaydedilir, Ctrl+S / Cmd+S hemen kaydeder ve “Temele sıfırla” taslağın başladığı temaya geri döner.",
      },
      { type: "heading", text: "Özel CSS kuralları" },
      {
        type: "list",
        items: [
          "Her seçici .qs-store ile başlar ve yalnızca mağazanın kendi sınıflarını kullanır. id yok, * yok, !important yok.",
          "Yasak: url(), @import, @font-face, position fixed veya sticky, tırnak içinde content ve dosya yükleyen diğer her şey.",
          "@media tek @ kuralıdır ve bir kuralda en fazla 4 sorgu olabilir. @ kuralları iç içe konamaz.",
          "En fazla 64 KB CSS. Hatalar, neyin düzeltileceğiyle birlikte editörün altında listelenir.",
        ],
      },
      { type: "heading", text: "Tema mağazasına nasıl girilir" },
      {
        type: "p",
        text: "Taslak doğrudan bir mağazaya kurulamaz. GitHub'ı bağla (“GitHub'ı bağla”), sonra “İnceleme için gönder”: quickshop, GitHub adınla herkese açık quickshop-themes deposuna bir pull request açar. Tema “Gönderildi”, “İncelemede”, “Onaylandı” ve “Yayınlandı” aşamalarından geçer; reddedildiğinde bir notla gelir ve taslağın kilidi değişiklik için açılır. Yayınlandıktan sonra tema, senin dahil herkesin kurabileceği ücretsiz bir tema olarak mağazada yer alır. “Gönderimlerim” içindeki “Durumu yenile” pull request'i kontrol eder; GitHub'da kapatmak gönderimi geri çeker.",
      },
      {
        type: "p",
        text: "Bir temayı kaldırmak için onu taslaklardan sil veya “Gönderimlerim” içinde “Silme iste” kullan. Yayınlanmış bir tema tema mağazasından hemen kalkar ve bir yönetici onayladıktan sonra silinir; onu kullanan mağazalar varsayılan görünüme geçer.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Desteklenen platformlar",
    summary: "Plugin hangi sunucularda, proxy'lerde ve sürümlerde çalışır.",
    blocks: [
      {
        type: "p",
        text: "Tek bir plugin JAR dosyası desteklenen tüm platformları kapsar. Java 8 için derlenmiştir, bu yüzden hem eski hem yeni sunucularda yüklenir; yalnızca Velocity kısmı Java 17 ister. Yalnızca Minecraft Java Edition desteklenir.",
      },
      {
        type: "table",
        columns: ["Platform", "Sürümler", "Nereye kurulur"],
        rows: [
          ["Spigot ve Paper ile fork'ları", "Minecraft 1.8.8 ve üstü", "Siparişleri teslim eden her sunucuya."],
          ["Folia", "1.20.1 ve üstü", "Siparişleri teslim eden her sunucuya. Plugin Folia'yı kendisi algılar ve onun scheduler'larını kullanır."],
          ["Velocity", "Velocity API 3.4 için derlenmiştir, Java 17", "İsteğe bağlı, proxy'ye, komutları proxy komutu olan ürünler için. Backend sunucuların yine plugin'e ihtiyacı vardır."],
          ["BungeeCord ve Waterfall", "Proxy için plugin yok", "Proxy'ye değil. Her backend sunucuya kur."],
        ],
      },
      {
        type: "p",
        text: "Mağaza yalnızca Java Edition takma adlarını kabul eder: 3 ile 16 arası harf, rakam veya alt çizgi. Bedrock oyuncularında sık görülen, boşluklu veya başında nokta olan adlar reddedilir.",
      },
      { type: "heading", text: "BungeeCord ve Waterfall ağları" },
      {
        type: "steps",
        items: [
          "Proxy'ye dokunma. BungeeCord veya Waterfall için bir plugin sürümü yok.",
          "Aynı JAR dosyasını, sipariş teslim edecek her backend sunucunun plugins klasörüne at; hepsinde aynı shopId ve API anahtarı olsun.",
          "Mağazada her backend için iç adresiyle bir sunucu modu ekle ve her backend'de serverInternalIp değerini o adrese ayarla.",
          "Her ürüne bir mod ata ki her sipariş kendi backend'inde çalışsın. Bkz. [Sunucu ve ağ modları](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Komutlar her zaman backend sunucunun konsolunda çalışır. Ağdaki tüm sunuculara ödül vermek, backend'den çalışan bir komut gerektirir; örneğin LuckPerms backend'lerin arasında veri paylaşıyorsa bir LuckPerms komutu.",
      },
      { type: "heading", text: "Velocity ağları" },
      {
        type: "p",
        text: "Plugin'i yukarıdaki gibi her backend'e kur. Komutları proxy komutu olan ürünler için aynı JAR dosyasını Velocity proxy'sine de koyabilir ve proxy'ye kendi modunu verebilirsin. Bkz. [Plugin kurulumu](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Plugin kurulumu",
    summary: "Sunucunu quickshop'a bağla.",
    blocks: [
      {
        type: "p",
        text: "Plugin sunucunda çalışır, ödenmiş siparişleri düzenli olarak quickshop'tan sorar ve komutlarını çalıştırır. Tek bir JAR dosyası Minecraft 1.8.8'den itibaren Spigot, Paper ve fork'larında, 1.20.1'den itibaren Folia'da ve Velocity proxy'lerinde (Velocity API 3.4 için derlenmiş, Java 17) çalışır. BungeeCord ve Waterfall'da proxy'ye değil backend sunuculara kur (bkz. [Desteklenen platformlar](#platforms)). Mağaza sayfasındaki “İndir” düğmesinden veya GitHub'daki plugin sürümlerinden indirebilirsin.",
      },
      {
        type: "steps",
        items: [
          "JAR dosyasını sunucunun plugins klasörüne at ve plugins/quickshop/config.yml dosyasını oluşturması için sunucuyu bir kez başlat.",
          "Bir API anahtarı oluştur: mağazanın “Ayarlar” sayfasında “Bu mağaza için anahtar oluştur” (yalnızca o mağaza için çalışır) ya da “Hesap” sayfasında “Yeni anahtar” (sahip olduğun veya yönetmene yardım ettiğin her mağaza için çalışır). Hemen kopyala - yalnızca bir kez gösterilir.",
          "Aynı “Ayarlar” sayfasındaki “Kimliği kopyala” düğmesiyle mağaza kimliğini kopyala.",
          "İkisini de config.yml içine shopId ve apiKey olarak yapıştır.",
          "/quickshop reload yaz veya sunucuyu yeniden başlat.",
          "/quickshop test yaz. “Connected to the API successfully.” yanıtı hazır olduğun anlamına gelir.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<kopyaladığın anahtar>'" },
      {
        type: "p",
        text: "/quickshop test, operatörlerde varsayılan olarak bulunan quickshop.test iznini ister ve konsoldan da çalışır. “Couldn't connect. Check your shopId and apiKey.” quickshop'un bu çifti reddettiği anlamına gelir: anahtar yanlış veya silinmiş, mağaza kimliğinde yazım hatası var ya da anahtar başka bir mağazaya ait. quickshop hata yanıtı verdiğinde de aynı mesaj çıkar, bu yüzden ikisi de doğruysa biraz sonra tekrar dene. Bir mağaza için dakikada 20'den fazla test “quickshop is rate limiting this shop right now.” mesajını ve ne kadar bekleneceğini verir.",
      },
      {
        type: "p",
        text: "“Ayarlar” ve “Hesap” sayfası plugin'in quickshop'a en son ne zaman bağlandığını gösterir: “Plugin connected, last seen ...”, “Last contact ...” (bir günden uzun süre önce, yani sunucu büyük olasılıkla kapalı) veya “Henüz hiçbir plugin bağlanmadı”. “Hiç kullanılmadı” yazan bir anahtar quickshop'a hiç ulaşmamıştır.",
      },
      {
        type: "note",
        text: "API anahtarını gizli tut. quickshop yalnızca anahtarın parmak izini saklar, bu yüzden tam anahtar yalnızca bir kez görünür. Kaybedersen “Hesap” sayfasında sil ve yenisini oluştur.",
      },
      { type: "heading", text: "Velocity proxy'sinde" },
      {
        type: "p",
        text: "Aynı JAR dosyası proxy'de de çalışır, komutları proxy komutu olan ürünler için, örneğin Velocity'deki LuckPerms için lpv user {player} parent add vip. Backend sunucular siparişlerini kendi plugins klasöründeki JAR ile teslim etmeye devam eder.",
      },
      {
        type: "steps",
        items: [
          "JAR dosyasını proxy'nin plugins klasörüne at ve plugins/quickshop/config.yml dosyasını oluşturması için proxy'yi bir kez başlat.",
          "shopId ve apiKey değerlerini aynı şekilde doldur. Proxy backend'lerle aynı anahtarı kullanabilir.",
          "/quickshopv reload, sonra /quickshopv test yaz.",
        ],
      },
      { type: "p", text: "Proxy her komutu kendi konsolunda çalıştırır. Siparişleri backend'ler de teslim ediyorsa proxy'ye kendi sunucu modunu ver, bkz. [Sunucu ve ağ modları](#server-modes)." },
      {
        type: "note",
        text: "Folia'da ekstra bir ayar gerekmez: plugin Folia'yı kendisi algılar ve bölge scheduler'larını kullanır. Folia her konsol komutunu global bölgede çalıştırır, bu yüzden bir oyuncuyu değiştiren ürün komutunun Folia'yı kendisinin desteklemesi gerekir.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Plugin yapılandırması",
    summary: "config.yml'deki her seçenek ve her komut.",
    blocks: [
      {
        type: "p",
        text: "Yapılandırma plugins/quickshop/config.yml dosyasındadır. Eksik veya yanlış yazılmış anahtarlar başlangıçta ve /quickshop reload sonrasında varsayılan değerlerine döner; reload yeni kontrol aralığını da hemen uygular. Velocity'de plugin config.yml dosyasını asla üzerine yazmaz, bu yüzden yorumların kalır: eksik veya hatalı bir anahtar başlangıçta ve /quickshopv reload sonrasında günlüğe yazılır ve plugin varsayılan değeri kullanır.",
      },
      {
        type: "table",
        columns: ["Anahtar", "Ne yapar", "Varsayılan"],
        rows: [
          ["shopId", "Bu sunucunun siparişlerini teslim ettiği mağaza. Mağazanın “Ayarlar” sayfasından kopyala.", "boş"],
          ["apiKey", "Bu mağazanın API anahtarı. İkisinden biri boş olduğu sürece plugin hiçbir şey sormaz.", "boş"],
          [
            "serverInternalIp",
            "Yalnızca ağlarda: bu sunucunun modunun iç adresi, moddakiyle birebir aynı, örn. 10.0.0.5:25565, veya siparişleri teslim eden bir Velocity proxy'sinde proxy. Tek sunucuda boş bırak.",
            "boş",
          ],
          ["checkIntervalSeconds", "Yeni siparişlerin ne sıklıkla sorulacağı, saniye olarak.", "5, en az 3"],
          [
            "deliverToOfflinePlayers",
            "true, alıcı çevrimdışıyken de teslim eder; false, alıcı çevrimiçi olana kadar siparişi bekletir: Spigot, Paper ve Folia'da o sunucuda, Velocity'de ağdaki herhangi bir sunucuda. Bkz. [Teslimat nasıl çalışır](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true satın almayı herkese duyurur, Velocity'de ağdaki her oyuncuya; false yalnızca alıcıyı bilgilendirir, o çevrimdışıysa kimseyi.", "true"],
          ["boughtMessage", "Satın alma sırasında gönderilen satırlar. %player% alıcı, %item% ürün. Boş liste hiçbir şey göndermez.", "4 satırlık mesaj"],
          ["debug", "Sunucu günlüğünde daha fazla ayrıntı.", "false"],
          ["update-check.enabled", "GitHub'da plugin'in daha yeni bir sürümünü arar. Sonuçlar yalnızca konsola gider.", "true"],
          ["update-check.interval-hours", "Kontroller arasındaki saat; 0 yalnızca başlangıçta kontrol eder.", "24, 1 ile 720 arası"],
          ["update-check.download", "Ek olarak daha yeni bir JAR dosyasını plugins/quickshop/updates/ klasörüne indirir ve doğrular. Onu elle değiştirirsin.", "false"],
        ],
      },
      { type: "heading", text: "Komutlar" },
      {
        type: "table",
        columns: ["Komut", "Ne yapar", "İzin"],
        rows: [
          ["/quickshop help", "Komutları listeler. /qs, /quickshop için daha kısa bir takma addır.", "yok"],
          ["/quickshop test", "shopId ve apiKey'in geçerli bir çift olup olmadığını kontrol eder.", "quickshop.test (operatörler)"],
          ["/quickshop reload", "config.yml dosyasını yeniden yükler.", "quickshop.reload (operatörler)"],
          ["/quickshopv help, test, reload", "Aynı komutlar Velocity proxy'sinde, backend'lerdeki /quickshop'u asla gölgelemesin diye. /qsv daha kısa bir takma addır.", "aynı izinler"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin iki izni de verir. Velocity'de operatör yoktur, bu yüzden izinleri orada LuckPerms gibi bir izin plugin'iyle ver; proxy konsolu bu komutları her zaman çalıştırabilir. Plugin her zaman https://quickshop.kotelek.dev adresine bağlanır; ayarlanacak bir adres yoktur. Eski apiBaseUrl anahtarı yok sayılır ve Spigot, Paper ile Folia onu yapılandırmadan ayrıca kaldırır.",
      },
      { type: "heading", text: "Güncellemeler" },
      {
        type: "p",
        text: "update-check.enabled açıkken plugin, GitHub'dan quickshop plugin'inin en son sürümünü, test sürümlerini atlayarak sorar ve daha yenisi varsa yalnızca konsola yazar. Hiçbir şey kendiliğinden değişmez.",
      },
      {
        type: "p",
        text: "update-check.download: true ile plugin ek olarak yeni JAR dosyasını plugins/quickshop/updates/ klasörüne indirir ve doğrular: GitHub'ın sürüm için yayınladığı sağlama toplamıyla SHA-256 (sürümde yoksa atlanır), boyut ve gerçek bir plugin dosyası olup olmadığı. Çalışan JAR dosyasını asla değiştirmez. Güncellemek için sunucuyu durdur, plugins klasöründeki JAR dosyasını değiştir ve sunucuyu yeniden başlat.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Teslimat nasıl çalışır",
    summary: "Satın alma sonrasında olanlar.",
    blocks: [
      {
        type: "p",
        text: "Stripe ödemeyi onayladığında quickshop siparişi komutlarıyla birlikte kaydeder. Plugin birkaç saniyede bir (checkIntervalSeconds) teslim edilmemiş siparişleri sorar, her birini üstlenir (quickshop onu hemen teslim edildi olarak işaretler, bu yüzden başka bir sunucu almaz), sonra komutlarını konsolda çalıştırır. Ödenmiş bir sipariş genelde birkaç saniyede oyuna ulaşır.",
      },
      {
        type: "list",
        items: [
          "Satın alma anında sunucu kapalıysa: sipariş quickshop'ta bekler ve plugin bir sonraki sorusunda teslim edilir.",
          "Alıcı çevrimdışıysa: varsayılan olarak sipariş yine de teslim edilir. Aşağıda “Alıcı çevrimdışıyken” bölümüne bak.",
          "Her ürünün her komutu satın alınan her adet için sırayla bir kez çalışır, sunucu tick'i başına en fazla 50 komut. Başarısız olan komut günlüğe yazılır ve kalanlar yine de çalışır.",
          "Satın almadan sonra plugin boughtMessage mesajını herkese veya yalnızca alıcıya gönderir.",
          "Velocity proxy'sinde siparişler proxy konsolunda birbiri ardına çalışır ve 30 saniyeden uzun süren bir komut, sonraki başlamadan önce günlüğe yazılır.",
          "Takma adı geçerli bir Minecraft adı olmayan sipariş asla çalışmaz ve teslim edilmemiş kalır; günlüğe bir kez yazılır.",
          "İade edilen siparişler asla teslim edilmez. Açık itirazı olan sipariş, Stripe itirazı kapatana kadar bekletilir.",
        ],
      },
      { type: "heading", text: "Alıcı çevrimdışıyken" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, varsayılan ayar, alıcı çevrimiçi olmasa bile komutları çalıştırır. Oyunda bir oyuncu gerektiren komut, örneğin give, o çevrimdışıyken çalışmaz, bu yüzden çevrimdışı oyuncularla çalışan komutlar kullan, örneğin LuckPerms komutları.",
          "false iken plugin bunu üstlenmeden önce kontrol eder: çevrimdışı alıcının siparişi quickshop'ta “Bekliyor” olarak kalır ve sonraki sorularda kontrol edilir; plugin ona alıcı çevrimiçiyken rastladığında teslim edilir.",
          "Spigot, Paper ve Folia'da çevrimiçi, o sunucuda demektir; yani bir ağda alıcının siparişi teslim eden backend'de olması gerekir. Velocity proxy'sinde ağdaki herhangi bir sunucuda demektir.",
          "Bu ayar her sunucuya özeldir, onun config.yml dosyasındadır ve o sunucunun teslim ettiği her siparişi kapsar. Tek bir ürün için ayarlanamaz.",
          "Alıcı siparişi üstlendikten sonra ama komutlar çalışmadan önce çıkarsa sipariş, panel artık “Teslim edildi” gösterse de plugin'in teslimat günlüğünde bekler ve alıcı döndüğünde çalışır. 256 böyle sipariş günlüğü doldurduğunda en eskileri konsolda bir uyarıyla yine de teslim edilir.",
        ],
      },
      { type: "heading", text: "Bir kez üstlenilir" },
      {
        type: "p",
        text: "Her üstlenmenin, plugin'in sormadan önce plugins/quickshop/delivery-journal.json dosyasına yazdığı bir token'ı vardır. Üstlenme yanıtı yolda kaybolursa plugin siparişi aynı token ile yeniden üstlenir. Sunucu bir siparişin ortasında çökerse plugin son kaydedilen komuttan devam eder, çökme anında çalışan komut ise yeniden çalıştırılmaz: sunucu günlüğünde yazar, böylece kontrol edip kendin çalıştırabilirsin. Günlüğü üstlenmeden sonra kaybolan bir sipariş teslim edildi olarak işaretlenir ama çalışmaz, bu yüzden plugins/quickshop klasörünü yeniden başlatmadan sağ çıkan bir diskte tut. Başka bir sunucu ya da token'sız üstlenme, siparişin zaten teslim edildiği yanıtını alır. Sunucu çalışırken günlüğü düzenleme.",
      },
      {
        type: "note",
        text: "Plugin siparişleri sayfa başına en fazla 50 sipariş ve en fazla 512 KiB olacak şekilde sayfalar halinde okur. Tek bir sayfaya sığmayacak kadar büyük bir sipariş komutsuz listelenir ve asla üstlenilmez: komutlarını kendin çalıştır, sonra siparişte “Teslim edildi olarak işaretle” kullan. Ondan sonraki siparişler normal şekilde teslim edilir.",
      },
      { type: "p", text: "Panelde sipariş sayfası, saatiyle “Teslim edildi” veya “Teslim edilmedi”, siparişin yönlendirildiği sunucuyu ve içerdiği komutların tam halini gösterir." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Sunucu ve ağ modları",
    summary: "BungeeCord, Waterfall veya Velocity ağında siparişleri yönlendirme.",
    blocks: [
      {
        type: "p",
        text: "BungeeCord, Waterfall veya Velocity arkasında birkaç backend sunucusu olan bir ağın mı var - SkyBlock, BedWars ve benzeri? Mağazanda “Sunucu modları”u aç (mağaza menüsünde “Sunucu modları”) ve her biri için bir mod ekle: o backend sunucusunun logosu, “Mod adı” ve “Dahili adres” değeri.",
      },
      {
        type: "steps",
        items: [
          "Backend sunucusu başına bir mod ekle, her biri iç adresiyle, örneğin 10.0.0.5:25565.",
          "Plugin'i her backend sunucusuna, aynı shopId ile kur.",
          "Her sunucunun yapılandırmasında serverInternalIp değerini o sunucunun adresine ayarla. Modla birebir eşleşmeli - aynı metin, aynı harf boyutu, aynı port.",
          "Her ürüne bir “Sunucu modu” ata.",
        ],
      },
      {
        type: "p",
        text: "Her sipariş, ürünlerinin modunun adresine yönlendirilir ve bir backend yalnızca kendisine yönlendirilen siparişleri çalıştırır. Mağazada oyuncular bir mod seçer ve onun ürünlerini görür; ürünü olmayan modlar gösterilmez. Tek bir sepet birden fazla modun ürünlerini içerebilir; sipariş bu durumda her sunucu için bir parçaya bölünür.",
      },
      {
        type: "p",
        text: "Ödeme sürerken bir mod değişirse ödenmiş bir sipariş birkaç sunucuya ait ürünler içerebilir. quickshop onu o zaman böler: her sunucu yalnızca kendi ürünlerinin komutlarını ayrı bir teslimat olarak alır ve her parça teslim edildiğinde sipariş “Teslim edildi” durumuna geçer. Sipariş sayfası parçaları “TESLİMATLAR” altında listeler. Bu plugin'in her sürümüyle çalışır.",
      },
      { type: "heading", text: "Velocity proxy'sinde teslimat" },
      {
        type: "p",
        text: "Velocity'de plugin, komutları proxy komutu olan ürünler için proxy'nin kendisinde de çalışabilir, örneğin lpv user {player} parent add vip. Proxy için iç adresli bir mod ekle, örneğin proxy, proxy'nin config.yml dosyasında serverInternalIp: 'proxy' ayarla ve her ürüne bir mod ata. Bu olmadan proxy bir backend için hazırlanmış siparişi üstlenebilir ve give gibi bir komut proxy konsolunda yoktur.",
      },
      {
        type: "p",
        text: "Proxy yalnızca kendi modunun siparişlerini ve modsuz siparişleri çalıştırır ve alıcıyı ağdaki herhangi bir sunucudayken çevrimiçi sayar. Backend'ler modlarını yukarıdaki gibi korur.",
      },
      { type: "heading", text: "Bilmeye değer kurallar" },
      {
        type: "list",
        items: [
          "Modsuz bir ürünün (“Belirli bir mod yok, Tümü'nde görünür”) adresi yoktur. Siparişleri onu ilk üstlenen backend'e gider. Bir ağda, herhangi bir sunucu teslim edebilecekse dışında, her ürüne bir mod ata.",
          "serverInternalIp değeri boş bir backend, başka sunuculara yönlendirilmiş olanlar dahil her siparişi çalıştırır. Bir ağda onu her backend'de ayarla.",
          "İç adresi olmayan mod, mod olmaması gibi davranır: siparişlerini herhangi bir sunucu teslim eder. Siparişleri yönlendirmeden ürünleri mağazada gruplamak için bunu kullan.",
          "Bir modun adresini değiştirmek bekleyen siparişlerini yeni adrese taşır ve panel kaç tane olduğunu söyler. Plugin'in zaten üstlendiği siparişler çalıştıkları yerde kalır. Sunucuda serverInternalIp değerini de yeni adrese ayarla. Başka bir mod hâlâ eski adresi kullanıyorsa yalnızca o modun ürünlerinden oluşan siparişler taşınır.",
          "Bir modu silmek ürünlerini “Tümü”a, modsuz olarak taşır.",
          "Mağaza başına en fazla 30 mod, adlar en fazla 40 karakter, adresler en fazla 100.",
        ],
      },
      { type: "note", text: "Tek bir sunucunun bunların hiçbirine ihtiyacı yoktur - “Sunucu modları” ve serverInternalIp boş kalsın, her sipariş o tek sunucuda teslim edilir." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Canlı oyuncu sayacı",
    summary: "Kaç oyuncunun çevrimiçi olduğunu göster.",
    blocks: [
      {
        type: "p",
        text: "Mağazanın “Ayarlar” sayfasında “Ağ adresi”i ayarla - oyuncuların girdiği herkese açık adres (bir ağda proxy'n, örneğin play.sunucun.com). Mağaza sayfası o zaman kaç oyuncunun çevrimiçi olduğunu ve “IP'yi kopyala” düğmesini gösterir. İkisini de gizlemek için boş bırak.",
      },
      {
        type: "p",
        text: "Sayı herkese açık bir Minecraft sunucu durumu servisinden gelir, yaklaşık bir dakika önbellekte tutulur ve sayfa açıkken kendiliğinden yenilenir. Sunucuya ulaşılamıyorsa sayı gizlenir ve yalnızca adres görünür.",
      },
      { type: "note", text: "Bu herkese açık adrestir, bir sunucu modunun iç adresi değil." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "API anahtarları",
    summary: "Bir anahtar neler yapabilir ve plugin'in arkasındaki API.",
    blocks: [
      {
        type: "table",
        columns: ["Anahtar", "Nerede", "Çalıştığı yer"],
        rows: [
          ["Mağaza anahtarı", "Mağazanın “Ayarlar” sayfası, “Bu mağaza için anahtar oluştur”", "Yalnızca o mağaza."],
          ["Hesap anahtarı", "“Hesap”, “API anahtarları”, “Yeni anahtar”", "Sahip olduğun veya yönetmene yardım ettiğin her mağaza, şimdi ve gelecekte."],
        ],
      },
      {
        type: "list",
        items: [
          "En fazla 10 anahtarın olabilir ve saatte en fazla 10 tane oluşturabilirsin. Bir anahtar 64 karakterdir; quickshop yalnızca parmak izini ve ilk 8 karakterini saklar, bu yüzden tamamı yalnızca bir kez görünür.",
          "“Hesap” sayfası her anahtarı kapsamıyla (“Tüm mağazaların” veya “Yalnızca” ve mağaza adı) ve son kullanım tarihiyle listeler. Orada silinen anahtar hemen çalışmayı bırakır.",
          "Bir anahtar yalnızca teslim edilmemiş siparişleri listeleyebilir, onları üstlenebilir, başarısız olan bir komutu bildirebilir ve bağlantıyı test edebilir. Ürünleri değiştirmez, iade yapmaz ve ödemeleri göremez.",
          "Erişim her istekte kontrol edilir: bir anahtar, ayrıldığın mağaza için çalışmayı bırakır. Anahtarlar hesapla, mağaza anahtarları da mağazayla birlikte silinir.",
        ],
      },
      { type: "heading", text: "Kendi araçların için" },
      { type: "p", text: "Plugin dört endpoint kullanır ve sen de onları çağırabilirsin. Anahtarı x-api-key başlığında gönder." },
      {
        type: "table",
        columns: ["Endpoint", "Ne yapar"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Anahtarı ve mağaza kimliğini kontrol eder. Mağazanın adıyla yanıt verir."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Teslim edilmemiş, iade edilmemiş, itirazsız siparişler, en eskiden başlayarak: id, product, nickname, server ve actions (komutlar). İsteğe bağlı limit (1 ile 50 arası), ip (yalnızca bu adrese ait veya adressiz siparişler ile birkaç sunuculu siparişlerde o sunucunun parçası) ve cursor (önceki sayfadaki next_cursor).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Bir siparişi üstlenir: JSON { shop_id, order_id, claim_token }. claimed: true, 409 already_delivered, refunded, disputed veya oversized, 404 Order not found ya da 503 The order is busy, try again yanıtı verir.",
          ],
        ],
      },
      {
        type: "p",
        text: "Ürünleri birkaç sunucuya giden bir sipariş, sunucu başına bir kayıt olarak, <order id>~<part> kimliğiyle listelenir; her birini normal bir sipariş gibi üstlenirsin. Yalnızca sipariş kimliğini üstlenmek 409 koduyla reddedilir.",
      },
      {
        type: "p",
        text: "Hatalar: eksik veya hatalı shop_id, order_id ya da claim_token için 400, Missing API key veya Invalid API key için 401, No shop with that id for this key için 404 ve mağaza çok sık sorduğunda Retry-After başlığıyla (saniye olarak) 429: dakikada 20 test, 180 sipariş listesi ve 300 üstlenme, mağazanın tüm sunucuları için ortak. Son kullanım ve son iletişim yalnızca anahtar ve sınır kontrolünü geçen istekler için güncellenir.",
      },
      { type: "heading", text: "Yeni plugin sürümlerinden gelen raporlar" },
      { type: "p", text: "Yeni plugin sürümleri quickshop'a biraz daha fazla bilgi verebilir. Bunların hepsi isteğe bağlıdır: 1.10.0'dan eski plugin sürümleri bunların hiçbirini göndermez ve hiçbir değişiklik olmadan çalışır. Sipariş sorgusu şu parametreleri ekleyebilir; quickshop bunları sunucu başına en fazla dakikada bir kaydeder ve mağazanın “Sunucular” sayfasında gösterir. Okuyamadığı bir değer atılır ve sorgu her zamanki gibi yanıt verir." },
      {
        type: "table",
        columns: ["Parametre", "Değer"],
        rows: [
          ["players", "Çevrimiçi oyuncu sayısı, en fazla 100.000 olan bir tam sayı."],
          ["max_players", "Oyuncu kapasitesi, en fazla 100.000 olan bir tam sayı. players bundan büyükse players atılır."],
          ["platform", "Sunucu yazılımı, örneğin Paper 1.21.4: en fazla 40 harf, rakam, boşluk ve . _ ( ) + / -"],
          ["version", "Plugin sürümü: en fazla 32 harf, rakam ve . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail, bir siparişin çalıştırılmasının başarısız olduğunu bildirir: JSON { shop_id, order_id, claim_token, error }; order_id bir <order id>~<part> kaydı olabilir. Bir siparişin veya parçanın üstlenme token'ıyla sipariş, hatayla birlikte yeniden teslim edilmemiş duruma döner ve satıcı teslimatı yeniden deneyene ya da siparişi teslim edildi olarak işaretleyene kadar tekrar çalıştırılmaz. Token olmadan, henüz üstlenilmemiş bir sipariş beklemede kalır, böylece plugin onu sonraki bir sorguda yeniden dener. Satıcı hatayı siparişin sayfasında “SON HATA” olarak ve geçmişinde görür. Aynı hata yeniden bildirilirse yalnızca bir kez kaydedilir. recorded: true veya false, 409 already_delivered, refunded veya disputed ya da 404 Order not found yanıtı verir ve mağaza başına dakikada 120 rapora izin verir." },
    ],
  },

  {
    section: "Siparişler ve para",
    slug: "orders",
    title: "Siparişler",
    summary: "Her satışı ödemeden teslimata kadar takip et.",
    blocks: [
      {
        type: "p",
        text: "Bir mağazanın siparişlerini en yeniden başlayarak görmek için mağazanda “Siparişler”ı aç; tüm mağazaların için panelin ana sayfasındaki “Son siparişler” bölümüne bak. Seferinde 100 sipariş yüklenir; listenin sonundaki “Daha eski siparişleri yükle” sonraki 100'ü getirir. Ürüne, oyuncuya veya sipariş kimliğine göre ara ve duruma göre filtrele, yüklenen siparişler içinde. Kutucuklar listedeki siparişleri sayar ve “Bu listedeki kalan gelir” iade edilmeyenleri her para birimi için ayrı toplar.",
      },
      {
        type: "table",
        columns: ["Durum", "Anlamı"],
        rows: [
          ["“Bekliyor”", "Ödendi, plugin'in teslim etmesini bekliyor."],
          ["“Teslim edildi”", "Plugin siparişi üstlendi ve komutlarını oyunda çalıştırıyor."],
          ["“Başarısız”", "Sunucuda bir komut başarısız oldu. Nedenini gider, ardından “Teslimatı yeniden dene” kullan veya siparişi teslim edildi olarak işaretle."],
          ["“Bekletiliyor”", "Ödeme itirazda olduğu için bekletiliyor. Stripe itirazı kapatana kadar plugin onu teslim etmez."],
          ["“İade edildi”", "Para alıcıya döndü. Toplamlara dahil edilmez ve asla teslim edilmez."],
        ],
      },
      {
        type: "p",
        text: "Sipariş sayfası oyundaki takma adı, Stripe'taki alıcı e-postasını, toplamı, sipariş ve teslimat zamanını, siparişin yönlendirildiği sunucuyu, sipariş kimliğini ve teslimat komutlarını gösterir. 100% koddan veya voucher'dan gelen ücretsiz siparişlerin toplamı 0'dır ve e-postaları yoktur.",
      },
      { type: "heading", text: "Teslim edildi olarak işaretle" },
      {
        type: "p",
        text: "Mağaza sahibi bekleyen bir siparişi elle kapatabilir: eşyaları kendisi verdiyse ya da plugin teslim edemiyorsa (plugin için çok büyük veya siparişler bölünmeden önceki birkaç sunuculu sipariş). “Teslim edildi olarak işaretle” onay ister, sonra siparişi tarih ve kişiyle birlikte “Elle teslim edildi” olarak kaydeder. Plugin onu bundan sonra asla çalıştırmaz, sırasına almış olsa bile ve sipariş artık mağazanın silinmesini engellemez. Bu geri alınamaz ve iade edilmiş veya açık itirazı olan siparişler böyle işaretlenemez.",
      },
      { type: "note", text: "“Bekliyor” olarak takılı kalan bir sipariş için [Sorun giderme](#troubleshooting) içinde bir bölüm var." },
    ],
  },
  {
    section: "Siparişler ve para",
    slug: "refunds-disputes",
    title: "İadeler ve itirazlar",
    summary: "Para iade et ve ters ibraz taleplerini yönet.",
    blocks: [
      {
        type: "p",
        text: "Sipariş sayfasında “Siparişi iade et”, tutarın tamamını Stripe hesabından alıcıya iade eder ve quickshop o tutar üzerindeki komisyonunu sana geri verir. Bu geri alınamaz. Teslim edilmemiş bir sipariş artık asla teslim edilmez; oyunda verilen eşyalar otomatik olarak geri alınmaz, gerekirse onları kendin kaldır.",
      },
      {
        type: "list",
        items: [
          "Stripe panelinde yapılan tam iade de siparişi burada iade edilmiş olarak işaretler ama platform komisyonunu geri vermez; komisyonu geri almak için parayı quickshop üzerinden iade et. Stripe'ta yapılan kısmi iade siparişi değiştirmez.",
          "Tam iadeden sonra alıcı, parasının kendisine döndüğünü söyleyen bir e-posta alır. Ödemenin faturası varsa her iade, kısmi ve Stripe panelinde yapılan dahil, düzeltme faturası alır ve e-posta ona bağlantı verir.",
          "Ücretsiz siparişlerin ödemesi yoktur, bu yüzden iade edilecek bir şey yoktur.",
          "Stripe reddederse hiçbir şey iade edilmez ve mesaj nedenini söyler, örneğin ödeme itirazı veya Stripe bakiyesinin düşük olması.",
          "Ekip üyeleri, yönetmene yardım ettikleri mağazaların siparişlerini iade edebilir.",
        ],
      },
      { type: "heading", text: "İtirazlar" },
      {
        type: "p",
        text: "Alıcı bankasında ödemeye itiraz ettiğinde sipariş “İtirazlı” durumuna geçer ve henüz teslim edilmediyse, para itirazdayken hiçbir şey verilmesin diye bekletilir. Stripe'ın son tarihinden önce Stripe panelinde yanıt ver. Kazanmak veya sorgu olarak kapanmak bekletilen siparişi serbest bırakır ve teslim eder; kaybetmek siparişin iade edilmiş sayılmasına yol açar. Teslim edilmiş bir sipariş iki durumda da teslim edilmiş kalır.",
      },
      { type: "note", text: "Mağazanın sattığı her şeyin satıcısı sensin, bu yüzden iadeleri ve ters ibraz taleplerini kendi Stripe hesabında kendin yönetirsin." },
    ],
  },
  {
    section: "Siparişler ve para",
    slug: "fees-and-payouts",
    title: "Komisyonlar ve ödemeler",
    summary: "Ne kadar ödediğin ve paranı nasıl aldığın.",
    blocks: [
      {
        type: "p",
        text: `Mağaza açmak ücretsizdir. quickshop her satıştan, mağaza sahibinin planına göre bir platform komisyonu alır: Free'de ${FEE}, Pro'da ${PRO_FEE} ve Network'te ${PLANS.NETWORK.feePercent === 0 ? "hiç" : NETWORK_FEE}. Stripe kendi işlem ücretini ayrıca ekler ve bunu Stripe bakiyenden tahsil eder. “Cüzdan” sayfası sana uygulanan komisyonu, seninle anlaşılmışsa özel oranı da gösterir.`,
      },
      {
        type: "p",
        text: "Stripe platform komisyonunu satış anında keser, bu yüzden sonradan ödenecek bir şey yoktur. quickshop üzerinden yapılan bir iade komisyonu sana geri verir. Ücretsiz siparişlerde ücret yoktur. Her ay, önceki ay ödenen komisyonları içeren tek bir belge alırsın; bkz. [Faturalar ve makbuzlar](#invoices).",
      },
      {
        type: "p",
        text: "Stripe bakiyeni olağan takvimine göre banka hesabına otomatik olarak gönderir. Ödeme talebi ya da quickshop'u beklemek yoktur. “Cüzdan” iadelerden sonra her para birimindeki kazancını ve son 30 gününü gösterir.",
      },
      { type: "note", text: "Mağazanın sattığı her şeyin satıcısı sensin, bu yüzden vergileri, iadeleri ve ters ibraz taleplerini kendi tarafında ve kendi Stripe panelinde halledersin." },
    ],
  },
  {
    section: "Siparişler ve para",
    slug: "invoices",
    title: "Faturalar ve makbuzlar",
    summary: "Senin ve alıcılarının aldığı belgeler.",
    blocks: [
      {
        type: "p",
        text: "Üç tür ödeme belge alır: oyuncuların mağazalarına ödedikleri, burada satıcı sensin; senin plan için ödediklerin ve satışlarından kesilen komisyonlar, burada satıcı quickshop.",
      },
      { type: "heading", text: "Alıcılar için makbuzlar" },
      {
        type: "list",
        items: [
          "Her ödenmiş sipariş, alıcının Stripe'ta verdiği adrese quickshop'tan bir onay e-postası alır: ürünler, toplam, sipariş kimliği ve işletmenin adını ve Stripe hesabındaki herkese açık bilgileri gösteren Stripe makbuzuna bağlantı.",
          "Stripe kendi makbuzunu da gönderebilir. Stripe panelinde “Settings”, “Customer emails” altında “Successful payments” ve “Refunds”ı aç, ayrıca marka ve herkese açık işletme bilgilerini ayarla; alıcılar bunu görür.",
          "Ücretsiz siparişlerin ödemesi yoktur, bu yüzden makbuzu da yoktur.",
        ],
      },
      { type: "heading", text: "Alıcılar için faturalar" },
      { type: "p", text: "Varsayılan olarak kapalı. “Cüzdan” sayfasında “ALICILAR İÇİN FATURALAR”ı aç; Stripe her ödeme için Stripe hesabından ödenmiş bir fatura düzenler." },
      {
        type: "list",
        items: [
          "Ödeme o zaman fatura adresi ister ve faturaya yazılan işletme adı ve KDV numarasıyla işletme olarak satın almaya izin verir.",
          "Fatura, Stripe'taki fatura ayarlarını kullanır: numaralandırma ve önek, alt bilgi, marka ve vergi numaran. Bunu açmadan önce Stripe panelinde “Settings”, “Billing”, “Invoices” altında ayarla.",
          "Onay e-postası fatura PDF'ine bağlantı verir. “Successful payments” açıksa Stripe faturayı kendisi de gönderir.",
          "Stripe bu şekilde düzenlenen her fatura için Stripe bakiyenden bir ücret alır.",
          "Bu ayar Stripe hesabına aittir, bu yüzden quickpay satışlarını da kapsar ve değişiklikten bir dakika sonra başlayan ödemeler için geçerlidir.",
          "Kapalıyken fatura isteyen alıcı bunu senden ister ve sen onu muhasebe programında veya Stripe panelinde düzenlersin. Sipariş onun e-postasını gösterir.",
        ],
      },
      { type: "heading", text: "İadeler ve düzeltme faturaları" },
      {
        type: "p",
        text: "Tam iade, alıcıya parasının döndüğünü söyleyen ve Stripe makbuzunu içeren bir e-posta gönderir. Ödemenin faturası varsa quickshop, Stripe panelinde yapılanlar dahil her iade için Stripe hesabında bir düzeltme faturası düzenler ve iade e-postası ona bağlantı verir. Kısmi iadeler iade edilen tutar için e-postasız bir düzeltme faturası alır. Düzenlenemeyen bir düzeltme faturası günlüğe yazılır ve Stripe panelinde faturadan düzenlenebilir.",
      },
      { type: "heading", text: "Planının faturaları" },
      {
        type: "list",
        items: [
          "Pro veya Network için yapılan her ödeme, ödemede seçilen para biriminde bir fatura alır: PLN, EUR veya USD. “Hesap”, “Faturalar” bunları PDF ve Stripe fatura sayfasına bağlantıyla listeler, ayrıca iade edilen her tutar için, kısmi olan dahil, bir düzeltme faturası.",
          "Pro ile Network arasındaki geçişi Stripe orantılı hesaplar ve fatura bunu gösterir.",
          "Ödeme ad soyad ve fatura adresi ister. İşletme adı ve vergi numarası isteğe bağlıdır: şahıs olarak onları boş bırakırsın ve belgeler yalnızca adını, soyadını ve adresini gösterir. “Fatura bilgileri” Stripe'ın fatura sayfasını açar; sonraki belgeler için bilgileri orada değiştirirsin.",
        ],
      },
      { type: "heading", text: "Platform komisyon belgeleri" },
      {
        type: "list",
        items: [
          "Her ayın ikinci günü, önceki ay komisyon ödemiş her satıcı, bunları her uygulama, quickshop ve quickpay, ve her para birimi için ayrı listeleyen bir belge alır.",
          "Komisyonlar her satıştan zaten kesildiği için belge ödenmiş olarak düzenlenir. Ödenecek bir şey yoktur.",
          "Bir Stripe belgesi tek bir para birimini kapsar, bu yüzden birkaç para biriminde satış yaparsan her biri için bir belge alırsın.",
          "Bunları “Hesap” sayfasındaki “Faturalar” içinde, plan faturalarının altında, PDF ile görürsün.",
        ],
      },
      {
        type: "p",
        text: "Plan faturaları, komisyon belgeleri ve onların düzeltme faturaları düzenleyenin adını ve adresini ve düzenleyenin Polonya KDV Kanunu'nun 113. maddesi 1. fıkrası uyarınca KDV'den muaf olduğunu belirten bir not içerir, bu yüzden KDV göstermezler ve KDV hesaplanmaz.",
      },
      {
        type: "note",
        text: "Mağazalarında satıcı sensin, bu yüzden satışlarına ait KDV ve diğer vergiler senin tarafındadır ve quickshop ödemelerine vergi eklemez. Platform komisyonu, Stripe panelinde her ödemede uygulama ücreti (application fee) olarak görünür.",
      },
    ],
  },
  {
    section: "Siparişler ve para",
    slug: "analytics",
    title: "Satışlar ve istatistikler",
    summary: "Satış grafikleri nasıl okunur.",
    blocks: [
      {
        type: "p",
        text: "Mağaza sayfası son 7, 30, 90 veya 365 günün satış grafiğini; geliri, sipariş sayısını (ücretsizler dahil) ve ikisinin aynı sayıda önceki güne göre değişimini gösterir. İade edilen siparişler her yerde dışarıda bırakılır.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Satış grafikleri", `${ANALYTICS_DAYS.BASIC} gün`, `${ANALYTICS_DAYS.PRO} gün`, `${ANALYTICS_DAYS.NETWORK} gün`],
          ["Aralıklar", "7d ve 30d", "7d, 30d ve 90d", "7d, 30d, 90d ve 365d"],
          ["Önceki dönemle karşılaştırma", "7d", "7d ve 30d", "7d, 30d ve 90d"],
        ],
      },
      {
        type: "p",
        text: "Grafiğin altındaki kutucuklar - son 24 saat, 7 gün, 30 gün ve toplam kazanç - plana bağlı değildir. Panelin ana sayfası, seninle paylaşılanlar hariç sahibi olduğun mağazaları toplar: mağaza sayısı, satılan ürünler (iade edilmeyen siparişler), kazanç ve son 30 gününün. Geçmiş yalnızca grafikleri sınırlar; hiçbir plan siparişleri silmez.",
      },
    ],
  },
  {
    section: "Siparişler ve para",
    slug: "payment-methods",
    title: "Ödeme yöntemleri",
    summary: "Alıcıların gördüğü ödeme yöntemleri ve daha fazlası nasıl eklenir.",
    blocks: [
      {
        type: "p",
        text: "Ödeme kendi Stripe hesabında çalışır ve her alıcıya hangi yöntemleri göstereceğini Stripe seçer: hesabında açık olan ve alıcının ülkesine, mağazanın para birimine ve tutara uyanlar. Kartlar, Apple Pay ve Google Pay hemen her yerde çalışır. BLIK, Przelewy24, iDEAL, Bancontact ve EPS gibi yerel yöntemler uygun oldukları yerde görünür.",
      },
      {
        type: "p",
        text: "“Cüzdan” sayfası hesabında etkin olan yöntemleri ve açılmış ama Stripe'ı hâlâ bekleyenleri listeler. “Stripe'ta daha fazlasını aç” Stripe panelinde “Settings”, “Payment methods” sayfasını açar. Bazı yöntemler Stripe etkinleştirmeden önce senden ek bilgi ister.",
      },
      {
        type: "table",
        columns: ["Yöntem", "Mağaza para birimi", "Bilmeye değer"],
        rows: [
          ["Kartlar, Apple Pay, Google Pay, Link", "Herhangi", "Apple Pay ve Google Pay, alıcının kurduğu cihazlarda ve tarayıcılarda görünür."],
          ["BLIK", "PLN", "Polonya'daki alıcılar ödemeyi banka uygulamasındaki kodla onaylar."],
          ["Przelewy24", "PLN veya EUR", "Polonya'da hızlı çevrimiçi havaleler."],
          ["iDEAL", "EUR", "Hollanda'da çevrimiçi banka ödemeleri."],
          ["Bancontact", "EUR", "Belçika'da kart ve uygulama ödemeleri."],
          ["EPS", "EUR", "Avusturya'da çevrimiçi banka ödemeleri."],
          [
            "SEPA otomatik ödeme ve diğer otomatik ödeme talimatları",
            "Yönteme göre değişir",
            "Ödeme birkaç günde sonuçlanır. Sipariş yalnızca o zaman kaydedilir ve teslim edilir. Kullanım sınırlı bir promosyon kodu kullanıldığında ödeme bu yöntemleri gizler.",
          ],
        ],
      },
      { type: "heading", text: "Kullanılamayanlar" },
      {
        type: "list",
        items: [
          "PayPal. Stripe üzerinden PayPal yalnızca ödemeleri kendileri alan pazar yerleri için kullanılabilir. Stripe onu, her satıcının ödemeyi doğrudan kendi hesabına aldığı quickshop gibi platformlara sunmaz.",
          "paysafecard. Stripe paysafecard'ı desteklemez. Bu, paysafecard ile ayrı bir anlaşma ve Stripe dışında bir ödeme yolu gerektirir, quickshop'ta bu yoktur.",
        ],
      },
      { type: "heading", text: "İadeler" },
      {
        type: "p",
        text: "İade, alıcının ödediği yönteme döner. Kart dışı yöntemlerde Stripe'ın hesabında yeterli kullanılabilir bakiyeye ihtiyacı vardır, aksi halde iade beklemek yerine başarısız olur. BLIK, Przelewy24, iDEAL, Bancontact ve EPS ödemeyi hemen onaylar, bu yüzden teslimat kartla aynı hızdadır.",
      },
    ],
  },
  {
    section: "Satıcı rehberi",
    slug: "healthy-stripe-account",
    title: "Stripe hesabını sağlıklı tut",
    summary: "Ödemelerin akmasını ve itirazların az olmasını sağlayan küçük ayarlar.",
    blocks: [
      {
        type: "p",
        text: "Stripe, dijital ürün satan hesapları yakından izler. Sorunların çoğu, ödemeyi tanımayan ya da seninle iletişim kuramayan bir alıcıyla başlar. Bu ayarlar Stripe panelinde birkaç dakika sürer ve bunların çoğunu önler.",
      },
      {
        type: "list",
        items: [
          "Ekstre açıklaması. “Settings”, “Business details” altında oyuncuların bildiği bir ad belirle, örneğin sunucunun adı. Alıcılar bunu banka ekstresinde görür ve kimsenin tanımadığı bir ad, itirazların sık görülen nedenidir.",
          "İletişim e-postası ve web sitesi. Herkese açık bilgilere bir iletişim e-postası, varsa telefon numarası ve mağazanın bağlantısını ekle. Stripe bunları makbuzlarda gösterir. Mojang yönergeleri ayrıca alıcıların sana sohbet veya forum bağlantısı dışında bir yolla ulaşabilmesini ister.",
          "Net ürünler. Paketin tam olarak ne verdiğini, hangi sunucuda ve ne kadar süreyle geçerli olduğunu yaz. “Survival'da 30 günlük VIP: /hat ve altın takma ad”, “VIP”ten iyidir.",
          "İade kuralları. Onları mağazaya ve sunucu kurallarına koy ve onlara uy. Bkz. [Reşit olmayanlar ve iadeler](#minors-and-refunds).",
          "Teslimat kaydı. Her sipariş oyuncunun takma adını, alıcının e-postasını, teslimat zamanını ve çalıştırılan komutları saklar. Sunucu günlüklerini de tut. Bir ödeme itiraza girdiğinde kanıtların bunlardır.",
          "Stripe'a yanıt ver. Stripe belge veya bilgi istediğinde hızlı yanıt ver. “Cüzdan” sayfası Stripe'ın bir şey için ne zaman beklediğini gösterir.",
          "İtirazları nadir tut. Kart kuruluşları çok sayıda itirazı olan işletmeleri izleme programlarına alır. Alıcı bankasına gitmeden önce dürüst bir hata için parayı iade et.",
        ],
      },
      { type: "note", text: "Stripe hesabı senindir ve doğrudan Stripe'ın şartlarına tabidir. quickshop, Stripe'ın hesaba koyduğu bir kısıtlamayı kaldıramaz." },
    ],
  },
  {
    section: "Satıcı rehberi",
    slug: "disputes",
    title: "İtirazlar ve ters ibraz talepleri",
    summary: "Alıcı bankasına gittiğinde ne olur ve nasıl yanıt verilir.",
    blocks: [
      {
        type: "p",
        text: "İtiraz, yani ters ibraz (chargeback), alıcının bankasından kartla yapılan ödemeyi geri almasını istemesiyle başlar. Stripe itiraz tutarını ve varsa itiraz ücretini hemen bakiyenden keser, sonra seni bilgilendirir. Sonra itirazı kabul edersin ya da kart kuruluşuna göre genellikle 7 ile 21 gün arasındaki son tarihten önce kanıt gönderirsin. Kararı alıcının bankası verir.",
      },
      {
        type: "p",
        text: "Alıcılar genellikle ödemeden yaklaşık 120 güne kadar itiraz edebilir. quickshop siparişi “İtirazlı” olarak işaretler ve henüz teslim edilmediyse, Stripe itirazı kapatana kadar bekletir.",
      },
      { type: "heading", text: "İtiraza nasıl yanıt verilir" },
      {
        type: "steps",
        items: [
          "İtirazı Stripe panelinde aç ve nedenini ve son tarihini not et.",
          "Siparişi quickshop'ta aç. Oyuncunun takma adını, alıcının e-postasını, sipariş ve teslimat zamanını ve çalıştırılan komutları not et.",
          "Oyuncunun satın aldığını aldığına dair kanıtları ekle: komutları gösteren sunucu günlükleri, oyuncunun satın almadan sonra sunucuya girmesi ve satın aldığını kullanması.",
          "İade kurallarını ve alıcıyla yazışmalarını ekle.",
          "Kısa, olgulara dayanan bir özet yaz ve gönder. Stripe yalnızca tek yanıt kabul eder, bu yüzden her şeyi birlikte ekle.",
        ],
      },
      {
        type: "table",
        columns: ["Neden", "Ne işe yarar"],
        rows: [
          [
            "Sahtekarlık (Fraudulent)",
            "Satın alanın kart sahibinin oyuncusu olduğuna dair kanıt: aynı oyuncu satın almadan önce ve sonra sunucuya girdi, eşyaları kullandı veya daha önce sorunsuz satın aldı. Ödeme 3D Secure ile onaylandıysa Stripe bunu senin için ekler.",
          ],
          ["Ürün alınmadı (Product not received)", "Sipariş sayfasındaki teslimat zamanı ve komutlar ile eşyaların ulaştığını gösteren sunucu günlükleri."],
          ["Ürün kabul edilemez (Product unacceptable)", "Satın alma anındaki ürün açıklaması ve oyuncunun aldığı şey."],
          ["Tanınmayan ödeme (Unrecognized)", "Ekstre açıklaman, onay e-postası ve sipariş ayrıntıları. Çoğu zaman alıcı adı sadece tanımamıştır."],
          ["Mükerrer (Duplicate)", "Her ödemenin ayrı bir sipariş olduğuna dair kanıt veya mükerrer ödemenin iadesi."],
          ["İşlenmeyen iade (Credit not processed)", "İade kuralların ve bu siparişin neden uygun olmadığı ya da iade kanıtı."],
        ],
      },
      { type: "heading", text: "Sorgular" },
      {
        type: "p",
        text: "Bazı itirazlar bir sorguyla, yani ters ibrazdan önce bilgi istenmesiyle başlar. Sorulara her zaman yanıt ver. Yok sayılan bir sorgu genellikle kazanılamayacak bir ters ibraza dönüşür.",
      },
      { type: "heading", text: "Ne zaman kabul edilmeli" },
      {
        type: "p",
        text: "Alıcı haklıysa veya tutar zamanına değmiyorsa itirazı kabul et. Kaybedilen bir itiraz burada iade sayılır ve bekletilen sipariş o zaman asla teslim edilmez. Alıcı itiraz etmeden önce yapılan iade, itiraz ücretinden tamamen kaçınmanı sağlar.",
      },
    ],
  },
  {
    section: "Satıcı rehberi",
    slug: "minors-and-refunds",
    title: "Reşit olmayanlar ve iadeler",
    summary: "Birçok oyuncu 18 yaşın altında. Buna hazırlıklı ol.",
    blocks: [
      {
        type: "p",
        text: "Minecraft oyuncularının çoğu çocuk veya genç ve bazıları sormadan ebeveynin kartıyla ödüyor. Ebeveyn tahsilatı gördüğünde sık sık bankayı arar ve sen kazanması zor bir sahtekarlık itirazı alırsın. Net kurallar ve hızlı iade, kaybedilen bir itirazdan daha ucuza gelir.",
      },
      {
        type: "list",
        items: [
          "İade kurallarını yaz ve mağazada ve sunucu kurallarında göster. Parayı ne zaman iade ettiğini yaz, örneğin kart sahibinin izni olmayan bir ödeme, hiç ulaşmayan bir sipariş veya bir mükerrer ödeme için.",
          "18 yaşın altındaki oyuncuların satın almadan önce ebeveyn veya vasi iznine ihtiyacı olduğunu yaz.",
          "Bir ebeveyn sana onay vermediği bir satın almayı söylediğinde siparişi iade et, sonra eşyaları oyunda kaldır. Hızlı iade genellikle itirazı durdurur.",
          "İade taleplerine e-postayla hızlı yanıt ver. Mojang yönergeleri ayrıca alıcıların ödeme ve satın alma geçmişine erişebilmesini ister; “Siparişler” sayfası bir oyuncunun her siparişini takma adıyla bulur.",
          "Bazı ülkelerde tüketicilerin çevrimiçi satın almadan cayma hakkı vardır ve hemen teslim edilen dijital içerik için özel kurallar geçerlidir. Neyin geçerli olduğu senin ve alıcılarının nerede olduğuna bağlıdır, bu yüzden yerel tüketici mevzuatına bak.",
        ],
      },
      {
        type: "note",
        text: "Sipariş sayfasındaki “Siparişi iade et” tutarın tamamını alıcıya iade eder ve quickshop komisyonunu sana geri verir. Bu geri alınamaz ve zaten teslim edilmiş eşyalar sen kaldırmadıkça oyunda kalır.",
      },
    ],
  },
  {
    section: "Satıcı rehberi",
    slug: "fraud",
    title: "Sahtekarlık, Radar ve 3D Secure",
    summary: "Çalıntı kartları mağazandan uzak tut.",
    blocks: [
      {
        type: "p",
        text: "Birkaç saniyede teslim edilen dijital eşyalar çalıntı kartları çeker. Sahtekarlık itirazı sana ödemeyi, eşyaları ve bir ücreti kaybettirir, bu yüzden sahtekarlığı erken durdurmaya değer.",
      },
      { type: "heading", text: "Stripe ne yapar" },
      {
        type: "list",
        items: [
          "Stripe'ın sahtekarlık tespit sistemi Radar, kartlı ödemeleri inceler ve en riskli olanları engeller. quickshop ödemeleri doğrudan senin hesabında gerçekleşir, bu yüzden kendi Radar ayarların ve kuralların geçerlidir.",
          "3D Secure, alıcıdan ödemeyi bankasında, genelde banka uygulamasında onaylamasını ister. Ödeme, banka veya Avrupa'daki güçlü müşteri doğrulaması (SCA) gibi düzenlemeler bunu gerektirdiğinde ve Radar istediğinde onu kullanır.",
          "3D Secure ile onaylanmış bir ödeme sonradan sahtekarlık olarak itiraza gittiğinde zarar genellikle kartı veren bankaya geçer. Stripe bunu hiçbir tekil ödeme için garanti etmez.",
          "Stripe'ın ücretli eklentisi Radar for Fraud Teams ile kendi kurallarını yazabilirsin, örneğin belli bir tutarın üstünde 3D Secure iste ya da hiç satış yapmadığın ülkeleri engelle.",
        ],
      },
      { type: "heading", text: "Çalıntı kartın işaretleri" },
      {
        type: "list",
        items: [
          "Aynı oyuncudan üst üste birkaç sipariş, her biri farklı bir kart veya e-postayla.",
          "Hemen en pahalı paketleri alan yepyeni bir oyuncu.",
          "Çok sayıda küçük ödeme; biri kartları deniyor olabilir.",
          "Oyuncuyla hiç alakası olmayan bir e-posta veya tek kullanımlık bir adres.",
        ],
      },
      { type: "heading", text: "Ne yapmalı" },
      {
        type: "list",
        items: [
          "Sahtekarlık olduğunu düşündüğün ödemeyi itiraza gitmeden önce iade et ve eşyaları kaldır. İade, itirazdan ucuza gelir.",
          "Radar'ın işaretlediği ödemeleri Stripe panelinde incele.",
          "Denemeye devam eden oyuncuları banla. İtirazdaki ve henüz teslim edilmemiş bir sipariş, Stripe itirazı kapatana kadar bekletilir.",
        ],
      },
    ],
  },
  {
    section: "Satıcı rehberi",
    slug: "minecraft-rules",
    title: "Minecraft sunucuları ne satabilir",
    summary: "Mojang yönergeleri basit sözlerle.",
    blocks: [
      {
        type: "p",
        text: "Bir Minecraft sunucusunda herhangi bir şey satıyorsan Mojang'ın Minecraft Usage Guidelines kuralları seni bağlar ve belirli bir gelir yönteminin bunlara uygun olup olmadığına Mojang karar verir. Bu kısa bir özettir. Zaman zaman değiştikleri için yönergelerin tamamını minecraft.net/usage-guidelines adresinde oku.",
      },
      { type: "heading", text: "Satabileceklerin" },
      {
        type: "list",
        items: [
          "Sunucuya erişim; herkese aynı fiyatla ve ödeyen herkese aynı erişimle.",
          "Şapkalar, evcil hayvanlar, parçacıklar, sohbet renkleri veya takma ad rozetleri gibi kozmetikler. Pelerinler veya Minecraft pelerinine benzeyen hiçbir şey değil.",
          "Oyunu etkileyen eklentiler; ancak diğer oyuncuların oyununu bozmamaları ve rekabette üstünlük vermemeleri koşuluyla.",
          "Oyun içi para birimi; yalnızca bozdurulamıyorsa, başka sunuculara aktarılamıyorsa, gerçek paraya çevrilemiyorsa ve Minecoins'e benzemiyorsa.",
          "Bağışlar; bağışçı yalnızca kendisinin kullanabileceği bir şey almıyorsa. Bağış hedefine ulaşıldığında tüm sunucuya verilen ödüller sorun değil.",
        ],
      },
      { type: "heading", text: "Yapamayacakların" },
      {
        type: "list",
        items: [
          "Diğer oyunculara karşı üstünlük satmak, yani pay-to-win: örneğin daha güçlü silahlar, zırhlar, PvP kitleri ya da başkalarının ödemeden ulaşamayacağı ilerleme.",
          "Pelerin veya pelerin gibi görünmesi amaçlanan herhangi bir şey satmak.",
          "Tüm yaş grupları için uygun olmayan bir şey satmak. Yönergeler kumarı uygunsuz olarak sayar, bu yüzden sandık anahtarı gibi ücretli rastgele ödüller satmadan önce iyi düşün.",
          "Sunucuya erişimi başka bir ürüne veya hizmete sahip olmaya bağlamak.",
          "Mağazanın resmî görünmesini ya da Mojang veya Microsoft ile ilişkili gibi görünmesini sağlamak.",
        ],
      },
      { type: "heading", text: "Göstermen gerekenler" },
      {
        type: "list",
        items: [
          "Mağazada, web sitesinde ve duyurularda “NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” gibi bir bildirim. quickshop mağazası bunu alt bilgide gösterir; kendi sayfalarına da ekle.",
          "Sunucuyu kimin işlettiği ve eşya sattığı, ayrıca satın almalar için sana nasıl ulaşılacağı. Sohbet veya forum bağlantısı yetmez, bu yüzden bir e-posta ver.",
          "Oyuncu sunucuya girmeden veya kaydolmadan önce tüm içerik ve fiyatlar.",
          "Sana ödeme yapan herkes için ödeme ve satın alma geçmişi. Bunu onay e-postaları ve senin “Siparişler” sayfan sağlar.",
          "Oyuncularının verilerinden ve gizliliğinden sorumlu olduğun.",
        ],
      },
    ],
  },
  {
    section: "Satıcı rehberi",
    slug: "taxes",
    title: "Vergiler ve satıcı rolü",
    summary: "Satıcı sensin. Bunun ne anlama geldiğine genel bir bakış.",
    blocks: [
      {
        type: "p",
        text: "quickshop sana bir mağaza, ödeme ve teslimat verir, ama satıcı sensin. Ödemeler kendi Stripe hesabında gerçekleşir, alıcılar senden satın alır ve satışlarına ait vergiler senin tarafındadır. quickshop ödemelerine vergi eklemez ve senin adına hiçbir şeyi bildirmez veya ödemez.",
      },
      { type: "heading", text: "Şahıs olarak satış" },
      {
        type: "p",
        text: "Birçok sunucu sahibi şirketsiz başlar ve Stripe şahıs olarak kayıt olmana izin verir. Yine de birçok ülkede kazanç amacıyla düzenli satış, küçük olsa bile ticari faaliyettir. Bu; kayıt olmak, kayıt tutmak, kazançtan gelir vergisi ödemek veya KDV ya da satış vergisi hesaplamak anlamına gelebilir. Bazı ülkelerde bu yükümlülüklerin bir kısmının geçerli olmadığı eşikler vardır ve dijital ürünlerde kurallar alıcının yaşadığı yere bağlı olabilir.",
      },
      {
        type: "list",
        items: [
          "Düzenli satışın yaşadığın yerde seni tüccar yapıp yapmadığı ve kayıt olman gerekip gerekmediği.",
          "Kazançlarının nasıl vergilendirildiği ve hangi kayıtları tutman gerektiği. Stripe raporları ve “Siparişler” sayfan buna yardım eder.",
          "KDV, GST veya satış vergisi hesaplaman gerekip gerekmediği, hangi tutardan itibaren ve hangi alıcılar için.",
          "Alıcıların belirli biçimde fatura veya fiş alması gerekip gerekmediği. “Cüzdan” sayfasındaki “ALICILAR İÇİN FATURALAR”, faturaları senin yerine Stripe'ın düzenlemesini sağlar.",
          "18 yaşın altındaysan önce bir ebeveyn veya vasiyle konuş. Stripe hesabın olup olamayacağın ya da ticaret yapıp yapamayacağın, Stripe'ın şartlarına ve yerel hukuka bağlıdır.",
        ],
      },
      {
        type: "note",
        text: "Bu genel bilgidir, hukuki veya vergi tavsiyesi değildir ve kurallar ülkeye göre değişir. Satışa başlamadan önce yerel vergi dairene veya bir muhasebeciye danış ve yanıtını yazılı olarak sakla.",
      },
    ],
  },

  {
    section: "Hesap",
    slug: "plans",
    title: "Planlar: Free, Pro ve Network",
    summary: "Ücretsiz başla, büyüdükçe yukarı çık.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Aylık fiyat", "Ücretsiz, sonsuza dek", planPrices("PRO"), planPrices("NETWORK")],
          ["Satışlardan platform komisyonu", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripe işlem ücretleri", "Stripe'a ödenir", "Stripe'a ödenir", "Stripe'a ödenir"],
          ["Mağazaların", ...planCount("shops", "Sınırsız")],
          ["Mağaza başına sunucu", ...planCount("serversPerShop", "Sınırsız")],
          ["Mağaza başına görünür ürün", ...planCount("activeProductsPerShop", "Sınırsız")],
          ["Mağaza başına ekip üyesi", ...planSeats("Yalnızca sahibi", "{n}, rollerle")],
          ["Satış grafikleri", `${ANALYTICS_DAYS.BASIC} gün`, `${ANALYTICS_DAYS.PRO} gün`, `${ANALYTICS_DAYS.NETWORK} gün`],
          ["Ürünler, ödeme, plugin ile teslimat, voucherlar ve indirim kodları", "Evet", "Evet", "Evet"],
          ["Varyantlar, paketler ve stok", ...planHas("advancedProducts", "Evet", "Hayır")],
          ["Zamanlanmış indirimler ve yayınlama", ...planHas("scheduledPromotions", "Evet", "Hayır")],
          ["Gelişmiş indirim kodları", ...planHas("advancedCoupons", "Evet", "Hayır")],
          ["Premium temalar", ...planHas("premiumThemes", "Evet", "Hayır")],
          ...(DOMAINS ? [["Özel alan adı", DOMAINS_ON_BASIC ? "Evet" : "Hayır", "Evet", "Evet"]] : []),
          ["Mağaza widget'ları ve gelişmiş görünüm", ...planHas("advancedAppearance", "Evet", "Hayır")],
          ["“Powered by quickshop” yazısını gizleme", ...planHas("branding", "Evet", "Hayır")],
          ["Gelişmiş raporlar, CSV dışa aktarma ve mağaza yedeği", ...planHas("exports", "Evet", "Hayır")],
          ["Özel CSS", ...planHas("customCss", "Evet", "Hayır")],
          ["Ekip rolleri", ...planHas("advancedRoles", "Evet", "Hayır")],
          ["Salt okunur REST API", ...planHas("apiAccess", "Evet", "Hayır")],
          ["Tüm mağaza ve sunuculara genel bakış", ...planHas("networkManagement", "Evet", "Hayır")],
          ["Öncelikli destek", ...planHas("prioritySupport", "Evet", "Hayır")],
        ],
      },
      {
        type: "p",
        text: "Sınırsız, adil kullanım çerçevesinde plan sınırı olmadığı anlamına gelir. Görünür ürünler gizlenmemiş olanlardır, bir sunucu, sunucu modlarındaki bir dahili adrestir ve ekip üyelerine bekleyen davetler de dahildir. Stripe'ın işlem ücretleri hiçbir planın parçası değildir: Stripe bunları kendi Stripe bakiyenden alır.",
      },
      { type: "heading", text: "Her planın içeriği" },
      {
        type: "p",
        text: `Free, ${FREE_LIMITS.serversPerShop} sunucu ve en fazla ${FREE_LIMITS.activeProductsPerShop} görünür ürünle ${FREE_LIMITS.shops} mağaza açar. Plugin'in teslim ettiği rankleri, kitleri ve anahtarları satarsın; yüzde indirimli, kullanım sınırı ve bitiş tarihi olan indirim kodları verirsin; standart temaları, duyuru çubuğunu ve topluluk widget'ını kullanırsın ve ${ANALYTICS_DAYS.BASIC} günlük satış grafiklerini görürsün. Her planda “Sunucular” sayfası ve her siparişte, ödemeden onu çalıştıran sunucuya kadar uzanan bir teslimat zaman çizelgesi bulunur. Mağazayı yalnızca sen yönetirsin.`,
      },
      {
        type: "p",
        text: `Pro büyüyen sunucular içindir: en fazla ${PRO_LIMITS.shops} mağaza, mağaza başına ${PRO_LIMITS.serversPerShop} sunucu ve ${PRO_LIMITS.activeProductsPerShop} görünür ürün, mağaza başına ${PRO_LIMITS.teamMembers} ekip üyesi, ${ANALYTICS_DAYS.PRO} günlük satış grafikleri ve ${PRO_FEE} platform komisyonu. Şunları ekler:`,
      },
      {
        type: "list",
        items: [
          "Varyantlar ve paketler: VIP'i tek bir ürünün seçenekleri olarak 30, 90 ve 365 günlük sat, ürünleri bir paket halinde birleştir ve belirlediğin stokta satışı durdur.",
          "Zamanlanmış indirimler ve yayınlama: bir indirim veya yeni bir ürün, seçtiğin saatlerde başlar ve biter.",
          "Gelişmiş indirim kodları: sabit tutar indirimi, başlangıç tarihi, minimum sepet, yalnızca bazı ürünler veya kategoriler için geçerli kodlar ve oyuncu başına sınır.",
          DOMAINS
            ? "Premium temalar, özel alan adı, satış hedefi ve son satın almalar için mağaza widget'ları ve gelişmiş görünüm ayarları."
            : "Premium temalar, satış hedefi ve son satın almalar için mağaza widget'ları ve gelişmiş görünüm ayarları.",
          "Gelişmiş raporlar, siparişlerinin ve satışlarının CSV dışa aktarımı ve tüm mağazanın yedeği.",
          "Mağazandaki “Powered by quickshop” yazısını gizlemek gibi marka kontrolleri.",
        ],
      },
      {
        type: "p",
        text: `Network, çok sayıda sunucusu ve ekibi olan ağlar içindir: platform komisyonu yok (${NETWORK_FEE}), mağaza, sunucu veya ürün için plan sınırı yok, mağaza başına ${NETWORK_LIMITS.teamMembers} ekip üyesi ve ${ANALYTICS_DAYS.NETWORK} günlük satış grafikleri. Pro'daki her şeyi içerir ve şunları ekler:`,
      },
      {
        type: "list",
        items: [
          "Ekip rolleri: destek ekibi ürünlere veya ödemelere dokunmadan siparişlerle ve teslimatlarla ilgilenebilir.",
          "Kendi araçların ve panellerin için salt okunur bir REST API.",
          "Herhangi bir temanın üzerine özel CSS.",
          "Tüm mağazalarına ve sunucularına tek bir genel bakış.",
          "Öncelikli destek.",
        ],
      },
      {
        type: "p",
        text: "Bir yönetici ayrıca bir hesaba, bitiş tarihiyle veya tarihsiz, Pro veya Network verebilir. “Hesap” sayfası o zaman planı verilmiş olarak ve ne zamana kadar olduğunu gösterir; ödediğin ve verilen planın yükseğini alırsın ve verilen plan bittiğinde ödediğin plan yeniden geçerli olur.",
      },
      {
        type: "p",
        text: "Ücretli plan için PLN, EUR veya USD ile ödersin. Ödeme, tarayıcı dilinden bir para birimi önerir ve sen onu değiştirebilirsin; abonelik ve faturaları o para biriminde kalır. Stripe işlem ücretleri her planda geçerlidir ve seninle anlaşılan özel bir komisyon plan oranının yerini alır.",
      },
      {
        type: "p",
        text: "Ödeme sayfası, sana yapılan ödemeler, plugin, sunucu modları, voucherlar, MOTD ve Look sayfası her planda aynı çalışır. Hiçbir plan siparişleri silmez; grafik geçmişi yalnızca grafiklerin gösterdiği dönemi sınırlar.",
      },
      { type: "heading", text: "Plan değiştirme" },
      {
        type: "p",
        text: "“Hesap”ı, sonra “Planları gör” veya “Planı yönet”ı aç. Free'den Pro veya Network seçmek, fatura adresi isteyen bir Stripe ödemesi açar; işletme adı ve vergi numarası isteğe bağlıdır. Ödeme onaylandığında plan değişir ve sen iptal edene kadar her ay yenilenir.",
      },
      {
        type: "p",
        text: "Ücretli planda “Pro planına geç” veya “Network planına geç”, onaylamadan önce fatura döneminin kalanı için orantılı tutarı gösteren bir Stripe sayfası açar. Abonelik para birimini korur; başka bir para biriminde ödemek için planı iptal et ve eskisi bittiğinde yenisini başlat.",
      },
      { type: "p", text: "“Free planına geç”, planı iptal ettiğin Stripe fatura sayfasını açar. Plan ödenen dönemin sonuna kadar çalışır ve “Hesap” sayfası ne zamana kadar olduğunu gösterir." },
      { type: "p", text: "Her ödeme, “Hesap” sayfasındaki “Faturalar” içinde PDF ile görünen bir fatura alır. Bkz. [Faturalar ve makbuzlar](#invoices)." },
      {
        type: "p",
        text: `Daha küçük bir plana geçmek hiçbir şeyi silmez. Yeni sınırların üzerindeki mağazalar, sunucular, ürünler ve ekip üyeleri çalışmaya devam eder; yalnızca bir sınırın üzerindeyken yenisini ekleyemezsin. Free'ye döndüğünde yeni satışlara ${FEE} komisyon uygulanır, daha uzun satış grafikleri kilitlenir${DOMAINS && !DOMAINS_ON_BASIC ? ", özel alan adları mağazayı açmayı bırakır ama kayıtlı kalır" : ""}, premium temalı mağazalar varsayılan görünüme geçer ve özel CSS artık uygulanmaz. Önceden ayarladığın zamanlanmış indirimler çalışmaya devam eder.`,
      },
      { type: "note", text: "quickshop ve quickpay ortak bir hesap kullanır, bu yüzden tek bir plan ikisini de kapsar." },
    ],
  },
  {
    section: "Hesap",
    slug: "api",
    title: "REST API",
    summary: "Siparişlerini, ürünlerini ve satışlarını kendi araçlarından oku.",
    blocks: [
      { type: "p", text: "Network planı, sahibi olduğun mağazalar için salt okunur bir REST API içerir. Bir Discord botunu, bir tabloyu veya kendi panelini beslemek için kullan. Mağazalarında hiçbir şeyi asla değiştirmez." },
      { type: "heading", text: "API anahtarları" },
      { type: "p", text: `Panelde “Hesap” sayfasını aç ve “Network API” bölümünü bul. “Tüm mağazaların” veya tek bir mağaza seç, ardından “Yeni API anahtarı” düğmesine tıkla. Anahtar qsa_ ile başlar ve yalnızca bir kez tam olarak gösterilir, bu yüzden hemen kopyala. En fazla ${MAX_API_KEYS} API anahtarı tutabilir, her birinin en son ne zaman kullanıldığını görebilir ve istediğini iptal edebilirsin.` },
      { type: "note", text: "API anahtarları ile plugin anahtarları ayrıdır. Bir plugin anahtarı REST API'de, bir API anahtarı da plugin'de asla çalışmaz. API anahtarlarını şifre gibi sakla." },
      { type: "p", text: "Bir mağaza için anahtarı yalnızca mağazanın sahibi oluşturabilir. Yalnızca ekip üyesi olarak yardım ettiğin mağazalar API'ye dahil değildir. Anahtar her istekte planını kontrol eder: planın artık API erişimi içermiyorsa, Network'e dönene kadar istekler 403 ve plan_feature koduyla reddedilir. Anahtar iptali her planda çalışır." },
      { type: "heading", text: "İstek gönderme" },
      { type: "p", text: "Anahtarı Authorization başlığında Bearer token olarak gönder. Her yanıt JSON'dur." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Ne döndürür"],
        rows: [
          ["GET /api/v1/shops", "Anahtarın okuyabildiği mağazalar, en eskiden başlayarak: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Siparişler, en yeniden başlayarak. limit (1 ile ${ORDER_PAGE_MAX} arası, varsayılan ${ORDER_PAGE_DEFAULT}), cursor (önceki sayfanın next_cursor değeri) ve since (ISO 8601 tarihi veya unix saniyesi; o anda veya sonrasında oluşturulan siparişler).`],
          ["GET /api/v1/shops/{id}/products", `Gizli olanlar dahil tüm ürünler, sabit bir sırayla. limit (1 ile ${ORDER_PAGE_MAX} arası, varsayılan ${ORDER_PAGE_DEFAULT}) ve cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Bugün dahil son days gün için UTC günü başına gelir ve sipariş sayısı, iade edilen siparişler hariç. days 1 ile ${PLANS.NETWORK.analyticsDays} arası, varsayılan 30.`],
        ],
      },
      { type: "p", text: "Siparişler ve ürünler { \"data\": [...], \"next_cursor\": \"...\" } biçiminde sayfalar halinde gelir. Sonraki sayfa için next_cursor değerini cursor olarak geri gönder; null olduğunda başka sayfa yoktur. Mağazalar { \"data\": [...] }, satışlar ise tek bir { \"data\": {...} } nesnesi olarak gelir. Zamanlar unix saniyesidir, satış günleri YYYY-MM-DD tarihleridir ve tutarlar düz sayılardır." },
      {
        type: "list",
        items: [
          "Bir siparişte id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed ve created_at bulunur. Alıcıların e-posta adresleri asla API'de yer almaz.",
          "Bir üründe id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at ve updated_at bulunur.",
          "Satışlarda currency, days, revenue, orders ve her gün için bir { day, revenue, orders } kaydı içeren series bulunur.",
        ],
      },
      { type: "heading", text: "Hatalar ve sınırlar" },
      { type: "p", text: "Bir hata, error: true ve bir message içeren JSON'dur; çoğu hata ayrıca bir code taşır." },
      {
        type: "table",
        columns: ["Durum", "Anlamı"],
        rows: [
          ["400", "Bir parametre geçerli değil (bad_request kodu), örneğin bir cursor, since veya days değeri. Mesaj hangisi olduğunu söyler."],
          ["401", "Anahtar eksik, yanlış, iptal edilmiş veya bir API anahtarı değil (unauthorized kodu)."],
          ["403", "Planın API erişimi içermiyor (plan_feature kodu)."],
          ["404", "Bu anahtar için bu id'ye sahip mağaza yok (not_found kodu): mağaza senin değil ya da anahtar başka bir mağaza için."],
          ["429", `Çok fazla istek. Her anahtar dakikada ${API_REQUESTS_PER_MINUTE} istek yapabilir; Retry-After'da yazan saniye kadar bekle.`],
        ],
      },
    ],
  },
  {
    section: "Hesap",
    slug: "account",
    title: "Hesabın",
    summary: "Giriş, anahtarlar, veri dışa aktarma ve hesabı silme.",
    blocks: [
      {
        type: "p",
        text: "Discord ile giriş yaparsın; parola yoktur. “Hesap” sayfası planını, “Faturalar” içinde plan faturalarını, komisyon belgelerini ve düzeltme faturalarını, “API anahtarları” içinde API anahtarlarını, “Verilerini iste” ve “Hesabı sil” seçeneklerini içerir.",
      },
      { type: "heading", text: "Faturalar" },
      {
        type: "p",
        text: "“Faturalar” en yeni belgelerini listeler, 24 faturaya ve 24 düzeltme faturasına kadar: numarası, tarihi, toplamı ve durumuyla (“Ödendi”, “Ödenecek”, “İptal edildi” veya “Ödenmedi”) plan faturaları, “PLATFORM KOMİSYONLARI” altında aylık belgeler ve onların altında düzeltme faturaları, hepsi PDF ile. “Fatura bilgileri” Stripe'ın fatura sayfasını açar; sonraki belgelerde adını soyadını veya işletme adını, adresi, vergi numarasını ya da e-postayı orada değiştirirsin; işletme adı ve vergi numarası isteğe bağlıdır. Düğme, bir fatura profilin olduğunda, yani plan için ilk ödemeden veya ilk komisyon belgesinden sonra görünür.",
      },
      { type: "heading", text: "Verilerini indir" },
      {
        type: "p",
        text: "“Verilerimi e-postayla gönder”, quickshop ve quickpay'de hesabın hakkında kayıtlı her şeyi - mağazalar, ürünler, siparişler, sunucular, sayfalar, satışlar ve satın almalar - içeren bir dosyayı Discord e-postana gönderir. Bunu saatte iki kez isteyebilirsin.",
      },
      { type: "heading", text: "Hesabı silme" },
      {
        type: "p",
        text: "quickshop ve quickpay ortak bir hesap kullanır, bu yüzden silmek ikisini de kapatır ve geri alınamaz. Sonraki sayfa önce halledilmesi gereken her şeyi listeler ve onay için bir ifade yazmanı ister.",
      },
      {
        type: "list",
        items: [
          "Önce mağazalarını sil. Bu, siparişlerini kalıcı olarak siler, bu yüzden önce verilerini indir.",
          "Pro veya Network planını iptal et ve aboneliğin bitmesini bekle.",
          "Discord sunucularından ödemeler, site abonelikleri, açık itirazlar ve bekleyen ödeme talepleri gibi quickpay işlerini quickpay'de halledersin.",
        ],
      },
      {
        type: "p",
        text: "Hemen silinenler: Discord girişi, tüm oturumlar, plugin API anahtarların, başkalarının mağazalarındaki üyeliklerin, sana gönderilen davetler ve adın, e-postan, avatarın ve Discord kullanıcı adın. Adın ve e-postan olmadan kalanlar: muhasebe mevzuatının ve ters ibraz kurallarının gerektirdiği quickpay satış kayıtları. Stripe hesabın silinmez - onu Stripe'ta yönetirsin. Daha sonra yeniden giriş yapmak yeni, boş bir hesap oluşturur.",
      },
    ],
  },
  {
    section: "Hesap",
    slug: "legal",
    title: "Şartlar, gizlilik ve çerezler",
    summary: "Seni ve alıcılarını ilgilendiren belgeler ve seçimler.",
    blocks: [
      {
        type: "p",
        text: "Hizmet şartları, Satıcı şartları, Kişisel verilerin işlenmesi sözleşmesi, Gizlilik politikası ve Çerez politikası İngilizce ve Lehçe yayınlanır. Mağaza oluşturmak, Stripe'ı bağlamak ve plan satın almak, değiştikleri zaman güncel sürümleri kabul etmeni ister.",
      },
      { type: "p", text: "Satıcı sensin: alıcıların senden satın alır ve quickshop ödemeyi Stripe hesabında yürütür. Mağaza bunu alıcılara ödeme düğmesinin yanında söyler." },
      {
        type: "p",
        text: "quickshop, girişin çalışması için zorunlu çerezler kullanır. Vercel Analytics ile ziyaret sayımı yalnızca “Analitiği kabul et”e tıkladıktan sonra açılır; “Analitiği reddet” onu kapalı tutar. Seçimini istediğin zaman Çerez politikası sayfasındaki “Cookie settings” düğmesiyle değiştirebilirsin.",
      },
      {
        type: "note",
        text: "quickshop resmî bir Minecraft ürünü değildir ve Mojang veya Microsoft tarafından onaylanmamıştır ya da onlarla ilişkili değildir. Sattığın şeyin Minecraft EULA'sına ve Mojang'ın ticari kullanım yönergelerine uygun olduğundan emin ol.",
      },
    ],
  },

  {
    section: "Yardım",
    slug: "troubleshooting",
    title: "Sorun giderme",
    summary: "Sık görülen sorunlar ve ne yapılacağı.",
    blocks: [
      { type: "heading", text: "Sipariş “Bekliyor” olarak takılı" },
      {
        type: "list",
        items: [
          "Sunucu çalışıyor mu ve mağazanın “Ayarlar” sayfası “Plugin bağlı” gösteriyor mu? Göstermiyorsa shopId ve apiKey'i kontrol et ve /quickshop test yaz, Velocity'de /quickshopv test.",
          "Mağazanın “Sunucular” sayfasını aç: plugin'i sorgu yapan her sunucuyu, her birinin en son ne zaman bağlandığını ve onu bekleyen siparişleri listeler. Siparişin kendi sayfası teslimat geçmişini (gönderildi, teslim edildi, yeniden denendi veya elle işaretlendi), yeni bir plugin'in bildirdiği son hatayı ve uygun olduğunda “Teslimatı yeniden dene” düğmesini gösterir.",
          "Bir ağda: siparişin SERVER değeri bir backend'in serverInternalIp değeriyle, aynı harf boyutu ve portla birebir eşleşiyor mu? Backend yalnızca kendi adresinin siparişlerini alır, bu yüzden uyumsuzluk siparişi günlükte hiçbir satır olmadan “Bekliyor” olarak bırakır. Bir modun adresini değiştirmek bekleyen siparişlerini taşır, bu yüzden serverInternalIp değerini de yeni adrese ayarla.",
          "deliverToOfflinePlayers false mu ve alıcı çevrimdışı mı? Sipariş, alıcı sunucuya girdiğinde teslim edilir.",
          "Sipariş “Bekletiliyor” mi? İtirazdaki bir ödeme Stripe'ı bekler.",
          "Sunucu günlüğüne bak. Plugin, geçersiz takma adlı veya API için fazla büyük bir siparişin atlandığını günlüğe bir kez yazar (komutlarını kendin çalıştır, sonra “Teslim edildi olarak işaretle”). Çevrimdışı alıcılar için bekletilen siparişler günlüğe yalnızca debug: true ile yazılır.",
          "Sipariş sayfası “ELLE TESLİM ET” diyor mu? Sipariş birkaç sunucuyu kapsıyor ve siparişler bölünmeye başlamadan önce kaydedilmiş. Komutlarını doğru sunucularda çalıştır, sonra “Teslim edildi olarak işaretle”.",
        ],
      },
      { type: "heading", text: "Oyuncuların gördüğü mesajlar" },
      { type: "p", text: "Oyuncular mesajları mağazanın dilinde görür. Aşağıdakiler Türkçe sürümüdür." },
      {
        type: "table",
        columns: ["Mesaj", "Neden", "Ne yapmalı"],
        rows: [
          ["Bu mağaza henüz açılmadı", "Mağazanın henüz teması yok.", "Üzerine bir tema kur."],
          ["Bu mağaza henüz ödeme alamıyor", "Stripe bağlı değil veya hazır değil.", "Stripe'ı “Cüzdan” sayfasında tamamla."],
          ["Minimum sipariş tutarı ...", "Promosyon kodlarından sonraki toplam, para birimi için Stripe'ın minimumunun altında.", "Ürün ekle. Ücretsiz ürünler 100% kod veya voucher ile çalışır."],
          [
            "Bu sipariş, mağazanın kabul edebileceği en düşük ödemenin altında",
            "Ödeme aldığın para birimine dönüştürüldükten sonra toplam, o para biriminin minimumunun altında.",
            "Ürün ekle veya mağaza fiyatlarını ödeme aldığın para biriminde belirle.",
          ],
          ["Bu mağaza kapalı", "Sahibi hesabını silmiş veya siliyor olan bir mağazanın voucher'ı.", "Yapılacak bir şey yok; mağaza artık eşya vermiyor."],
          ["Artık satışta değil, sepetinden çıkarıldı", "Ürün, sayfa yüklendikten sonra gizlendi veya silindi.", "Yok; kalanı hâlâ satın alabilir."],
          ["Oyun içi kullanıcı adını gir: 3 ile 16 arası harf, rakam veya alt çizgi", "Takma ad bir Java Edition adı değil.", "Minecraft'taki tam takma adı kullan."],
          ["Bu kod geçerli değil / Bu kodun kullanım hakkı doldu", "Yanlış kod veya kalan kullanım yok.", "“Promosyon kodları” sayfasında kontrol et."],
          ["Bu kodla açık bir ödemen zaten var", "Kullanım, bitmemiş bir ödeme için ayrılmış.", "Ödemeyi tamamla veya yaklaşık 30 dakika bekle."],
          ["Bu kupon kodu geçerli değil / Bu kupon zaten kullanılmış", "Yanlış kod ya da daha önce kullanılmış.", "“Voucher'lar” sayfasında kontrol et."],
          ["Ödeme başlatılamadı", "Stripe ödemeyi reddetti.", "Tekrar dene veya Stripe hesabını kontrol et."],
          ["Too many requests (her zaman İngilizce)", "Bir dakika içinde çok fazla deneme.", "Bir dakika bekle."],
        ],
      },
      { type: "heading", text: "Senin gördüğün mesajlar" },
      {
        type: "table",
        columns: ["Mesaj", "Ne yapmalı"],
        rows: [
          [
            "“Couldn't connect. Check your shopId and apiKey.” (oyunda)",
            "İkisini de “Ayarlar” sayfasından yeniden kopyala. Silinmiş bir anahtar ya da başka bir mağaza için kullanılan mağaza anahtarı da çalışmaz. İkisi de doğruysa quickshop hata yanıtı verdi: biraz sonra tekrar dene.",
          ],
          ["“quickshop is rate limiting this shop right now. Try again in ...” (oyunda)", "Bu mağaza için dakikada 20'den fazla test. Belirtilen süre kadar bekle."],
          ["“Henüz hiçbir plugin bağlanmadı”", "Bu mağaza için henüz hiçbir plugin quickshop'a bağlanmadı. Yapılandırmayı kontrol et, yeniden yükle, sonra test et."],
          ["“... includes up to ... stores. ... raises the limit.”", "Planının mağaza sınırı. Mağazaların çalışmaya devam eder; ihtiyacın olmayan birini sil veya “Hesap” sayfasından daha büyük bir plana geç."],
          ["“Bugünkü kur yüklenemedi, bu yüzden hiçbir şey değişmedi”", "Yeni bir para birimini kaydetmek için kur gerekir. Birkaç dakika sonra tekrar dene."],
          ["“... have an open Stripe dispute / are not delivered yet / are still open”", "Mağaza henüz silinemez. Bkz. [Mağaza ayarları](#shop-settings)."],
          ["“Bu tema Pro ve Network planlarıyla gelir”", "Premium temalar, mağaza sahibinin hesabında Pro veya Network gerektirir."],
          ["“Temayı yalnızca mağaza sahibi değiştirebilir”", "Sahibinden onu kurmasını iste."],
          ["“You can keep at most 10 credentials”", "Kullanılmayan bir anahtarı “Hesap” sayfasında sil."],
        ],
      },
      { type: "p", text: "Hiçbir şey yüklenmiyor mu? Durum sayfası quickshop'un, API'sinin ve özel alan adlarının çalışıp çalışmadığını gösterir: https://status.kotelek.dev" },
      { type: "p", text: "Hâlâ çalışmıyor mu? quickshop Discord'unda sor: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
