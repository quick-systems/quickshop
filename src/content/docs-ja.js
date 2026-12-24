// Japanese documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels stay in English
// (the dashboard is English) and are quoted, store messages are the Japanese ones.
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

export const CURRENCY_NAMES_JA = Object.freeze({
  PLN: "ポーランド・ズウォティ",
  EUR: "ユーロ",
  USD: "米ドル",
  GBP: "英ポンド",
  CAD: "カナダドル",
  AUD: "オーストラリアドル",
  CHF: "スイスフラン",
  SEK: "スウェーデン・クローナ",
  NOK: "ノルウェー・クローネ",
  DKK: "デンマーク・クローネ",
  CZK: "チェコ・コルナ",
  BRL: "ブラジル・レアル",
  JPY: "日本円",
});

export const LANGUAGE_NAMES_JA = Object.freeze({
  en: "英語",
  pl: "ポーランド語",
  de: "ドイツ語",
  fr: "フランス語",
  es: "スペイン語",
  it: "イタリア語",
  pt: "ポルトガル語(ブラジル)",
  nl: "オランダ語",
  sv: "スウェーデン語",
  nb: "ノルウェー語",
  da: "デンマーク語",
  fi: "フィンランド語",
  cs: "チェコ語",
  sk: "スロバキア語",
  hu: "ハンガリー語",
  ro: "ルーマニア語",
  tr: "トルコ語",
  uk: "ウクライナ語",
  ja: "日本語",
});

export const VARIABLE_DESCRIPTIONS_JA = Object.freeze({
  player: "購入者のMinecraftユーザー名",
  product: "この商品の名前",
  price: "あなたのショップでの1個あたりの価格(プロモコード適用前)",
  currency: "あなたのショップの通貨コード",
  shop: "あなたのショップの名前",
  order_id: "注文ID。ログや購入者へのサポートに役立ちます",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "なし" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_JA[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code}(${currencyName(currency)})`).join("、");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_JA[locale.code] ?? locale.english).join("、");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("ja-JP");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code}(${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("ja-JP")}〜${max.toLocaleString("ja-JP")}`];
});

const CUSTOM_DOMAIN = {
  section: "販売",
  slug: "custom-domain",
  title: "独自ドメイン",
  summary: "shop.example.com のような独自ドメインでショップを公開します。",
  blocks: [
    {
      type: "p",
      text: "ショップは、quickshop のリンクの代わりに、お持ちのドメイン(例: shop.example.com)で公開できます。決済、プラグイン、配達の仕組みは変わりません。Stripe での支払いが終わると購入者はあなたのドメインに戻り、quickshop のリンクも引き続き使えます。",
    },
    { type: "heading", text: "設定方法" },
    {
      type: "steps",
      items: [
        "ショップの「Settings」を開き、「Custom domain」にドメインを入力して「Add domain」をクリックします。ダッシュボードに、そのドメインのDNSを管理している場所(たとえば Cloudflare)が表示されます。",
        DOMAIN_CONNECT
          ? "ダッシュボードに「Connect with Cloudflare」が表示されたら、クリックし、必要に応じて Cloudflare にログインして変更を承認します。Cloudflare が「DNS only」設定で2つのレコードを追加し、「Settings」に戻ります。DNS は自動で確認されます。表示されない場合や手動で行いたい場合は、「Add records by hand」をクリックしてください。"
          : "ドメインのDNSを管理している場所(レジストラ、Cloudflare、OVH など)にログインします。",
        `${DOMAIN_CONNECT ? "レコードを手動で追加するには、" : ""}ダッシュボードの表のとおりに各レコードを作成します。種類、名前、値を正確に入力し、Cloudflare では「Proxy status」を「DNS only」にしてください。`,
        "数分待ってから「Check DNS」をクリックします。2つのチェックがどちらも通ると、ドメインのステータスが「Live」になります。",
        "ドメインを開きます。HTTPS 証明書がこのとき発行されるため、最初のアクセスには数秒かかることがあります。",
      ],
    },
    { type: "heading", text: "レコード" },
    {
      type: "table",
      columns: ["ドメインの種類", "レコード", "値", "プロキシ"],
      rows: [
        ["サブドメイン(例: shop.example.com)", "名前 shop の CNAME", PROXY_HOST, "DNS only"],
        ["ルートドメイン(例: example.com)", "名前 @ の A レコード", "ダッシュボードに表示される IP アドレス", "DNS only"],
        ["共通", "名前 _quickshop.shop の TXT(ルートドメインなら _quickshop)", "quickshop-verify= に続けてダッシュボードに表示されるコード", "プロキシなし"],
      ],
    },
    {
      type: "p",
      text: "TXT レコードは、そのドメインがあなたのものであることを証明し、このショップに紐づけます。ほかの人が同じドメインをつなぐことはできません。削除しないでください。名前は、多くのDNSプロバイダーと同じように、ご自身のドメインからの相対名(shop、@、_quickshop.shop)で入力します。プロバイダーが完全な名前(たとえば _quickshop.shop.example.com)を求める場合は、ダッシュボードの各レコードの下に表示されるグレーの名前を使ってください。",
    },
    {
      type: "note",
      text: "Cloudflare では、CNAME または A レコードを「DNS only」(グレーの雲)にしてください。「Proxied」(オレンジの雲)にしてはいけません。オレンジの雲は quickshop のアドレスを隠してしまうため、「Check DNS」が通らず、HTTPS 証明書も発行されません。ダッシュボードでは、プロキシの切り替えがあるレコードごとに「DNS only」と表示されます。",
    },
    {
      type: "note",
      text: `サブドメインが最も簡単です。多くのプロバイダーではルートドメインに CNAME レコードを置けないため、A レコードを使います。ルートドメインで ${PROXY_HOST} を指す ALIAS、ANAME、CNAME フラットニング(CNAME flattening)も使えます。 ショップで使えるのは、ご自身のドメイン(example.com)かそのサブドメイン1段(shop.example.com)までです。a.shop.example.com のような深いサブドメインは使えません。`,
    },
    { type: "heading", text: "所要時間" },
    {
      type: "p",
      text: "新しいレコードは、多くのプロバイダーで数分、遅いところでは数時間で反映され、まれに最大48時間かかります。「Check DNS」は毎回レコードを新しく調べ直すので、まだ通らない場合は少し待ってからもう一度クリックしてください。変更したレコードは、古いTTLの間キャッシュに残ることがあります。設定中は TTL を300秒にしておくと便利です。",
    },
    { type: "heading", text: "プランとチーム" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "独自ドメインはすべてのプランで使えます。"
        : "独自ドメインは Pro と Network プランで使えます。ショップのオーナーが Free に戻すと、ドメインではショップが開かなくなりますが、設定は保存されたままで、オーナーが Pro または Network に戻ればすぐに再び使えます。",
    },
    { type: "p", text: "ドメインの追加、接続、確認、削除ができるのはショップのオーナーだけです。ログイン、ダッシュボード、法的文書は、常に quickshop 自体のサイトで開きます。" },
    { type: "heading", text: "ドメインの削除" },
    { type: "p", text: "「Settings」で「Remove」をクリックします。ショップはすぐにそのドメインでは開かなくなります。その後、DNSプロバイダーでレコードを削除してください。" },
    { type: "heading", text: "トラブルシューティング" },
    {
      type: "table",
      columns: ["表示", "対処"],
      rows: [
        ["「Not pointing to quickshop yet: No CNAME record / No A record」", "レコードがないか、まだ反映されていません。名前を確認し、数分待ってください。"],
        ["「Proxied by Cloudflare」", "レコードが「Proxied」(オレンジの雲)になっています。Cloudflare でレコードを編集し、「Proxy status」を「DNS only」(グレーの雲)にしてください。"],
        ["「Points somewhere else」", "CNAME または A レコードの値が違います。ダッシュボードに表示されている値に直してください。"],
        ["「Another record is in the way」", "別の A レコードまたは AAAA(IPv6)レコードがほかを指しているため、一部の訪問者がショップに届きません。メッセージに示されたレコードを削除してください。"],
        ["「Ownership TXT not found yet」", "ダッシュボードに表示されている名前と値で TXT レコードを作成し、数分待ってください。"],
        ["「Ownership TXT has another value」", "ダッシュボードの値を、引用符や空白を含めずにもう一度コピーしてください。"],
        [
          "「This domain is connected to another quickshop store」",
          "ほかの人が先に追加しています。ドメインがあなたのものなら、表示された TXT レコードを追加し、数分待ってからドメインをもう一度追加してください。あなたのショップに移ります。",
        ],
        ["「Root domains are not available yet」", "shop.example.com のようなサブドメインを使ってください。"],
        [
          "ブラウザに証明書やプライバシーの警告が出る",
          "1分ほど待ってからページを再読み込みしてください。証明書は最初のアクセス時に発行されます。警告が消えない場合は「Check DNS」をクリックしてください。ドメインが「Live」である必要があります。",
        ],
        ["ドメインで素の「Not found」ページが表示される", "ドメインが「Live」ではありません。まだ確認されていない、ショップがまだ公開されていない、またはオーナーが Pro でも Network でもないことが考えられます。"],
      ],
    },
  ],
};

export const DOCS_JA = [
  {
    section: "はじめに",
    slug: "introduction",
    title: "はじめに",
    summary: "quickshop とは何か、販売の仕組みを説明します。",
    blocks: [
      {
        type: "p",
        text: "quickshop を使うと、ゲームサーバーでアイテム(ランク、キー、キットなど何でも)を販売し、プレイヤーが支払った瞬間に自動で配達できます。現在対応しているのは、Spigot と Paper の 1.8.8 以降、Folia の 1.20.1 以降、そして BungeeCord、Waterfall、Velocity のネットワークで動く Minecraft Java Edition サーバーです。ほかのゲームは今後追加されます。詳しくは記事「[対応プラットフォーム](#platforms)」をご覧ください。",
      },
      {
        type: "p",
        text: "全体は3つの部分でできています。ダッシュボードでは、ショップ、商品、支払いを設定します。ショップのページでは、プレイヤーが購入します。サーバーに入れる quickshop プラグインは、支払い済みの注文を受け取り、そのコマンドをコンソールで実行します。",
      },
      {
        type: "p",
        text: "お金はあなたの手元に残ります。支払いはあなた自身の Stripe アカウントで行われ、quickshop があなたの残高を預かることはありません。Stripe が通常のスケジュールであなたの銀行口座に振り込みます。無料で始められ、手数料を下げたいときやショップを増やしたいときに Pro または Network に切り替えられます。",
      },
      {
        type: "note",
        text: "ログインに使う Discord アカウント、あなたの国で支払いを受け付けられる Stripe アカウント、プラグインを導入できる Minecraft サーバーが必要です。ダッシュボードは英語なので、このドキュメントではボタン名を英語のまま「」で囲んで示します。",
      },
      {
        type: "p",
        text: "初めての方は、「[ショップを作成する](#create-a-shop)」、「[Stripe を接続する](#connect-stripe)」、「[公開前チェックリスト](#go-live)」の順にお読みください。「[トラブルシューティング](#troubleshooting)」には、よくあるメッセージとその対処がまとめてあります。",
      },
    ],
  },
  {
    section: "はじめに",
    slug: "create-a-shop",
    title: "ショップを作成する",
    summary: "最初のショップは1分で開けます。",
    blocks: [
      { type: "p", text: "Discord でログインし、ダッシュボードを開いて「New shop」をクリックします。ウィザードが5つのことを尋ね、横にライブプレビューが表示されます。" },
      {
        type: "table",
        columns: ["ステップ", "選ぶ内容"],
        rows: [
          ["「Name」", `ショップのヘッダーに表示される名前です。${MAX_SHOP_NAME}文字までです。`],
          ["「Game」", "Minecraft です。ほかのゲームは今後追加されます。"],
          ["「Currency」", "プレイヤーが支払う通貨です。商品の価格はこの通貨で設定し、Stripe もこの通貨で請求します。「[通貨と言語](#currencies-languages)」をご覧ください。"],
          [
            "「Language」",
            "ショップ、カート、メッセージ、Stripe の支払いページの言語です。最初はブラウザの言語になり、PLN や JPY などの通貨を選ぶと、自分で選ぶまでは合う言語が候補に出ます。",
          ],
          ["「Review」", "内容を確認して「Create shop」をクリックします。「Edit」で好きなステップに戻れます。"],
        ],
      },
      { type: "p", text: "名前、通貨、言語は、あとからショップの「Settings」で変更できます。" },
      { type: "heading", text: "作成後" },
      {
        type: "p",
        text: "ショップのページが開きます。ここには、累計の売上、売上グラフ、直近24時間、7日間、30日間の収益、そして「Manage」のグリッド(「Products」、「Server modes」、「Promo codes」、「Vouchers」、「Orders」、「Team」、「MOTD」、「Settings」)が表示されます。「Edit」は設定を開き、「View」はショップのページを新しいタブで開きます。",
      },
      {
        type: "note",
        text: "新しいショップはまだ公開されていません。テーマをインストールするまで、ショップのページは「not found」と表示され、支払いも拒否されます。バナー「Finish setting up your shop」からその手順に進めます。「[公開前チェックリスト](#go-live)」をご覧ください。",
      },
      { type: "heading", text: "ショップの数" },
      {
        type: "p",
        text: `Free ではご自身のショップを${SHOP_LIMIT}つ、Pro では最大${PRO_LIMITS.shops}つまで持てます。Network には、フェアユースの範囲内でプランの上限がありません。ほかの人から共有されたショップは数に含まれません。通常は、サーバーまたはネットワークごとに1つのショップを作ります。小さいプランに移っても、すでにあるショップはそのまま動き続けます。新しいショップを開けなくなるだけです。`,
      },
      {
        type: "p",
        text: "quickshop から最新の文書への同意を求められたら、表示された文書を読み、チェックボックスにチェックして続けてください。閲覧、データのエクスポート、アカウントの削除では、同意は求められません。",
      },
    ],
  },
  {
    section: "はじめに",
    slug: "connect-stripe",
    title: "Stripe を接続する",
    summary: "販売を始める前に、支払いを設定します。",
    blocks: [
      {
        type: "p",
        text: "ダッシュボードのメニューで「Wallet」を開き、「Connect Stripe」をクリックします。Stripe のページで会社情報と銀行口座の入力を求められ、完了すると元のページに戻ります。支払いはあなたのアカウントに直接入るため、これを済ませないと何も販売できません。",
      },
      {
        type: "table",
        columns: ["ステータス", "意味"],
        rows: [
          ["「Not connected」", "まだ Stripe アカウントがありません。「Connect Stripe」をクリックしてください。"],
          ["「Setup unfinished」", "Stripe がまだ情報を必要としています。「Finish Stripe setup」をクリックしてください。ページに、Stripe が待っている項目の数が表示されます。"],
          [
            "「In review」",
            "情報は送信済みで、Stripe が確認中です。通常は1日以内に終わり、あなたが何かをする必要はありません。テストモードのアカウントは、本番モードに切り替えるまでここに留まることがあります。",
          ],
          ["「Connected」", "販売できます。ページにあなたの国と支払い通貨が表示されます。"],
        ],
      },
      {
        type: "p",
        text: "ステータスの下のリストでは、「Business details sent」、「Card payments enabled」、「Payouts to your bank enabled」を確認できます。「Stripe dashboard」は、支払い、返金、異議申し立て、入金が見られるあなたの Stripe アカウントを開きます。接続後は、下にある「Invoices for buyers」のスイッチで、あなたの販売に Stripe の請求書を発行するかどうかを切り替えられます(「[請求書と領収書](#invoices)」をご覧ください)。",
      },
      {
        type: "note",
        text: "quickshop がカード情報や Stripe の API キーを目にすることはありません。1つの Stripe アカウントで、すべてのショップを扱えます。チームメンバーとして運営を手伝っているだけのショップは、あなたではなく、そのオーナーの Stripe アカウントで支払いを受け取ります。",
      },
    ],
  },
  {
    section: "はじめに",
    slug: "go-live",
    title: "公開前チェックリスト",
    summary: "プレイヤーが購入を始める前に、ショップに必要なものをすべて確認します。",
    blocks: [
      {
        type: "steps",
        items: [
          "「Wallet」ページで、Stripe が「Connected」と表示されている。",
          "ショップにテーマがある。「Themes」を開き、テーマを選んでショップにインストールします。これでショップが公開されます。",
          "コマンド付きで「Show in store」がオンの商品が、少なくとも1つある。",
          "プラグインが導入済みで、ショップIDと API キーが設定に入っており、/quickshop test が「Connected to the API successfully.」と応答する。",
          "ショップの「Settings」の「Connecting your server」に「Plugin connected」と表示されている。",
          "テスト配達を行う。バウチャーを1つ生成し、自分のユーザー名でショップのページから引き換えて、コマンドが実行されるのを確認します。費用はかからず、「Orders」には無料の注文として表示されます。",
        ],
      },
      {
        type: "p",
        text: "そのあと、ショップのページの「View」ボタンのリンク https://quickshop.kotelek.dev/shop/<ショップID> を共有しましょう。Discord などのリンクプレビューには、ロゴとショップ名が表示されます。",
      },
    ],
  },

  {
    section: "ショップ運営",
    slug: "shop-settings",
    title: "ショップ設定",
    summary: "Settings ページのすべてのオプションを説明します。",
    blocks: [
      {
        type: "p",
        text: "ショップを開いて「Settings」(または「Edit」)をクリックします。変更は画面下部のバーにまとめられます。「Save changes」(または Ctrl+S / Cmd+S)で保存、「Discard」で破棄します。未保存の変更があるままページを離れようとすると、確認が表示されます。",
      },
      {
        type: "table",
        columns: ["オプション", "内容", "制限"],
        rows: [
          ["「Shop name」", "ショップのヘッダーとリンクプレビューに表示されます。", `${MAX_SHOP_NAME}文字まで。`],
          ["「Logo」", "ショップのヘッダーとリンクプレビューに表示されます。", "PNG、JPG、WEBP、GIF。2 MB まで。"],
          ["「Currency」", "プレイヤーが支払う通貨です。新しい通貨を保存すると、すべての商品の価格が換算されます。詳しくは下記をご覧ください。", `対応する${CURRENCIES.length}通貨のうち1つ。`],
          [
            "「Store language」",
            "プレイヤーに表示されるショップ、カート、Stripe の支払いページの言語です。商品名と説明は、あなたが書いたままになります。",
            `対応する${LOCALES.length}言語のうち1つ。`,
          ],
          [
            "「Network address」",
            "プレイヤーが接続する公開アドレスです(例: play.example.net)。設定すると、ショップにライブのプレイヤー数と「IPをコピー」ボタンが表示されます。空にすると、どちらも非表示になります。",
            `${MAX_NETWORK_ADDRESS}文字まで。`,
          ],
        ],
      },
      { type: "heading", text: "通貨の変更" },
      {
        type: "p",
        text: "新しい通貨の保存には確認が必要です。保存すると、すべての商品の価格と元の価格(取り消し線で表示されるもの)が、その日のレートで換算され、補助単位(JPY は円単位)に丸められます。プレイヤーには新しい価格がすぐに表示されます。過去の注文は元の通貨のままです。割合で指定したプロモコードは変更不要です。選択肢の価格、固定のセール価格、定額割引のコード、最低購入額は数字がそのまま残るので、自分で更新してください。",
      },
      {
        type: "note",
        text: "その日のレートを取得できない場合は、何も保存されず、ダッシュボードに「Today's exchange rate could not be loaded, so nothing was changed.」と表示されます。数分後にもう一度お試しください。",
      },
      { type: "heading", text: "テーマ" },
      {
        type: "p",
        text: "「Theme」パネルには、インストール済みのテーマが表示されます。テーマに複数のカラーパレットがある場合、オーナーはここでパレットを切り替えられ、ショップには新しい色がすぐに反映されます。「Change theme」はテーマストアを開き、「Customize look」はショップの Look ページを開きます。「[テーマ](#themes)」と「[Look](#look)」をご覧ください。",
      },
      { type: "heading", text: "サーバーの接続" },
      {
        type: "p",
        text: "このセクションでは、プラグインの設定を順に案内します。「Create a key for this shop」、「Copy ID」、2つの値をプラグインの設定に貼り付ける手順、/quickshop test コマンドです。下のステータスは、プラグインが quickshop に接続すると変わります。「[プラグインの導入](#install-plugin)」をご覧ください。",
      },
      { type: "heading", text: "ショップの削除" },
      {
        type: "p",
        text: "「Danger zone」はオーナーだけに表示されます。「Delete shop」は、ショップを、商品、サーバーモード、プロモコード、バウチャー、注文、アップロードした画像とともに完全に削除します。注文履歴を残したい場合は、先に「Account」ページの「Request your data」を使ってください。次のいずれかに当てはまる場合、削除は拒否されます。",
      },
      {
        type: "list",
        items: [
          "注文に Stripe の異議申し立てが開いている。Stripe が終了するまでお待ちください。",
          "直近120日以内の注文(有料・無料を問わず)に、配達も返金もされていないものがある。先に配達するか、配達済みにするか、返金してください。",
          "このショップの Stripe の支払いが未完了、または銀行振込などの遅延型の支払いを待っている。支払われるか期限切れになるまでお待ちください(支払いは約30分で期限切れになります)。",
        ],
      },
    ],
  },
  {
    section: "ショップ運営",
    slug: "currencies-languages",
    title: "通貨と言語",
    summary: "プレイヤーが支払う通貨と、読む言語を設定します。",
    blocks: [
      { type: "heading", text: "通貨" },
      {
        type: "p",
        text: `ショップの通貨は1つです。${CURRENCY_LIST}。プレイヤーは常にこの通貨で支払います。ショップに通貨の切り替えはありません。あなたの入金通貨と異なる場合は、Stripe が換算します。`,
      },
      {
        type: "p",
        text: "プロモコード適用後の有料注文は、その通貨の Stripe の最低額以上である必要があります。合計が最低額に満たない間は、カートに最低額が表示され、支払い時には金額つきで「最低注文金額は...です」と応答されます。無料の注文(100% のコードまたはバウチャー)には最低額がありません。商品1つの価格は、表の範囲に収まる必要があります。",
      },
      {
        type: "table",
        columns: ["通貨", "最小の有料注文", "商品1つの価格"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY には小数がないため、価格は円単位です。",
          "Stripe の入金が別の通貨の場合、Stripe が合計を換算し、その通貨の最低額も満たす必要があります(たとえば 2.00 PLN や 15.00 CZK)。小さすぎる合計には「この注文は、このショップが受け付けられる最低支払額を下回っています。商品を追加してください。」と表示されます。入金通貨で価格を設定すると、これを避けられます。",
        ],
      },
      { type: "heading", text: "言語" },
      { type: "p", text: `ショップは「Settings」で設定した言語で表示されます。選べる言語は、${LANGUAGE_LIST}です。プレイヤー側では変更できません。` },
      {
        type: "p",
        text: "翻訳されるのは、ボタン、カート、メッセージとエラー、Stripe の支払いページです(ウクライナ語では、Stripe が自動で言語を選びます)。翻訳されないのは、あなたが自分で入力するすべての内容(ショップ名、商品、サーバーモード、MOTD)、確認メール、リンクプレビューです。法的文書は英語とポーランド語で用意されており、ほかの言語では英語版にリンクします。",
      },
    ],
  },
  {
    section: "ショップ運営",
    slug: "team",
    title: "ショップにメンバーを招待する",
    summary: "ログイン情報を共有せずに、仲間にショップを管理してもらえます。",
    blocks: [
      {
        type: "p",
        text: `ショップを開いて「Team」(ショップのメニューまたは「Manage」グリッド)をクリックすると、運営を手伝ってくれる人を招待できます。招待には、メールアドレス、または Discord のユーザー名を使います。ユーザー名は、ログインに使う @ 付きの名前で、表示名ではありません。チームの枠はショップオーナーのプランで決まります。Free ではなし、Pro ではショップごとに最大${PRO_LIMITS.teamMembers}人、Network では${NETWORK_LIMITS.teamMembers}人で、保留中の招待も含みます。小さいプランに移っても、すでにチームにいる人はそのまま残ります。`,
      },
      {
        type: "steps",
        items: [
          "ショップを開き、「Team」を開きます。",
          "メールアドレスまたは Discord のユーザー名を入力し、「Invite」をクリックします。",
          "招待された人にリンク付きのメールが届きます。メールを送れるアドレスがない場合は、リンクがクリップボードにコピーされるので、ご自身で送ってください。「Pending invitations」には、コピーボタン付きで各リンクが表示されます。",
          "その人が Discord でログインして招待を承諾すると、その人のダッシュボードに「Shared with you」の表示つきでショップが現れます。",
        ],
      },
      {
        type: "p",
        text: "招待は、指定した本人にだけ使えます。メールでの招待は、そのメールアドレスを持つ Discord アカウント向け、ユーザー名での招待は、その Discord ユーザー名のアカウント向けです。有効期間は7日間で、使用または取り消しまで有効です。1時間に最大20件の招待を送れます。",
      },
      {
        type: "p",
        text: "Pro では、チームの全員が、商品、サーバーモード、プロモコード、バウチャー、MOTD、注文、返金など、ショップ全体を管理できます。Network では、メンバーごとにできることを決めるロールを割り当てます。たとえば、注文と配達は扱うけれど商品には触れないサポートスタッフです。チームメンバーが作成した API キーもこのショップで使えるため、その人は自分のサーバーでプラグインを動かせます。",
      },
      {
        type: "note",
        text: "ショップの削除、テーマ・パレット・Look の変更、注文を手動で配達済みにすること、メンバーの招待と削除ができるのは、オーナーであるあなただけです。あなたのプラン、ほかのショップ、Stripe の入金は、あなたのものです。「Team」ページでメンバーを削除すると、そのメンバーのアクセスは、このショップ用の API キーを含めて、すぐに終了します。チームメンバーが自分でショップから抜けることもできます。",
      },
      { type: "heading", text: "招待が拒否されたとき" },
      {
        type: "table",
        columns: ["メッセージ", "対処"],
        rows: [
          ["「This invitation was sent to ...」", "その人が別の Discord アカウントでログインしています。招待されたアカウントでログインし直してもらってください。"],
          ["「Sign out and sign in with Discord again ...」", "quickshop がその人の現在の Discord ユーザー名を読み取れませんでした。ログインし直すと更新されます。"],
          ["「More than one account matches this Discord username」", "メールアドレスでその人を招待してください。"],
          ["「This invitation is no longer valid」", "招待が期限切れ、使用済み、または取り消されています。新しい招待を送ってください。"],
        ],
      },
    ],
  },
  {
    section: "ショップ運営",
    slug: "motd",
    title: "今日のメッセージ(MOTD)",
    summary: "ショップの上部にお知らせやリンクを表示します。",
    blocks: [
      {
        type: "p",
        text: "ショップを開いて「MOTD」をクリックします。「Show on my store」をオンにして、必要な項目を入力し、保存します(Ctrl+S / Cmd+S)。プレビューで、パソコンとスマートフォンでの表示を確認できます。スイッチがオフのとき、またはすべての項目が空のときは、何も表示されません。",
      },
      {
        type: "table",
        columns: ["項目", "内容", "上限"],
        rows: [
          ["「Highlight」", "バナーに表示される短い1行です。トーンは「Info」、「Success」、「Warning」、「Danger」から選べます。", `${MOTD_LIMITS.highlight}文字`],
          ["「Title」", "1行の見出しです。", `${MOTD_LIMITS.title}文字`],
          [
            "「Message」",
            "本文です。**太字**、*斜体*、[ラベル](https://example.com)、改行が使えます。それ以外はそのままのテキストで表示されます。",
            `${MOTD_LIMITS.body}文字`,
          ],
          ["「Notice」", "メンテナンスの時間など、小さめの注記です。太字、斜体、リンクが使えます。", `${MOTD_LIMITS.notice}文字`],
          ["「Links」", "Discord や利用規約などへのボタンです。", `最大${MOTD_LIMITS.links}個、ラベルは${MOTD_LIMITS.linkLabel}文字まで`],
        ],
      },
      { type: "note", text: "使えるのは https:// のリンクだけで、アドレスにユーザー名やパスワードを含めることはできません。MOTD がページのどこに表示されるかは、テーマによって決まります。" },
    ],
  },

  {
    section: "販売",
    slug: "add-products",
    title: "商品を追加する",
    summary: "プレイヤーが購入できるアイテムを作成します。",
    blocks: [
      { type: "p", text: `ショップで「Products」を開き、「Add a product」をクリックします。商品には、名前、価格、そして通常はその商品を配達するコマンドが必要です。1つのショップに表示できる商品は、Free で最大${FREE_LIMITS.activeProductsPerShop}個、Pro で最大${PRO_LIMITS.activeProductsPerShop}個です。Network にプランの上限はありません。非表示の商品は数に含まれません。` },
      {
        type: "table",
        columns: ["項目", "内容", "制限"],
        rows: [
          ["「Name」", "プレイヤーに表示される名前です(例: 「VIPランク」)。", `必須。${PRODUCT_LIMITS.name}文字まで。`],
          ["「Description」", "ショップで名前の下に表示されます。改行は保持されます。", `任意。${PRODUCT_LIMITS.description}文字まで。`],
          ["「Product image」", "ショップのページで商品の横に表示されます。", "任意。PNG、JPG、WEBP、GIF。2 MB まで。"],
          [
            "「Server mode」",
            "ショップにサーバーモードがあるときに表示されます。注文は、そのモードのサーバーに送られます。デフォルトは「No specific mode, shows in All」です。",
            "「[サーバーモードとネットワーク](#server-modes)」をご覧ください。",
          ],
          ["「Commands」", "購入内容を配達するコンソールコマンドです。「[コマンドと変数](#commands)」をご覧ください。", `最大${PRODUCT_LIMITS.commands}個、合計${PRODUCT_LIMITS.action}文字まで。`],
          [
            "「Price」",
            "ショップの通貨での1個あたりの価格です。小数はピリオドで区切ります(例: 9.99)。JPY は円単位です。1個の価格が最小の有料注文より低い場合、フォームが警告します。",
            "最小単位から、お使いの通貨で約 100,000 米ドル相当まで。「[通貨と言語](#currencies-languages)」をご覧ください。",
          ],
          ["「Original price」", "セール時に、価格の横に取り消し線つきで表示されます。", "任意。価格より高い必要があります。"],
          [
            "「Limit per order」",
            "1回の注文で買える、この商品の最大数です。プレイヤーに1回だけ必要なランクなどには 1 を入力します。",
            `任意。1から${PRODUCT_LIMITS.maxPerOrder}まで。空欄なら64個まで買えます。`,
          ],
          ["「Show in store」", "オフにすると商品が非表示になります。プレイヤーは見ることも買うこともできませんが、その商品のバウチャーは引き続き使えます。", "デフォルトはオン。"],
        ],
      },
      { type: "p", text: "コマンドのない商品も販売できますが、配達してもサーバーでは何も起こりません。自分で手渡しするものにだけ使ってください。" },
      { type: "heading", text: "商品の管理" },
      {
        type: "list",
        items: [
          "「Products」ページには、各商品が、価格、セール価格、最初のコマンド、「Hidden」と「Max」(注文あたりの上限)のバッジとともに表示されます。検索では、名前またはコマンドで商品を探せます。",
          "「Edit」でフォームが開きます。フォーム上部の「Duplicate」は、項目が入力済みで名前に「 (copy)」が付いたコピーを開きます。コピーは、保存して初めて作成されます。",
          "価格の変更はすぐにショップに反映されます。すでにカートに入れているプレイヤーは、Stripe のページで新しい価格を支払います。",
          "商品を非表示にするか削除すると、すぐに販売から外れます。カートに入れていたプレイヤーには「販売が終了したため、カートから削除しました」と表示され、残りの商品は支払えます。",
          "商品を削除すると、その商品のバウチャーも削除されます。すでに入った注文は残り、未配達のものは購入時のコマンドのまま配達されます。",
        ],
      },
    ],
  },
  {
    section: "販売",
    slug: "import",
    title: "Tebex または CraftingStore からのインポート",
    summary: "カテゴリとパッケージを数分で移行します。",
    blocks: [
      {
        type: "p",
        text: "Tebex または CraftingStore から移行しますか。ショップの「Products」を開いて「Import」をクリックします。quickshop があなたのキーでカタログを読み取り、見つかったものを表示して、選んだパッケージを非表示の商品としてショップにコピーします。",
      },
      {
        type: "steps",
        items: [
          "Tebex か CraftingStore を選び、キーを貼り付けます。Tebex では、クリエイターパネルの「Developers」の「API keys」にある「Public token」です。CraftingStore では、パネルの「Servers」にある、いずれかのサーバーのトークンです。",
          "「Load packages」をクリックします。リストには、カテゴリごとにまとめて、各パッケージの名前、価格、説明、画像が表示され、quickshop がコピーできないものも併せて示されます。",
          "ほしいパッケージにチェックを入れ、「Import」をクリックします。すでにショップにある商品と同じ名前のパッケージは、最初はチェックが外れています。",
          "次のページに、各商品にまだ必要なことが表示されます。1つずつ開いて、コマンドを追加し、価格を確認して、「Show in store」をオンにしてください。",
        ],
      },
      { type: "heading", text: "コピーされるもの" },
      {
        type: "table",
        columns: ["元のショップ", "quickshop"],
        rows: [
          ["パッケージ名", `商品名になります。${PRODUCT_LIMITS.name}文字までです。`],
          ["価格", "同じ数値です。元のショップが別の通貨を使っていても換算されないため、確認してください。"],
          ["説明", `書式のないテキストになります(改行と箇条書きは保持されます)。${PRODUCT_LIMITS.description}文字までです。`],
          ["画像", "Tebex または CraftingStore が自社でホストしていて、2 MB までの PNG、JPG、WEBP、GIF の場合、quickshop にコピーされます。"],
          [
            "カテゴリ",
            "同じ名前(40文字まで)のサーバーモードになります。内部アドレスは付かないため、どのサーバーでも配達できます。サブカテゴリは「カテゴリ / サブカテゴリ」というモードになり、同じ名前のモードがすでにあればそれを再利用します。ショップには最大30個のモードを作れます。上限を超えた分の商品は、モードなしで入ります。モードなしでインポートするには、このオプションをオフにしてください。",
          ],
          ["数量オフ(Tebex)", "注文あたりの上限が 1 になります。"],
        ],
      },
      { type: "heading", text: "手動で補うもの" },
      {
        type: "list",
        items: [
          "コマンド。Tebex も CraftingStore も、パッケージのコマンドをほかのアプリには公開しないため、どの商品もコマンドなしで入ってきます。「[コマンドと変数](#commands)」をご覧ください。購入者のユーザー名は {player} です。",
          "サブスクリプション。quickshop は1回限りの購入を販売するため、Tebex のサブスクリプション専用パッケージはインポートされません。両方の方式で販売されているパッケージは、1回限りの購入として入ってきます。",
          "無料のパッケージ、価格のないパッケージ、ショップで扱える範囲外の価格はインポートされません。無料のアイテムは、バウチャーまたは 100% のプロモコードで配ってください。",
          "オプション、変数、プレイヤーごとの上限、セール、割引はコピーされません。",
          "ほかの場所でホストされている画像はコピーされません。商品フォームでアップロードしてください。",
          "Tebex がほかのアプリに公開しない、動的カテゴリのパッケージ。",
        ],
      },
      {
        type: "note",
        text: `キーは、このインポートにだけ使われます。quickshop はキーを保存もログ記録もせず、元のショップには何も変更を加えません。インポートされた商品は、「Show in store」をオンにするまで非表示なので、プレイヤーにコマンドのない商品が見えることはありません。1回のインポートで最大${MAX_IMPORT_PACKAGES}パッケージまでです。`,
      },
    ],
  },
  {
    section: "販売",
    slug: "commands",
    title: "コマンドと変数",
    summary: "注文の配達時にサーバーで実行される内容です。",
    blocks: [
      {
        type: "p",
        text: `商品には、最大${PRODUCT_LIMITS.commands}個のコンソールコマンドを設定できます。コマンドは上から順に、購入した個数ごとに1回ずつ、サーバーのコンソールで実行されます。たとえばクレートキー3個のカートなら、キーのコマンドが3回実行されます。先頭のスラッシュは付けないでください。エディタが印を付けて、削除を提案します。`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "変数" },
      { type: "p", text: "コマンドに { を入力するか、「Variables」を開くと、変数を挿入できます。各コマンドの下に、サンプルの値で実行した場合の結果がエディタに表示されます。" },
      {
        type: "table",
        columns: ["変数", "置き換えられる内容", "例"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_JA[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} は、サーバー上のプラグインが埋め込みます。{{player}} と %player% も使えます。ほかの変数は、注文が作られるときに quickshop が埋め込むため、どのプラグインのバージョンでも動きます。{price} は小数点以下2桁です(JPY は0桁)。中括弧で囲んだそれ以外の文字列は、入力したとおりに送られ、エディタがその旨を警告します。",
      },
      { type: "heading", text: "プリセット" },
      {
        type: "p",
        text: "プリセット(「Presets」)は、ふだん変更する部分が選択された状態で、できあがったコマンドを挿入するので、そのまま入力を始められます。横に表示されているプラグインがサーバーに入っている必要があります。名前はダッシュボードと同じです。",
      },
      {
        type: "table",
        columns: ["プリセット", "プラグイン", "コマンド"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "エディタのショートカット" },
      {
        type: "list",
        items: [
          "Enter で下に新しいコマンドを追加し、カーソル位置で行を分割します。空のコマンドで Backspace を押すと、そのコマンドが削除されます。",
          "Alt+上矢印と Alt+下矢印でコマンドを移動できます。矢印ボタンでも同じ操作ができます。",
          "複数行を貼り付けると、1行につき1つのコマンドが作られます。",
          "Ctrl+Enter または Cmd+Enter で商品を保存します。",
          "タブなどの制御文字は取り除かれます。",
        ],
      },
      { type: "note", text: "コマンドは、注文が作られた時点で各注文にコピーされます。あとから商品を編集しても、すでに配達待ちの注文は変わりません。" },
    ],
  },
  {
    section: "販売",
    slug: "promo-codes",
    title: "プロモコード",
    summary: "コードで割引を提供します。",
    blocks: [
      { type: "p", text: "ショップで「Promo codes」を開きます。「Code」、「Discount %」、必要に応じて「Max uses」を入力し、コードを作成します。ショップですぐに使えるようになります。" },
      {
        type: "table",
        columns: ["項目", "ルール"],
        rows: [
          ["「Code」", `${MAX_CODE_LENGTH}文字まで。空白は不可で、ショップ内で重複できません。大文字で保存され、プレイヤーは大文字小文字を問わず入力できます。`],
          ["「Discount %」", "1から100までの整数です。"],
          ["「Max uses」", `空欄なら無制限です。そうでなければ1から${MAX_USES}までです。使用回数は、そのコードでの支払いが始まった時点でカウントされ、その支払いが未払いのまま期限切れになると戻ります。`],
        ],
      },
      {
        type: "p",
        text: "各コードには、「Active」または「Used up」のステータスと、使用状況のバーが表示されます。「Edit」で割引と使用回数の上限を変更できます。削除すると、コードはすぐに無効になります。コードには終了日を設定できます。設定しない場合は、キャンペーンが終わったらコードを削除してください。",
      },
      { type: "heading", text: "支払い時の動作" },
      {
        type: "list",
        items: [
          "プレイヤーは、カートの「プロモコード (任意)」欄にコードを入力します。割引は Stripe の支払いページに表示されます。",
          "割引率は、カート内のすべての商品にかかり、1個ごとに丸められます。Pro と Network では、定額を割り引くコードや、一部の商品やカテゴリーだけに使えるコードも作れます。",
          "100% のコードを使うと、注文は無料になります。Stripe を通さず、最低額もなく、すぐに配達に回されます。",
          "それ以外の場合は、割引後の合計が、お使いの通貨の最小の有料注文に達している必要があります。",
        ],
      },
      { type: "heading", text: "使用回数に上限があるコード" },
      {
        type: "p",
        text: "プレイヤーがコードを使った支払いを始めると、その人のために使用回数が1回分、約30分間確保されます。そのため、コードが上限を超えて使われることはありません。放棄された支払いは、Stripe が期限切れにした時点で、使用回数が戻ります。上限つきのコードでは、ネットワークアドレスで識別される購入者1人が、30分ごとに1回、そのコードでの支払いを始められます(使用回数が20回以上のコードでは2回)。支払いが済んだかどうかは問いません。次の試行には「このコードを使った購入手続きがすでに開いています。それを完了するか、しばらくしてからもう一度お試しください。」と表示されます。使用回数に上限のあるコードの支払いでは、その場で確定する支払い方法だけが提示され、確定まで数日かかる銀行振込やバウチャー払いは使えません。",
      },
      { type: "note", text: "このため、使用回数1回のコードは、誰かが Stripe のページを開いたまま支払わずにいる間、最大30分間、使用済みのように見えることがあります。" },
    ],
  },
  {
    section: "販売",
    slug: "vouchers",
    title: "バウチャー",
    summary: "商品を無料で受け取れる、1回限りのコードです。",
    blocks: [
      { type: "p", text: "バウチャーは、商品を1個無料で受け取れる、1回限りのコードです。コンテスト、イベント、プレイヤーのサポートに便利です。" },
      {
        type: "steps",
        items: [
          "ショップで「Vouchers」を開きます。ショップに商品が少なくとも1つ必要です。",
          "「Product」と「How many」(1回に最大50個)を選び、「Generate」をクリックします。",
          "コード、または新しいコードをまとめてコピーして配ります。コードは VCH-1A2B3C4D5E6F のような形式です。",
        ],
      },
      {
        type: "p",
        text: "プレイヤーは、ショップのページで引き換えます。「バウチャーを引き換える」を開き、コードとゲーム内のユーザー名を入力します。支払いは不要です。quickshop が無料の注文を記録し、プラグインが他の注文と同じように配達して、商品のコマンドを1回実行します。",
      },
      {
        type: "list",
        items: [
          "各コードは1回だけ使えます。リストには「Ready」または「Redeemed」と、使った人が表示されます。「All」、「Not redeemed」、「Redeemed」で絞り込めます。",
          "バウチャーは非表示の商品でも使えるので、景品をショップに並べずに用意できます。",
          "バウチャーを削除すると、すぐに無効になります。商品を削除すると、その商品のバウチャーも削除されます。",
          "バウチャーを引き換えるには、ショップが公開されている(テーマが必要)必要があります。",
        ],
      },
    ],
  },
  {
    section: "販売",
    slug: "storefront",
    title: "あなたのショップのページ",
    summary: "プレイヤーがショップで目にするものと、できること。",
    blocks: [
      {
        type: "p",
        text: `ショップは /shop/<ショップID> で公開されます${DOMAINS ? "。独自ドメインでも公開できます(「[独自ドメイン](#custom-domain)」をご覧ください)" : ""}。レイアウトはテーマによって決まります。構成要素は、キャッチフレーズ、プレイヤー数つきのサーバーアドレス、MOTD、商品(サーバーモードを使っている場合はモード別のナビゲーション付き)、トップ購入者です。`,
      },
      { type: "heading", text: "購入の流れ" },
      {
        type: "steps",
        items: [
          "プレイヤーが商品をカートに追加します。+ ボタンは、その商品の注文あたりの上限で止まります。",
          "カートで、ゲーム内のユーザー名と、持っていればプロモコードを入力し、「購入手続きへ」をクリックします。",
          "Stripe の支払いページで、ショップの言語と通貨のまま、Stripe が提示する[支払い方法](#payment-methods)で支払います。",
          "ショップに戻ると、「購入手続きが完了しました。お支払いの確認後、アイテムがゲーム内に届きます。」と表示されます。注文は、プレイヤーがタブを閉じても、Stripe が支払いを確認した時点で記録されます。quickshop は購入者に、確認メールと Stripe の領収書へのリンクを送ります(「Invoices for buyers」がオンなら、請求書へのリンクも含まれます)。",
          "プラグインがサーバーで購入内容を配達します。通常は数秒です。「[配達の仕組み](#delivery)」をご覧ください。",
        ],
      },
      {
        type: "list",
        items: [
          "ユーザー名は、Java Edition の名前と同じく、英字、数字、アンダースコアで3〜16文字です。ショップは、支払いまたはバウチャーの引き換えの前に、ショップの言語でこれを確認します。空白や先頭にピリオドがある Bedrock の名前は拒否されます。",
          "カートの合計が、お使いの通貨の最小の有料注文に満たない間は、支払いウィンドウでその旨が案内されます。",
          "1回の注文には、最大20種類の商品を、各64個まで入れられます。",
          "カートはプレイヤーのブラウザに保存されるので、ページを再読み込みしても残ります。",
          "サーバーモードを使っている場合、1つのカートにサーバーアドレスの異なるモードの商品を入れられます。注文はサーバーごとのパートに分けられ、各サーバーのプラグインは自分のパートだけを配達するので、すべてのバックエンドで serverInternalIp を設定してください。",
          "口座振替のように確定まで数日かかる支払いは、Stripe が確認した時点で配達されます。",
        ],
      },
      { type: "heading", text: "トップ購入者" },
      {
        type: "p",
        text: "「トップ購入者」セクションには、ショップで最も多く使った5人のプレイヤーが、スキンとショップ通貨での合計金額つきで表示されます。返金された注文や、ショップがすでに使っていない通貨で支払われた注文は含まれません。このセクションが表示されるかどうかは、テーマによって決まります。",
      },
      { type: "heading", text: "小さな表示" },
      {
        type: "p",
        text: "すべてのショップのフッターには、「quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.」という一文(Mojang が求める文言のまま、英語)と、利用規約、プライバシーポリシー、Cookie ポリシーへのリンクが表示されます。支払いボタンの横では、プレイヤーに、購入先がショップのオーナーであるあなたで、quickshop は支払いを処理していることが示されます。",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "販売",
    slug: "themes",
    title: "テーマ",
    summary: "ショップの見た目を変えます。",
    blocks: [
      {
        type: "p",
        text: "ダッシュボードのメニューで「Themes」を開くと、テーマストアを見られます。名前、作者、説明、タグで検索でき、「All」、「Free」、「Premium」、「In use」、タグで絞り込み、「Recommended」、「Name A to Z」、「Newest version」で並べ替えられます。",
      },
      {
        type: "p",
        text: "テーマを開くと、スクリーンショット、ライブプレビュー、並べて比較する機能(「Compare」)が表示されます。「Install on a shop」でショップを選び、テーマにカラーパレットがあればそれも選んで、確定します。ショップはすぐに変わります。商品、注文、設定はそのままです。",
      },
      {
        type: "list",
        items: [
          "最初のテーマをインストールすると、ショップがプレイヤーに公開されます。",
          "テーマのインストールやパレットの変更ができるのは、ショップのオーナーだけです。チームメンバーはプレビューを見られますが、インストールはできません。",
          `パレットは、同じレイアウトで色の組み合わせを変えたものです。テーマには、デフォルトのパレットと、追加で最大${MAX_PALETTES}個のパレットがあります。パレットは、ショップの「Settings」でいつでも切り替えられます。`,
          "「Retired」と表示されたテーマは、インストール済みのショップではそのまま動きますが、別のテーマに切り替えると、戻ることはできません。",
        ],
      },
      { type: "heading", text: "プレミアムテーマ" },
      {
        type: "p",
        text: "テーマストアで「Premium」と表示されているテーマ(現在は Forge、Nebula、Obsidian、Prism、Realm)は、ショップオーナーのアカウントで Pro または Network プランが(有料でも付与でも)有効なときに使えます。",
      },
      {
        type: "list",
        items: [
          "Free アカウントは、開いてライブプレビューを見たり比較したりできますが、インストールはできません。",
          "どのプランでも、プレミアムテーマを「Design your own」の出発点にすることはできず、そのようなテーマから始めた下書きを提出することもできません。",
          "Look は、プレミアムテーマでも、ほかのテーマと同じように使えます。",
          "オーナーの有料プランが終了すると、そのオーナーのショップはプレミアムテーマを保持しますが、オーナーが再び Pro または Network になるまでデフォルトの見た目で表示されます。",
          "付与された Pro または Network が終了した場合も同じです。",
        ],
      },
      { type: "note", text: "作者がテーマを削除した場合も、ショップはデフォルトの見た目で動き続けます。別のテーマは、いつでもインストールできます。" },
    ],
  },
  {
    section: "販売",
    slug: "look",
    title: "Look",
    summary: "どのテーマの上でも、ショップを自分好みに仕上げます。",
    blocks: [
      {
        type: "p",
        text: "ショップのメニューの「Look」、またはショップの「Settings」の「Customize look」を開きます。Look は、自分でテーマを作らなくても、テーマの上にこの1つのショップだけの変更を重ねます。どのテーマ(プレミアムを含む)でも、どのプランでも使えます。変更できるのはショップのオーナーだけで、チームメンバーは閲覧のみです。",
      },
      {
        type: "list",
        items: [
          "「Colors」: テーマのパレットと、独自のアクセントカラー、ハイライトカラーです。アクセントカラーには、ページ上での読みやすさが表示されます。",
          "「Typography」: 本文と見出しのフォントです。",
          "「Header」: ヘッダーのスタイル、固定ヘッダー、ヒーローのスタイルです。",
          "「Products」: レイアウト、列数、カードのスタイル、商品カード、価格バッジです。",
          "「Navigation and buttons」: カテゴリのナビゲーション、ボタンのスタイルと形です。",
          "「Sections」: ショップのセクションの順序です。",
          "「Footer and motion」: フッターのスタイルと、表示アニメーションです。",
        ],
      },
      {
        type: "p",
        text: "設定の横のプレビューは、あなたの商品が並ぶ本物のショップで、パソコンまたはスマートフォンの表示で確認できます。変更はそこにすぐ反映されますが、プレイヤーに表示されるのは、「Save」(Ctrl+S)をクリックしたあとです。設定の「Theme default」でテーマの値に戻り、「Reset all」ですべての変更が消えます。未保存の変更があるままページを離れようとすると、確認が表示されます。",
      },
      { type: "note", text: "Look は、パレットを切り替えても、テーマを更新しても、そのまま残ります。ショップが現在使っているテーマに対するものなので、テーマを変えたあとは、もう一度 Look を確認してください。" },
    ],
  },
  {
    section: "販売",
    slug: "theme-editor",
    title: "自分だけのテーマをデザインする",
    summary: "テーマを作り、テーマストアに提出します。",
    blocks: [
      {
        type: "p",
        text: "テーマストアで「Design your own」をクリックします。下書きはあなただけに表示され、公開中のショップを変更することはありません。最大20個まで持てます。「Blank」から、または無料のテーマから始められます。プレミアムテーマは、どのプランでも出発点にできず、そのようなテーマから始めた下書きを提出することもできません。",
      },
      {
        type: "p",
        text: "エディタは、すべてのオプションをまとめています。「Details」(名前、スラッグ、説明、バージョン、タグ)、「Colors」、「Palettes」、「Typography」、「Layout」(ヘッダー、ヒーロー、商品のレイアウトと列、セクションの順序)、「Components」(ボタン、入力欄、カード、角丸、動き)、「Responsive」、「Custom CSS」です。横のプレビューは、サンプルの商品を、パソコン、タブレット、スマートフォンの幅で表示します。変更は自動で保存され、Ctrl+S / Cmd+S ならすぐに保存されます。「Reset to base」で、下書きの元になったテーマに戻ります。",
      },
      { type: "heading", text: "カスタム CSS のルール" },
      {
        type: "list",
        items: [
          "セレクタはすべて .qs-store で始め、ショップ自身のクラスを使います。id、*、!important は使えません。",
          "url()、@import、@font-face、position の fixed や sticky、引用符つきの content、そのほかファイルを読み込むものは使えません。",
          "使える @ ルールは @media だけで、1つのルールにつき最大4つのクエリまでです。@ ルールを入れ子にすることはできません。",
          "CSS は 64 KB までです。エラーは、直し方とともにエディタの下に表示されます。",
        ],
      },
      { type: "heading", text: "テーマストアに載せるには" },
      {
        type: "p",
        text: "下書きを直接ショップにインストールすることはできません。GitHub を接続し(「Connect GitHub」)、「Submit for review」を押すと、quickshop があなたの GitHub 名義で、公開リポジトリ quickshop-themes にプルリクエストを作成します。テーマは「Submitted」、「In review」、「Approved」、「Published」の順に進みます。却下された場合はメモが付き、下書きが再び編集できるようになります。公開されると、無料テーマとしてストアに載り、あなたを含め誰でもインストールできます。「My submissions」の「Refresh status」でプルリクエストの状態を確認できます。GitHub でプルリクエストを閉じると、提出が取り下げられます。",
      },
      {
        type: "p",
        text: "テーマを取り下げるには、下書きから削除するか、「My submissions」の「Request deletion」を使います。公開済みのテーマは、すぐにテーマストアから消え、管理者の確認後に削除されます。そのテーマを使っているショップは、デフォルトの見た目に戻ります。",
      },
    ],
  },

  {
    section: "プラグイン",
    slug: "platforms",
    title: "対応プラットフォーム",
    summary: "プラグインが動くサーバー、プロキシ、バージョンです。",
    blocks: [
      {
        type: "p",
        text: "1つのプラグイン JAR ファイルで、対応するすべてのプラットフォームに対応します。Java 8 向けにビルドされているので、古いサーバーでも新しいサーバーでも読み込めます。Java 17 が必要なのは Velocity 向けの部分だけです。対応しているのは Minecraft Java Edition のみです。",
      },
      {
        type: "table",
        columns: ["プラットフォーム", "バージョン", "導入する場所"],
        rows: [
          ["Spigot、Paper、およびそのフォーク", "Minecraft 1.8.8 以降", "注文を配達する各サーバー。"],
          ["Folia", "1.20.1 以降", "注文を配達する各サーバー。プラグインが Folia を自動で検出し、そのスケジューラを使います。"],
          ["Velocity", "Velocity API 3.4 向けにビルド、Java 17", "任意。プロキシに導入します。コマンドがプロキシのコマンドである商品向けです。バックエンドサーバーにも引き続きプラグインが必要です。"],
          ["BungeeCord と Waterfall", "プロキシ用のプラグインはなし", "プロキシには導入しません。各バックエンドサーバーに導入してください。"],
        ],
      },
      {
        type: "p",
        text: "ショップで受け付けるのは、Java Edition のユーザー名だけです。英字、数字、アンダースコアで3〜16文字です。Bedrock のプレイヤーに多い、空白を含む名前や先頭にピリオドがある名前は拒否されます。",
      },
      { type: "heading", text: "BungeeCord と Waterfall のネットワーク" },
      {
        type: "steps",
        items: [
          "プロキシはそのままにしてください。BungeeCord 用や Waterfall 用のプラグインのバージョンはありません。",
          "注文を配達させたい各バックエンドサーバーの plugins フォルダに同じ JAR ファイルを入れ、どのサーバーでも同じ shopId と API キーを使います。",
          "ショップで、各バックエンドごとにサーバーモードを追加し、その内部アドレスを設定します。各バックエンドの serverInternalIp には、同じアドレスを設定してください。",
          "各商品にモードを割り当てると、各注文がそれぞれのバックエンドで実行されます。「[サーバーモードとネットワーク](#server-modes)」をご覧ください。",
        ],
      },
      {
        type: "note",
        text: "コマンドは、必ずバックエンドサーバーのコンソールで実行されます。ネットワーク内のすべてのサーバーに特典を付けるには、バックエンドから動くコマンドが必要です。たとえば、バックエンド間で LuckPerms がデータを共有している場合の LuckPerms のコマンドです。",
      },
      { type: "heading", text: "Velocity のネットワーク" },
      {
        type: "p",
        text: "上記のとおり、各バックエンドにプラグインを導入します。コマンドがプロキシのコマンドである商品向けに、同じ JAR を Velocity プロキシにも入れ、プロキシ専用のモードを割り当てることもできます。「[プラグインの導入](#install-plugin)」をご覧ください。",
      },
    ],
  },
  {
    section: "プラグイン",
    slug: "install-plugin",
    title: "プラグインの導入",
    summary: "サーバーを quickshop に接続します。",
    blocks: [
      {
        type: "p",
        text: "プラグインはあなたのサーバーで動き、定期的に quickshop に支払い済みの注文を問い合わせて、そのコマンドを実行します。1つの JAR で、Minecraft 1.8.8 以降の Spigot、Paper とそのフォーク、1.20.1 以降の Folia、Velocity プロキシ(Velocity API 3.4 向けにビルド、Java 17)に対応します。BungeeCord と Waterfall では、プロキシではなくバックエンドサーバーに導入してください(「[対応プラットフォーム](#platforms)」をご覧ください)。ダウンロードは、ショップのページの「Download」ボタン、または GitHub のプラグインのリリースから行えます。",
      },
      {
        type: "steps",
        items: [
          "JAR ファイルをサーバーの plugins フォルダに入れ、一度サーバーを起動して plugins/quickshop/config.yml を作らせます。",
          "API キーを作成します。ショップの「Settings」ページの「Create a key for this shop」(そのショップだけで使えます)、または「Account」ページの「New credential」(あなたが所有または運営を手伝うすべてのショップで使えます)です。キーは一度しか表示されないので、すぐにコピーしてください。",
          "同じ「Settings」ページの「Copy ID」ボタンで、ショップIDをコピーします。",
          "どちらも config.yml に shopId と apiKey として貼り付けます。",
          "/quickshop reload を実行するか、サーバーを再起動します。",
          "/quickshop test を実行します。「Connected to the API successfully.」と返れば完了です。",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<コピーしたキー>'" },
      {
        type: "p",
        text: "/quickshop test には権限 quickshop.test が必要で、オペレーターにはデフォルトで付与されています。コンソールからも実行できます。「Couldn't connect. Check your shopId and apiKey.」は、quickshop がその組み合わせを拒否したことを意味します。キーが間違っているか削除されている、ショップIDの入力ミス、キーが別のショップのものである、のいずれかです。quickshop 側がエラーを返したときも同じメッセージが出るので、両方が正しい場合は、少し待ってからもう一度お試しください。1つのショップで1分間に20回を超えてテストすると、待つべき時間とともに「quickshop is rate limiting this shop right now.」と表示されます。",
      },
      {
        type: "p",
        text: "「Settings」と「Account」ページには、プラグインが最後に quickshop に接続した時刻が表示されます。「Plugin connected, last seen ...」、「Last contact ...」(1日以上前なので、サーバーはおそらく停止中です)、「No plugin has connected yet」のいずれかです。「Never used」と表示されたキーは、一度も quickshop に届いていません。",
      },
      {
        type: "note",
        text: "API キーは秘密にしてください。quickshop が保存するのはキーのフィンガープリントだけなので、完全なキーが見られるのは一度だけです。失くした場合は、「Account」ページで削除して、新しく作成してください。",
      },
      { type: "heading", text: "Velocity プロキシへの導入" },
      {
        type: "p",
        text: "同じ JAR は、プロキシでも動きます。コマンドがプロキシのコマンドである商品向けです。たとえば、Velocity 上の LuckPerms 向けの lpv user {player} parent add vip です。バックエンドサーバーは、それぞれの plugins フォルダに入れた JAR で、引き続き自分の注文を配達します。",
      },
      {
        type: "steps",
        items: [
          "JAR ファイルをプロキシの plugins フォルダに入れ、一度プロキシを起動して plugins/quickshop/config.yml を作らせます。",
          "shopId と apiKey を同じように設定します。プロキシはバックエンドと同じキーを使えます。",
          "/quickshopv reload を実行し、続けて /quickshopv test を実行します。",
        ],
      },
      { type: "p", text: "プロキシは、各コマンドを自分のコンソールで実行します。バックエンドも注文を配達する場合は、プロキシに専用のサーバーモードを割り当ててください。「[サーバーモードとネットワーク](#server-modes)」をご覧ください。" },
      {
        type: "note",
        text: "Folia では追加の設定は不要です。プラグインが Folia を自動で検出し、そのリージョンスケジューラを使います。Folia はコンソールコマンドをすべてグローバルリージョンで実行するので、プレイヤーに作用する商品のコマンドは、Folia に対応している必要があります。",
      },
    ],
  },
  {
    section: "プラグイン",
    slug: "plugin-config",
    title: "プラグインの設定",
    summary: "config.yml のすべてのオプションとコマンドです。",
    blocks: [
      {
        type: "p",
        text: "設定は plugins/quickshop/config.yml にあります。キーが足りない場合や誤って入力された場合は、起動時と /quickshop reload のときにデフォルト値に戻り、reload では新しい確認間隔もすぐに適用されます。Velocity ではプラグインが config.yml を上書きすることがないので、コメントはそのまま残ります。足りない、または誤ったキーは、起動時と /quickshopv reload のときにログに記録され、プラグインはデフォルト値を使います。",
      },
      {
        type: "table",
        columns: ["キー", "内容", "デフォルト"],
        rows: [
          ["shopId", "このサーバーが注文を配達するショップです。ショップの「Settings」からコピーしてください。", "空"],
          ["apiKey", "このショップの API キーです。どちらかが空の間は、プラグインは何も問い合わせません。", "空"],
          [
            "serverInternalIp",
            "ネットワーク専用です。このサーバーのモードの内部アドレスで、モードと完全に同じ文字列(例: 10.0.0.5:25565)にします。注文を配達する Velocity プロキシでは proxy にします。単一のサーバーでは空のままにしてください。",
            "空",
          ],
          ["checkIntervalSeconds", "新しい注文を確認する間隔(秒)です。", "5、最小 3"],
          [
            "deliverToOfflinePlayers",
            "true は、購入者がオフラインでも配達します。false は、購入者がオンラインになるまで注文を保留します。Spigot、Paper、Folia ではそのサーバー上で、Velocity ではネットワーク内のどのサーバーでも対象です。「[配達の仕組み](#delivery)」をご覧ください。",
            "true",
          ],
          ["broadcastBoughtMessage", "true は購入を全員に知らせます(Velocity ではネットワーク内の全プレイヤー)。false は購入者だけに伝え、オフラインなら誰にも伝えません。", "true"],
          ["boughtMessage", "購入時に送られる行です。%player% は購入者、%item% は商品です。空のリストにすると何も送られません。", "4行のメッセージ"],
          ["debug", "サーバーのログにより詳しい情報を出します。", "false"],
          ["update-check.enabled", "GitHub で新しいリリースを確認します。結果はコンソールにのみ出力されます。", "true"],
          ["update-check.interval-hours", "確認の間隔(時間)です。0 にすると起動時にだけ確認します。", "24、1から720の範囲"],
          ["update-check.download", "さらに、新しい JAR を plugins/quickshop/updates/ にダウンロードして検証します。入れ替えは手動で行います。", "false"],
        ],
      },
      { type: "heading", text: "コマンド" },
      {
        type: "table",
        columns: ["コマンド", "内容", "権限"],
        rows: [
          ["/quickshop help", "コマンドを一覧表示します。/qs は /quickshop の短縮エイリアスです。", "なし"],
          ["/quickshop test", "shopId と apiKey が有効な組み合わせかを確認します。", "quickshop.test(オペレーター)"],
          ["/quickshop reload", "config.yml を再読み込みします。", "quickshop.reload(オペレーター)"],
          ["/quickshopv help, test, reload", "Velocity プロキシでの同じコマンドです。バックエンドの /quickshop と重ならないよう別名になっています。/qsv は短縮エイリアスです。", "同じ権限"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin は両方の権限を含みます。Velocity にはオペレーターがいないため、LuckPerms などの権限プラグインで付与してください。プロキシのコンソールは、常にこれらのコマンドを実行できます。プラグインは常に https://quickshop.kotelek.dev に接続します。設定できるアドレスはありません。古い apiBaseUrl キーは無視され、Spigot、Paper、Folia では設定から取り除かれます。",
      },
      { type: "heading", text: "アップデート" },
      {
        type: "p",
        text: "update-check.enabled がオンの間、プラグインは GitHub に quickshop プラグインの最新リリース(プレリリースを除く)を問い合わせ、新しいものがあるときにコンソールへ表示するだけです。自動では何も変わりません。",
      },
      {
        type: "p",
        text: "update-check.download: true にすると、プラグインは新しい JAR を plugins/quickshop/updates/ にもダウンロードし、検証します。検証内容は、GitHub がリリースに公開しているチェックサムとの SHA-256 の照合(リリースにない場合はスキップ)、サイズ、本物のプラグインファイルかどうかです。動作中の JAR が置き換えられることはありません。アップデートするには、サーバーを停止し、plugins フォルダの JAR を入れ替えて、サーバーを再び起動してください。",
      },
    ],
  },
  {
    section: "プラグイン",
    slug: "delivery",
    title: "配達の仕組み",
    summary: "購入後に何が起こるかを説明します。",
    blocks: [
      {
        type: "p",
        text: "Stripe が支払いを確認すると、quickshop は注文を、そのコマンドとともに記録します。数秒ごと(checkIntervalSeconds)に、プラグインは未配達の注文を問い合わせ、それぞれを受け取り(quickshop はすぐにその注文を配達済みとして記録するため、ほかのサーバーが取ることはありません)、コンソールでコマンドを実行します。支払い済みの注文は、通常、数秒でゲーム内に届きます。",
      },
      {
        type: "list",
        items: [
          "購入時にサーバーが停止していた場合: 注文は quickshop で待機し、次にプラグインが問い合わせたときに配達されます。",
          "購入者がオフラインの場合: デフォルトでは、それでも配達されます。下の「購入者がオフラインのとき」をご覧ください。",
          "各商品のすべてのコマンドは、購入した個数ごとに1回、順番に実行され、サーバーの1 tick あたり最大50コマンドです。失敗したコマンドはログに記録され、残りは実行されます。",
          "購入後、プラグインは boughtMessage を全員、または購入者だけに送ります。",
          "Velocity プロキシでは、注文はプロキシのコンソールで1件ずつ実行されます。30秒を超えるコマンドは、次の注文に進む前にログに記録されます。",
          "ユーザー名が有効な Minecraft の名前でない注文は、実行されず、未配達のまま残ります。ログには1回だけ記録されます。",
          "返金された注文は、配達されません。異議申し立てが開いている注文は、Stripe が終了するまで保留されます。",
        ],
      },
      { type: "heading", text: "購入者がオフラインのとき" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true(デフォルト設定)では、購入者がオンラインでなくてもコマンドが実行されます。give のようにゲーム内のプレイヤーを必要とするコマンドは、オフラインでは動かないため、LuckPerms のコマンドなど、オフラインのプレイヤーにも使えるコマンドを使ってください。",
          "false の場合、プラグインは受け取る前に確認します。オフラインの購入者の注文は、quickshop で「Waiting」のまま残り、次回以降の問い合わせで確認され、購入者がオンラインのときにプラグインがそれを見つけたときに配達されます。",
          "Spigot、Paper、Folia では、オンラインとは、そのサーバー上にいることを意味します。ネットワークでは、購入者が、その注文を配達するバックエンドにいる必要があります。Velocity プロキシでは、ネットワーク内のどのサーバーでもかまいません。",
          "この設定はサーバーごとに、各サーバーの config.yml で行い、そのサーバーが配達するすべての注文に適用されます。商品ごとには設定できません。",
          "受け取りからコマンドの実行までの間に購入者が退出した場合、ダッシュボードには「Delivered」と表示されていても、注文はプラグインの配達ジャーナルで待機し、購入者が戻ったときに実行されます。そのような注文が256件でジャーナルがいっぱいになると、最も古いものは、コンソールに警告を出して配達されます。",
        ],
      },
      { type: "heading", text: "受け取りは1回だけ" },
      {
        type: "p",
        text: "各受け取りにはトークンがあり、プラグインは問い合わせる前にそれを plugins/quickshop/delivery-journal.json に記録します。受け取りの応答が途中で失われた場合、プラグインは同じトークンで注文をもう一度受け取ります。注文の途中でサーバーが落ちた場合、プラグインは最後に記録されたコマンドから続けるため、クラッシュの瞬間に実行中だったコマンドは、もう一度実行されることがあります。受け取り後にジャーナルが失われた注文は、配達済みとして記録されたまま実行されません。そのため、plugins/quickshop は再起動後も残るディスクに置いてください。別のサーバー、またはトークンのない受け取りには、注文はすでに配達済みと応答されます。サーバーが動いている間は、ジャーナルを編集しないでください。",
      },
      {
        type: "note",
        text: "プラグインは、1ページあたり最大50件、最大512 KiB で注文を読み取ります。1ページに収まらない大きな注文は、コマンドなしで一覧に出力され、受け取られることはありません。そのコマンドを自分で実行してから、注文の「Mark as delivered」を使ってください。その後ろの注文は、通常どおり配達されます。",
      },
      { type: "p", text: "ダッシュボードの注文ページには、時刻つきの「Delivered」または「Not delivered」、注文の送り先のサーバー、注文に含まれる正確なコマンドが表示されます。" },
    ],
  },
  {
    section: "プラグイン",
    slug: "server-modes",
    title: "サーバーモードとネットワーク",
    summary: "BungeeCord、Waterfall、Velocity のネットワークで、注文の送り先を振り分けます。",
    blocks: [
      {
        type: "p",
        text: "BungeeCord、Waterfall、Velocity の背後に、SkyBlock や BedWars など複数のバックエンドサーバーがあるネットワークをお持ちですか。ショップで「Server modes」(ショップのメニューでは「Modes」)を開き、バックエンドごとに、ロゴ、「Mode name」、そのバックエンドの「Internal address」を入力してモードを追加します。",
      },
      {
        type: "steps",
        items: [
          "バックエンドサーバーごとに1つのモードを追加し、それぞれに内部アドレスを設定します(例: 10.0.0.5:25565)。",
          "各バックエンドサーバーに、同じ shopId でプラグインを導入します。",
          "各サーバーの設定で、serverInternalIp にそのサーバーのアドレスを設定します。モードと完全に一致する必要があります。文字列、大文字小文字、ポートまで同じです。",
          "各商品に「Server mode」を割り当てます。",
        ],
      },
      {
        type: "p",
        text: "各注文は、その商品のモードのアドレスに送られ、バックエンドは自分宛ての注文だけを実行します。ショップでは、プレイヤーがモードを選び、そのモードの商品が表示されます。商品のないモードは表示されません。1つのカートに複数のモードの商品を入れられます。その場合、注文はサーバーごとのパートに分けられます。",
      },
      {
        type: "p",
        text: "支払いの途中でモードが変わった場合、支払い済みの注文に複数のサーバー向けの商品が含まれることがあります。その場合、quickshop は注文を分割します。各サーバーは自分の商品のコマンドだけを、個別の配達として受け取り、すべての部分が配達されると、注文は「Delivered」になります。注文ページの「Deliveries」に各部分が一覧表示されます。これは、どのバージョンのプラグインでも動作します。",
      },
      { type: "heading", text: "Velocity プロキシへの配達" },
      {
        type: "p",
        text: "Velocity では、コマンドがプロキシのコマンドである商品(例: lpv user {player} parent add vip)向けに、プラグインをプロキシ自体で動かすこともできます。プロキシ用のモードを、内部アドレス(例: proxy)つきで追加し、プロキシの config.yml に serverInternalIp: 'proxy' を設定して、各商品にモードを割り当てます。そうしないと、プロキシがバックエンド宛ての注文を受け取ってしまい、give のようなコマンドがプロキシのコンソールにないという事態になります。",
      },
      {
        type: "p",
        text: "プロキシは、自分のモードの注文と、モードなしの注文だけを実行します。購入者は、ネットワーク内のどのサーバーにいてもオンラインとみなされます。バックエンドは、上記のとおり、それぞれのモードのままです。",
      },
      { type: "heading", text: "知っておきたいルール" },
      {
        type: "list",
        items: [
          "モードのない商品(「No specific mode, shows in All」)にはアドレスがありません。その注文は、最初に受け取ったバックエンドに届きます。ネットワークでは、どのサーバーでも配達できる商品を除き、すべての商品にモードを割り当ててください。",
          "serverInternalIp が空のバックエンドは、ほかのサーバー宛てのものを含め、すべての注文を実行します。ネットワークでは、すべてのバックエンドに設定してください。",
          "内部アドレスのないモードは、モードがないのと同じに扱われます。その注文は、どのサーバーでも配達できます。注文の送り先を決めずに、ショップ上で商品をグループ分けしたいときに使ってください。",
          "モードのアドレスを変更すると、そのモードの待機中の注文が新しいアドレスに移り、ダッシュボードにその件数が表示されます。プラグインがすでに受け取った注文は、実行された場所に残ります。サーバーの serverInternalIp も新しいアドレスに設定してください。別のモードが古いアドレスをまだ使っている場合は、そのモードの商品だけでできた注文だけが移ります。",
          "モードを削除すると、そのモードの商品は、モードなしの「All」に移ります。",
          "ショップごとに最大30モード、名前は40文字まで、アドレスは100文字までです。",
        ],
      },
      { type: "note", text: "単一のサーバーでは、これらは一切不要です。「Server modes」と serverInternalIp を空のままにしておけば、すべての注文がその1台のサーバーで配達されます。" },
    ],
  },
  {
    section: "プラグイン",
    slug: "player-count",
    title: "ライブのプレイヤー数",
    summary: "オンラインのプレイヤー数を表示します。",
    blocks: [
      {
        type: "p",
        text: "ショップの「Settings」で、「Network address」を設定します。プレイヤーが接続する公開アドレスです(ネットワークでは、プロキシのアドレス。例: play.yourserver.net)。ショップのページに、オンラインのプレイヤー数と「IPをコピー」ボタンが表示されます。空にすると、どちらも非表示になります。",
      },
      {
        type: "p",
        text: "この数は、Minecraft サーバーの公開ステータスサービスから取得され、約1分間キャッシュされます。ページを開いている間は自動で更新されます。サーバーに到達できない場合は、数が非表示になり、アドレスだけが表示されます。",
      },
      { type: "note", text: "これは公開アドレスです。サーバーモードの内部アドレスではありません。" },
    ],
  },
  {
    section: "プラグイン",
    slug: "api-keys",
    title: "API キー",
    summary: "キーでできることと、プラグインの背後にある API について説明します。",
    blocks: [
      {
        type: "table",
        columns: ["キー", "場所", "使える範囲"],
        rows: [
          ["ショップのキー", "ショップの「Settings」の「Create a key for this shop」", "そのショップだけ。"],
          ["アカウントのキー", "「Account」の「Credentials」の「New credential」", "あなたが所有または運営を手伝うすべてのショップ(今のものも、今後のものも)。"],
        ],
      },
      {
        type: "list",
        items: [
          "キーは最大10個まで持て、1時間に最大10個まで作成できます。キーは64文字で、quickshop が保存するのはそのフィンガープリントと最初の8文字だけなので、全体が見られるのは一度だけです。",
          "「Account」ページには、各キーが、範囲(「All your shops」、または「Only」とショップ名)と最終使用日とともに一覧表示されます。そこで削除したキーは、すぐに使えなくなります。",
          "キーでできるのは、未配達の注文の一覧取得、その受け取り、失敗したコマンドの報告、接続のテストだけです。商品の変更、返金、入金の閲覧はできません。",
          "アクセス権は、リクエストのたびに確認されます。あなたが抜けたショップでは、キーは使えなくなります。キーはアカウントとともに、ショップのキーはショップとともに削除されます。",
        ],
      },
      { type: "heading", text: "自作ツール向け" },
      { type: "p", text: "プラグインは4つのエンドポイントを使いますが、あなたも呼び出せます。キーはヘッダー x-api-key で送ってください。" },
      {
        type: "table",
        columns: ["エンドポイント", "内容"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "キーとショップIDを確認します。ショップ名を返します。"],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "未配達で、返金されておらず、異議申し立てのない注文を、古いものから返します。id、product、nickname、server、actions(コマンド)です。任意で、limit(1から50)、ip(そのアドレス宛て、またはアドレスなしの注文、および複数サーバー宛ての注文のうち、そのサーバーの分だけ)、cursor(前のページの next_cursor)が使えます。",
          ],
          [
            "POST /api/plugin/orders/complete",
            "注文を受け取ります。JSON { shop_id, order_id, claim_token } を送ります。claimed: true、409 の already_delivered、refunded、disputed、oversized、404 の Order not found、または 503 の The order is busy, try again を返します。",
          ],
        ],
      },
      {
        type: "p",
        text: "商品が複数のサーバーに送られる注文は、サーバーごとに1件のエントリとして、ID <order id>~<part> で一覧に出ます。それぞれを通常の注文と同じように受け取ってください。注文IDだけで受け取ろうとすると、409 で拒否されます。",
      },
      {
        type: "p",
        text: "エラーは次のとおりです。shop_id、order_id、claim_token が欠けている、または不正な場合は 400、Missing API key または Invalid API key は 401、No shop with that id for this key は 404、ショップの問い合わせが多すぎる場合は、Retry-After ヘッダー(秒)つきの 429 です。上限は、1分あたり、テスト20回、注文一覧180回、受け取り300回で、ショップのすべてのサーバーで共有されます。最終使用と最終接続は、キーの確認と上限の確認を通ったリクエストでのみ更新されます。",
      },
      { type: "heading", text: "新しいプラグインからのレポート" },
      { type: "p", text: "新しいバージョンのプラグインは、quickshop にもう少し多くの情報を伝えられます。これはすべて任意です。1.10.0 より前のバージョンのプラグインはこれらを送らず、変更なしでそのまま動作します。注文の問い合わせには次のパラメーターを追加できます。quickshop はサーバーごとに最大1分に1回これらを保存し、ショップの「Servers」ページに表示します。読み取れない値は無視され、問い合わせはいつもどおり応答します。" },
      {
        type: "table",
        columns: ["パラメーター", "値"],
        rows: [
          ["players", "オンラインのプレイヤー数。100,000 以下の整数です。"],
          ["max_players", "プレイヤーの最大人数。100,000 以下の整数です。players がこれより大きい場合、players は無視されます。"],
          ["platform", "サーバーソフトウェア。例: Paper 1.21.4。英字、数字、スペース、. _ ( ) + / - で40文字まで。"],
          ["version", "プラグインのバージョン。英字、数字、. _ + - で32文字まで。"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail は、注文の実行に失敗したことを報告します。JSON { shop_id, order_id, claim_token, error } を送ります。order_id には <order id>~<part> のエントリも使えます。受け取った注文またはパートのトークンを付けると、注文はエラーとともに未配達に戻り、販売者が配達を再試行するか配達済みにするまで、再び実行されることはありません。トークンがない場合、まだ受け取られていない注文は保留のまま残るので、プラグインは後の問い合わせで再び実行を試みます。販売者は注文ページの「LAST ERROR」と履歴でエラーを確認できます。同じエラーが再度報告されても、記録されるのは1回だけです。recorded: true または false、409 の already_delivered、refunded、disputed、または 404 の Order not found を返し、ショップごとに1分あたり120件まで報告できます。" },
    ],
  },

  {
    section: "注文と入金",
    slug: "orders",
    title: "注文",
    summary: "支払いから配達まで、すべての販売を追跡します。",
    blocks: [
      {
        type: "p",
        text: "ショップの「Orders」を開くと、そのショップの注文が新しい順に表示されます。ダッシュボードのホームの「Last orders」では、すべてのショップの注文を見られます。一度に100件が読み込まれ、リストの末尾の「Load older orders」で次の100件を取得できます。商品、プレイヤー、注文IDで検索でき、状態で絞り込めます(対象は読み込み済みの注文です)。タイルはリスト内の注文を数え、「Kept revenue in this list」は、返金されていない注文を通貨ごとに合計します。",
      },
      {
        type: "table",
        columns: ["状態", "意味"],
        rows: [
          ["「Waiting」", "支払い済みで、プラグインによる配達を待っています。"],
          ["「Delivered」", "プラグインが注文を受け取り、ゲーム内でそのコマンドを実行しています。"],
          ["「Failed」", "サーバーでコマンドが失敗しました。原因を解消してから、「Retry delivery」を使うか、注文を配達済みにしてください。"],
          ["「Held」", "支払いに異議申し立てがあるため保留されています。Stripe が異議申し立てを終了するまで、プラグインは配達しません。"],
          ["「Refunded」", "購入者にお金が戻りました。合計には含まれず、配達されることもありません。"],
        ],
      },
      {
        type: "p",
        text: "注文ページには、ゲーム内のユーザー名、Stripe 上の購入者のメールアドレス、合計金額、注文と配達の時刻、注文の送り先のサーバー、注文ID、配達コマンドが表示されます。100% のコードまたはバウチャーによる無料の注文は、合計が 0 で、メールアドレスはありません。",
      },
      { type: "heading", text: "配達済みにする" },
      {
        type: "p",
        text: "ショップのオーナーは、待機中の注文を手動で完了させられます。自分でアイテムを渡した場合や、プラグインでは配達できない場合(プラグインには大きすぎる注文や、注文の分割が導入される前の複数サーバーの注文)に使います。「Mark as delivered」は確認を求めたうえで、注文を日時と実行者つきの「Delivered by hand」として記録します。その後は、すでにキューに入っていたとしても、プラグインがその注文を実行することはなく、注文がショップの削除を妨げることもなくなります。この操作は元に戻せません。返金された注文や、異議申し立てが開いている注文には使えません。",
      },
      { type: "note", text: "「Waiting」のまま止まった注文については、「[トラブルシューティング](#troubleshooting)」に専用のセクションがあります。" },
    ],
  },
  {
    section: "注文と入金",
    slug: "refunds-disputes",
    title: "返金と異議申し立て",
    summary: "返金を行い、チャージバックに対応します。",
    blocks: [
      {
        type: "p",
        text: "注文ページの「Refund order」は、あなたの Stripe アカウントから購入者に全額を返金し、quickshop はその金額にかかる手数料をあなたに返します。取り消しはできません。未配達の注文は、今後配達されることはありません。ゲーム内ですでに渡したアイテムは自動では取り上げられないので、必要なら自分で削除してください。",
      },
      {
        type: "list",
        items: [
          "Stripe のダッシュボードで行った全額返金も、ここでは注文を返金済みにしますが、プラットフォーム手数料は返りません。手数料を取り戻すには、quickshop から返金してください。Stripe で行った一部返金では、注文は変わりません。",
          "全額返金のあと、購入者には、お金が戻ることを知らせるメールが届きます。支払いに請求書がある場合は、一部返金や Stripe ダッシュボードでの返金も含め、すべての返金に訂正請求書が発行され、メールにそのリンクが付きます。",
          "無料の注文には支払いがないため、返金するものがありません。",
          "Stripe が拒否した場合、何も返金されず、メッセージに理由が表示されます。たとえば、支払いの異議申し立てや、Stripe の残高不足などです。",
          "チームメンバーは、運営を手伝っているショップの注文を返金できます。",
        ],
      },
      { type: "heading", text: "異議申し立て" },
      {
        type: "p",
        text: "購入者が自分の銀行で支払いに異議を申し立てると、注文は「Disputed」になり、まだ配達されていなければ、お金が係争中の間は何も渡されないよう、保留されます。Stripe の期限までに、Stripe のダッシュボードで回答してください。勝訴するか、問い合わせとして終了すると、保留されていた注文が解除されて配達されます。敗訴すると、注文は返金されたものとして扱われます。配達済みの注文は、どちらの場合も配達済みのままです。",
      },
      { type: "note", text: "ショップが販売するすべてのものについて、販売者はあなたです。返金とチャージバックは、ご自身の Stripe アカウントで、ご自身で対応してください。" },
    ],
  },
  {
    section: "注文と入金",
    slug: "fees-and-payouts",
    title: "手数料と入金",
    summary: "支払う金額と、お金を受け取る方法です。",
    blocks: [
      {
        type: "p",
        text: `ショップの開設は無料です。quickshop は、ショップオーナーのプランに応じて、各販売にプラットフォーム手数料を課します。Free は${FEE}、Pro は${PRO_FEE}、Network は${PLANS.NETWORK.feePercent === 0 ? "なし" : NETWORK_FEE}です。これとは別に、Stripe が自社の決済手数料を、あなたの Stripe 残高から差し引きます。「Wallet」ページには、あなたに適用される手数料が表示され、個別に合意した料率がある場合はそれも表示されます。`,
      },
      {
        type: "p",
        text: "プラットフォーム手数料は、販売の時点で Stripe が徴収するため、あとから支払うものはありません。quickshop から注文を返金すると、手数料も戻ります。無料の注文には手数料がかかりません。毎月、前月に支払った手数料をまとめた書類が1通届きます。「[請求書と領収書](#invoices)」をご覧ください。",
      },
      {
        type: "p",
        text: "Stripe は、通常のスケジュールで、残高をあなたの銀行口座に自動で入金します。出金の申請も、quickshop を待つ必要もありません。「Wallet」には、返金後の通貨ごとの収益と、直近30日間が表示されます。",
      },
      { type: "note", text: "ショップが販売するすべてのものについて、販売者はあなたです。税金、返金、チャージバックは、あなたの側で、ご自身の Stripe ダッシュボードで対応してください。" },
    ],
  },
  {
    section: "注文と入金",
    slug: "invoices",
    title: "請求書と領収書",
    summary: "あなたと購入者が受け取る書類です。",
    blocks: [
      {
        type: "p",
        text: "書類が発行される支払いは、3種類あります。プレイヤーがあなたのショップに支払うもの(販売者はあなた)、プランに支払うもの、そしてあなたの販売にかかる手数料です(販売者は quickshop)。",
      },
      { type: "heading", text: "購入者への領収書" },
      {
        type: "list",
        items: [
          "支払い済みのすべての注文に、quickshop が確認メールを、購入者が Stripe で入力したアドレスに送ります。内容は、アイテム、合計、注文ID、そして Stripe の領収書へのリンクです。領収書には、あなたの会社名と、あなたの Stripe アカウントの公開情報が表示されます。",
          "Stripe も独自の領収書を送れます。Stripe ダッシュボードの「Settings」、「Customer emails」で、「Successful payments」と「Refunds」をオンにし、ブランディングと公開される会社情報を設定してください。購入者に見えるのはこの内容です。",
          "無料の注文には支払いがないため、領収書はありません。",
        ],
      },
      { type: "heading", text: "購入者への請求書" },
      { type: "p", text: "デフォルトではオフです。「Wallet」ページで「Invoices for buyers」をオンにすると、Stripe があなたの Stripe アカウントから、各支払いに支払い済みの請求書を発行します。" },
      {
        type: "list",
        items: [
          "その場合、支払い時に請求先住所が求められ、会社として購入することもできます。請求書には、入力された会社名と VAT 番号が載ります。",
          "請求書は、Stripe のあなたの請求書設定を使います。番号とプレフィックス、フッター、ブランディング、あなたの税番号です。オンにする前に、Stripe ダッシュボードの「Settings」、「Billing」、「Invoices」で設定しておいてください。",
          "確認メールには、請求書の PDF へのリンクが付きます。「Successful payments」がオンなら、Stripe も請求書を自分で送ります。",
          "Stripe は、この方法で発行された請求書ごとに、あなたの Stripe 残高から手数料を差し引きます。",
          "この設定はあなたの Stripe アカウントに属するため、quickpay での販売にも適用されます。変更から1分後に始まる支払いから有効です。",
          "オフの場合、請求書が必要な購入者はあなたに依頼し、あなたが会計ソフトまたは Stripe ダッシュボードで発行します。購入者のメールアドレスは、注文に表示されます。",
        ],
      },
      { type: "heading", text: "返金と訂正請求書" },
      {
        type: "p",
        text: "全額返金では、購入者に、お金が戻ることを知らせるメールが、Stripe の領収書つきで届きます。支払いに請求書がある場合、quickshop は、あなたの Stripe アカウントで、すべての返金に訂正請求書を発行します。Stripe ダッシュボードで行った返金も含まれ、返金メールにそのリンクが付きます。一部返金には、返金額の訂正請求書が発行されますが、メールは送られません。発行できなかった訂正請求書はログに記録され、Stripe ダッシュボードの請求書から発行できます。",
      },
      { type: "heading", text: "プランの請求書" },
      {
        type: "list",
        items: [
          "Pro または Network へのすべての支払いに、支払い時に選んだ通貨(PLN、EUR、USD)で請求書が発行されます。「Account」の「Invoices」には、PDF と Stripe の請求書ページへのリンクつきで一覧表示され、返金された金額(一部返金を含む)ごとの訂正請求書も表示されます。",
          "Pro と Network の間の切り替えは、Stripe が日割りで精算し、請求書にそれが表示されます。",
          "支払い時には、氏名と請求先住所が求められます。会社名と税番号は任意です。個人として利用する場合は空欄のままにでき、書類には氏名と住所だけが表示されます。「Billing details」は Stripe の請求ページを開き、以降の書類に載る内容を変更できます。",
        ],
      },
      { type: "heading", text: "プラットフォーム手数料の書類" },
      {
        type: "list",
        items: [
          "毎月2日に、前月に手数料を支払ったすべての販売者に、その手数料をアプリ(quickshop と quickpay)ごと、通貨ごとに分けて記載した書類が届きます。",
          "手数料は、各販売からすでに徴収されているため、書類は支払い済みとして発行されます。支払うものはありません。",
          "Stripe の書類は1つの通貨だけを扱うため、複数の通貨で販売した場合は、通貨ごとに1通ずつ届きます。",
          "「Account」ページの「Invoices」に、プランの請求書の下に、PDF つきで表示されます。",
        ],
      },
      {
        type: "p",
        text: "プランの請求書、手数料の書類、およびその訂正請求書には、発行者の名称と住所が記載され、発行者がポーランドの VAT 法第113条第1項に基づく VAT 免税事業者であることが明記されています。そのため、VAT は表示されず、課されることもありません。",
      },
      {
        type: "note",
        text: "あなたのショップの販売者はあなたなので、販売にかかる VAT などの税金はあなたの側の責任です。quickshop があなたの支払いに税金を上乗せすることはありません。プラットフォーム手数料は、Stripe ダッシュボードの各支払いに、アプリケーション手数料(application fee)として表示されます。",
      },
    ],
  },
  {
    section: "注文と入金",
    slug: "analytics",
    title: "売上と統計",
    summary: "売上グラフの読み方です。",
    blocks: [
      {
        type: "p",
        text: "ショップのページには、直近7日、30日、90日、365日の売上グラフが表示され、収益、注文数(無料の注文も含む)、そして同じ日数だけ前の期間と比べた両方の増減が示されます。返金された注文は、どこでも除外されます。",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["売上グラフ", `${ANALYTICS_DAYS.BASIC}日`, `${ANALYTICS_DAYS.PRO}日`, `${ANALYTICS_DAYS.NETWORK}日`],
          ["期間", "7日と30日", "7日、30日、90日", "7日、30日、90日、365日"],
          ["前の期間との比較", "7日", "7日と30日", "7日、30日、90日"],
        ],
      },
      {
        type: "p",
        text: "グラフの下のタイル(直近24時間、7日間、30日間、累計の売上)は、プランに左右されません。ダッシュボードのホームでは、あなたがオーナーのショップ(共有されたものは含みません)を合計して、ショップ数、販売した商品(返金されていない注文)、収益、直近30日間を表示します。履歴の長さが制限するのはグラフだけで、どのプランでも注文が削除されることはありません。",
      },
    ],
  },
  {
    section: "注文と入金",
    slug: "payment-methods",
    title: "支払い方法",
    summary: "購入者に表示される支払い方法と、増やし方です。",
    blocks: [
      {
        type: "p",
        text: "支払いはあなた自身の Stripe アカウントで行われ、各購入者に表示する支払い方法は Stripe が選びます。あなたのアカウントで有効になっているもののうち、購入者の国、ショップの通貨、金額に合うものです。カード、Apple Pay、Google Pay は、ほとんどの場所で使えます。BLIK、Przelewy24、iDEAL、Bancontact、EPS のような現地の方法は、対応する地域で表示されます。",
      },
      {
        type: "p",
        text: "「Wallet」ページには、あなたのアカウントで有効な支払い方法と、有効にしたものの Stripe の対応待ちのものが一覧表示されます。「Turn on more in Stripe」は、Stripe ダッシュボードの「Settings」、「Payment methods」を開きます。Stripe が有効にする前に、追加の情報が必要な方法もあります。",
      },
      {
        type: "table",
        columns: ["方法", "ショップの通貨", "知っておきたいこと"],
        rows: [
          ["カード、Apple Pay、Google Pay、Link", "すべて", "Apple Pay と Google Pay は、購入者が設定しているデバイスとブラウザで表示されます。"],
          ["BLIK", "PLN", "ポーランドの購入者は、銀行アプリのコードで支払いを確認します。"],
          ["Przelewy24", "PLN または EUR", "ポーランドの即時オンライン振込です。"],
          ["iDEAL", "EUR", "オランダのオンラインバンク決済です。"],
          ["Bancontact", "EUR", "ベルギーのカードおよびアプリ決済です。"],
          ["EPS", "EUR", "オーストリアのオンラインバンク決済です。"],
          [
            "SEPA 口座振替などの口座振替",
            "方法による",
            "決済の確定まで数日かかります。注文が記録され配達されるのは、その時点です。使用回数に上限のあるプロモコードを使った場合、支払い時にこれらの方法は表示されません。",
          ],
        ],
      },
      { type: "heading", text: "利用できないもの" },
      {
        type: "list",
        items: [
          "PayPal。Stripe 経由の PayPal は、自社で支払いを受ける、マーケットプレイス向けにのみ提供されています。quickshop のように、各販売者が自分のアカウントで直接支払いを受けるプラットフォームには、Stripe は提供していません。",
          "paysafecard。Stripe は paysafecard に対応していません。paysafecard との個別の契約と、Stripe の外にある支払いの仕組みが必要になりますが、quickshop にはありません。",
        ],
      },
      { type: "heading", text: "返金" },
      {
        type: "p",
        text: "返金は、購入者が支払った方法に戻ります。カード以外の方法では、Stripe が、あなたのアカウントに十分な利用可能残高を必要とします。足りない場合は、待つのではなく、返金が失敗します。BLIK、Przelewy24、iDEAL、Bancontact、EPS は、支払いがその場で確定するので、配達はカードの場合と同じ速さです。",
      },
    ],
  },
  {
    section: "販売者ガイド",
    slug: "healthy-stripe-account",
    title: "Stripe アカウントを健全に保つ",
    summary: "入金を滞らせず、異議申し立てを減らすための小さな設定です。",
    blocks: [
      {
        type: "p",
        text: "Stripe は、デジタルアイテムを販売するアカウントを注意深く見ています。トラブルの多くは、購入者が支払いに心当たりがない、またはあなたに連絡できない、という状況から始まります。ここで挙げる設定は、Stripe ダッシュボードで数分あれば済み、その大半を防げます。",
      },
      {
        type: "list",
        items: [
          "明細書表示名。「Settings」、「Business details」で、プレイヤーがよく知っている名前(たとえばサーバー名)を設定します。購入者は銀行の明細でこれを目にします。誰も知らない名前は、異議申し立ての典型的な原因です。",
          "連絡先メールとウェブサイト。公開情報に、連絡先のメールアドレス、あれば電話番号、ショップへのリンクを追加します。Stripe は、これらを領収書に表示します。Mojang のガイドラインも、チャットやフォーラムへのリンクだけでなく、購入者があなたに連絡できる手段を求めています。",
          "わかりやすい商品。パッケージの内容、対象のサーバー、期間を、正確に書きます。「VIP」より「Survival で30日間の VIP: /hat とゴールドのネームタグ」のほうが優れています。",
          "返金ポリシー。ショップとサーバーのルールに載せ、それを守ってください。「[未成年と返金](#minors-and-refunds)」をご覧ください。",
          "配達の記録。各注文には、プレイヤーのユーザー名、購入者のメールアドレス、配達時刻、実行されたコマンドが保存されます。サーバーのログも保管してください。支払いが異議申し立てになったときの証拠になります。",
          "Stripe への返信。Stripe から書類や情報を求められたら、すぐに返信してください。「Wallet」ページには、Stripe が何かを待っているときに表示されます。",
          "異議申し立てを減らす。カードブランドは、異議申し立てが多い会社を監視プログラムの対象にします。正当な間違いなら、購入者が銀行に行く前に返金してください。",
        ],
      },
      { type: "note", text: "Stripe アカウントはあなたのもので、Stripe の利用規約が直接適用されます。Stripe がアカウントに課した制限を、quickshop が解除することはできません。" },
    ],
  },
  {
    section: "販売者ガイド",
    slug: "disputes",
    title: "異議申し立てとチャージバック",
    summary: "購入者が銀行に連絡したときに何が起こるか、どう回答するかを説明します。",
    blocks: [
      {
        type: "p",
        text: "異議申し立て(チャージバック)は、購入者がカードの支払いの取り消しを銀行に求めたときに始まります。Stripe は、異議申し立ての金額と、異議申し立て手数料があればそれを、すぐにあなたの残高から引き落とし、その旨を通知します。そのあと、あなたは異議申し立てを受け入れるか、期限までに証拠を提出します。期限は、カードブランドによって、通常7日から21日です。判断を下すのは、購入者の銀行です。",
      },
      {
        type: "p",
        text: "購入者は通常、支払いから約120日以内に異議を申し立てられます。quickshop は注文を「Disputed」とし、まだ配達されていなければ、Stripe が異議申し立てを終了するまで保留します。",
      },
      { type: "heading", text: "異議申し立てへの回答方法" },
      {
        type: "steps",
        items: [
          "Stripe ダッシュボードで異議申し立てを開き、理由と期限をメモします。",
          "quickshop で注文を開きます。プレイヤーのユーザー名、購入者のメールアドレス、注文と配達の時刻、実行されたコマンドをメモします。",
          "プレイヤーが購入内容を受け取った証拠を追加します。コマンドが記録されたサーバーのログ、購入後にそのプレイヤーがサーバーに参加したこと、購入したものを使っていたことなどです。",
          "あなたの返金ポリシーと、購入者とやり取りしたメッセージを追加します。",
          "簡潔で事実に即した要約を書いて、送信します。Stripe が受け付ける回答は1回だけなので、すべてを一度に添付してください。",
        ],
      },
      {
        type: "table",
        columns: ["理由", "有効な対応"],
        rows: [
          [
            "不正利用(Fraudulent)",
            "購入したのがカード名義人のプレイヤーであることの証拠です。同じプレイヤーが購入の前後にサーバーに参加していた、アイテムを使っていた、過去にも問題なく購入していた、などがあります。支払いが 3D セキュアで確認されていれば、Stripe があなたに代わって添付します。",
          ],
          ["商品が届かない(Product not received)", "注文ページの配達時刻とコマンド、およびアイテムが届いたことを示すサーバーのログです。"],
          ["商品が受け入れられない(Product unacceptable)", "購入時の商品の説明と、プレイヤーが受け取ったものです。"],
          ["心当たりのない支払い(Unrecognized)", "あなたの明細書表示名、確認メール、注文の詳細です。購入者が名前を単に認識できなかっただけ、ということがよくあります。"],
          ["二重請求(Duplicate)", "それぞれの支払いが別の注文であった証拠、または重複分の返金です。"],
          ["返金が処理されていない(Credit not processed)", "あなたの返金ポリシーと、その注文が対象外だった理由、または返金した証拠です。"],
        ],
      },
      { type: "heading", text: "問い合わせ" },
      {
        type: "p",
        text: "異議申し立ては、問い合わせ、つまりチャージバックの前の情報提供の依頼として始まることがあります。必ず回答してください。無視された問い合わせは、たいていチャージバックになり、勝つことはできません。",
      },
      { type: "heading", text: "受け入れるべきとき" },
      {
        type: "p",
        text: "購入者が正しい場合や、金額が手間に見合わない場合は、異議申し立てを受け入れてください。ここでは、敗訴した異議申し立ては返金として扱われ、保留されていた注文が配達されることはありません。購入者が異議を申し立てる前に返金しておけば、異議申し立て手数料をまったく避けられます。",
      },
    ],
  },
  {
    section: "販売者ガイド",
    slug: "minors-and-refunds",
    title: "未成年と返金",
    summary: "多くのプレイヤーは18歳未満です。それを前提に備えましょう。",
    blocks: [
      {
        type: "p",
        text: "Minecraft のプレイヤーの多くは子どもや十代で、中には、保護者のカードを無断で使って支払う人もいます。保護者が請求に気づくと、銀行に電話することが多く、勝つのが難しい不正利用の異議申し立てがあなたに届きます。明確なルールと素早い返金のほうが、負けた異議申し立てよりもコストは小さくて済みます。",
      },
      {
        type: "list",
        items: [
          "返金ポリシーを書き、ショップとサーバーのルールに掲載します。どんなときに返金するかを書いてください。たとえば、カード名義人の同意がない支払い、届かなかった注文、二重請求などです。",
          "18歳未満のプレイヤーは、購入前に保護者の同意が必要であることを明記します。",
          "保護者から、同意していない購入について連絡があったら、その注文を返金し、ゲーム内のアイテムを取り除いてください。素早く返金すれば、たいていの場合、異議申し立ては止まります。",
          "返金の依頼には、メールで素早く返信してください。Mojang のガイドラインは、購入者が自分の支払いと購入の履歴を確認できることも求めています。「Orders」ページでは、プレイヤーの注文をユーザー名で見つけられます。",
          "国によっては、消費者がオンライン購入を撤回する権利があり、すぐに提供されるデジタルコンテンツには特別なルールがあります。適用されるルールは、あなたと購入者がどこにいるかによって変わるので、地域の消費者保護法を確認してください。",
        ],
      },
      {
        type: "note",
        text: "注文ページの「Refund order」は、購入者に全額を返金し、quickshop はあなたに手数料を返します。取り消しはできず、すでに配達されたアイテムは、あなたが取り除かない限り、ゲーム内に残ります。",
      },
    ],
  },
  {
    section: "販売者ガイド",
    slug: "fraud",
    title: "不正利用、Radar、3D セキュア",
    summary: "盗まれたカードをショップから遠ざけます。",
    blocks: [
      {
        type: "p",
        text: "数秒で配達されるデジタルアイテムは、盗まれたカードを引き寄せます。不正利用の異議申し立ては、支払い、アイテム、手数料のすべてを失わせるので、早い段階で食い止める価値があります。",
      },
      { type: "heading", text: "Stripe が行うこと" },
      {
        type: "list",
        items: [
          "Radar は Stripe の不正検知システムで、カード決済をチェックし、最もリスクの高いものをブロックします。quickshop の支払いは、あなたのアカウント上で直接行われるので、あなた自身の Radar の設定とルールが適用されます。",
          "3D セキュアは、購入者に、銀行(通常は銀行のアプリ)で支払いの確認を求めます。支払いでは、銀行や、欧州の強力な顧客認証(SCA)などの規制が求める場合と、Radar が求める場合に使われます。",
          "3D セキュアで確認された支払いが、のちに不正利用として異議申し立てされた場合、損失は通常、カード会社の銀行に移ります。ただし、Stripe がすべての支払いにこれを保証するわけではありません。",
          "Stripe の有料アドオンである Radar for Fraud Teams を使うと、独自のルールを書けます。たとえば、一定額を超えたら 3D セキュアを必須にする、販売することのない国をブロックする、などです。",
        ],
      },
      { type: "heading", text: "盗まれたカードの兆候" },
      {
        type: "list",
        items: [
          "1人のプレイヤーが、そのたびに別のカードや別のメールアドレスで、立て続けに複数の注文をする。",
          "まったくの新規プレイヤーが、すぐに最も高額なパッケージを買う。",
          "少額の支払いが何件も続く。誰かがカードを試している可能性があります。",
          "プレイヤーと無関係なメールアドレス、または使い捨てのアドレス。",
        ],
      },
      { type: "heading", text: "するべきこと" },
      {
        type: "list",
        items: [
          "不正利用だと思う支払いは、異議申し立てになる前に返金し、アイテムを取り除いてください。返金のほうが、異議申し立てよりコストが小さく済みます。",
          "Radar がフラグを付けた支払いを、Stripe ダッシュボードで確認します。",
          "続けようとするプレイヤーは BAN します。まだ配達されていない、異議申し立て中の注文は、Stripe が異議申し立てを終了するまで保留されます。",
        ],
      },
    ],
  },
  {
    section: "販売者ガイド",
    slug: "minecraft-rules",
    title: "Minecraft サーバーが販売できるもの",
    summary: "Mojang のガイドラインを、わかりやすく説明します。",
    blocks: [
      {
        type: "p",
        text: "Minecraft サーバーで何かを販売するなら、Mojang の Minecraft Usage Guidelines が適用されます。その収益化の方法がガイドラインに沿っているかを決めるのは、Mojang です。以下は短いまとめです。ガイドラインは折に触れて変わるので、全文は minecraft.net/usage-guidelines でお読みください。",
      },
      { type: "heading", text: "販売できるもの" },
      {
        type: "list",
        items: [
          "サーバーへのアクセス。全員に同じ価格で、支払った誰にでも同じアクセスを提供するもの。",
          "帽子、ペット、パーティクル、チャットカラー、ネームタグのバッジなどの装飾アイテム。マントや、Minecraft のマントに見えるものは不可。",
          "ゲームプレイに影響する追加要素。ほかのプレイヤーのゲームを台無しにせず、競争上の優位を与えないもの。",
          "ゲーム内通貨。現金化、他サーバーへの移動、本物のお金との交換ができず、Minecoins に見えないもの。",
          "寄付。寄付者だけが使えるものを渡さない場合。寄付の目標に達したときにサーバー全体に与えられる報酬は問題ありません。",
        ],
      },
      { type: "heading", text: "販売できないもの" },
      {
        type: "list",
        items: [
          "ほかのプレイヤーに対する優位、いわゆるペイ・トゥ・ウィン。たとえば、より強い武器、防具、PvP のキット、お金を払わない人には到達できない進行などです。",
          "マント、またはそれに似せたもの。",
          "すべての年齢層にふさわしくないもの。ガイドラインはギャンブルを不適切としているため、クレートキーのような有料のランダム報酬の販売は、慎重に検討してください。",
          "サーバーへのアクセスを、ほかの商品やサービスを持っていることを条件にすること。",
          "ショップを、Mojang や Microsoft の公式、または関連があるように見せること。",
        ],
      },
      { type: "heading", text: "表示しなければならないこと" },
      {
        type: "list",
        items: [
          "ショップ、ウェブサイト、告知に、「NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT」のような表記。quickshop のショップはフッターに表示します。自分のウェブサイトにも追加してください。",
          "サーバーを運営してアイテムを販売しているのは誰か、購入について連絡するにはどうすればよいか。チャットやフォーラムへのリンクだけでは不十分なので、メールアドレスを載せてください。",
          "プレイヤーがサーバーに参加または登録する前に、すべての内容と価格。",
          "支払ったすべての人への、支払いと購入の履歴。確認メールと「Orders」ページがこれを満たします。",
          "プレイヤーのデータとプライバシーについて、自分に責任があること。",
        ],
      },
    ],
  },
  {
    section: "販売者ガイド",
    slug: "taxes",
    title: "税金と販売者としての役割",
    summary: "販売者はあなたです。それが何を意味するかを、ごく大まかに説明します。",
    blocks: [
      {
        type: "p",
        text: "quickshop は、ショップ、支払い、配達を提供しますが、販売者はあなたです。支払いはあなた自身の Stripe アカウントで行われ、購入者はあなたから購入し、販売にかかる税金はあなたの側の責任です。quickshop があなたの支払いに税金を上乗せすることはなく、あなたに代わって何かを申告または納付することもありません。",
      },
      { type: "heading", text: "個人としての販売" },
      {
        type: "p",
        text: "多くのサーバーオーナーは会社を持たずに始め、Stripe では個人として登録することもできます。ただし、多くの国では、利益を目的とした継続的な販売は、少額であっても事業とみなされます。その場合、登録、記録の保管、収益への所得税の納付、VAT や売上税の徴収が必要になることがあります。一部の国には、これらの義務の一部が免除される金額の基準があり、デジタルアイテムでは、購入者の居住地によってルールが変わることもあります。",
      },
      {
        type: "list",
        items: [
          "あなたの居住地で、継続的な販売があなたを事業者にするかどうか、登録が必要かどうか。",
          "収益がどのように課税されるか、どんな記録を保管する必要があるか。Stripe のレポートと「Orders」ページが助けになります。",
          "VAT、GST、売上税を徴収する必要があるか、いくらから、どの購入者に対してか。",
          "購入者が、決まった形式の請求書や領収書を受け取る必要があるか。「Wallet」ページの「Invoices for buyers」をオンにすると、Stripe があなたに代わって請求書を発行します。",
          "18歳未満の場合は、まず保護者に相談してください。Stripe アカウントを持てるか、事業を営めるかは、Stripe の規約と地域の法律によって決まります。",
        ],
      },
      {
        type: "note",
        text: "これは一般的な情報であり、法律や税務上の助言ではありません。ルールは国によって異なります。販売を始める前に、地域の税務署や会計士に相談し、その回答を書面で保管してください。",
      },
    ],
  },

  {
    section: "アカウント",
    slug: "plans",
    title: "プラン: Free、Pro、Network",
    summary: "無料で始め、成長したらアップグレードします。",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["月額", "ずっと無料", planPrices("PRO"), planPrices("NETWORK")],
          ["販売ごとのプラットフォーム手数料", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Stripe の決済手数料", "Stripe に支払い", "Stripe に支払い", "Stripe に支払い"],
          ["ご自身のショップ", ...planCount("shops", "無制限")],
          ["ショップあたりのサーバー", ...planCount("serversPerShop", "無制限")],
          ["ショップあたりの表示中の商品", ...planCount("activeProductsPerShop", "無制限")],
          ["ショップあたりのチームメンバー", ...planSeats("オーナーのみ", "{n}人、ロールつき")],
          ["売上グラフ", `${ANALYTICS_DAYS.BASIC}日`, `${ANALYTICS_DAYS.PRO}日`, `${ANALYTICS_DAYS.NETWORK}日`],
          ["商品、チェックアウト、プラグインによる配達、バウチャー、割引コード", "あり", "あり", "あり"],
          ["バリエーション、セット商品、在庫", ...planHas("advancedProducts", "あり", "なし")],
          ["セールと公開の予約", ...planHas("scheduledPromotions", "あり", "なし")],
          ["高度な割引コード", ...planHas("advancedCoupons", "あり", "なし")],
          ["プレミアムテーマ", ...planHas("premiumThemes", "あり", "なし")],
          ...(DOMAINS ? [["独自ドメイン", DOMAINS_ON_BASIC ? "あり" : "なし", "あり", "あり"]] : []),
          ["ショップウィジェットと高度な外観設定", ...planHas("advancedAppearance", "あり", "なし")],
          ["「Powered by quickshop」の非表示", ...planHas("branding", "あり", "なし")],
          ["高度なレポート、CSV エクスポート、ショップのバックアップ", ...planHas("exports", "あり", "なし")],
          ["カスタム CSS", ...planHas("customCss", "あり", "なし")],
          ["チームのロール", ...planHas("advancedRoles", "あり", "なし")],
          ["読み取り専用 REST API", ...planHas("apiAccess", "あり", "なし")],
          ["全ショップと全サーバーの一覧", ...planHas("networkManagement", "あり", "なし")],
          ["優先サポート", ...planHas("prioritySupport", "あり", "なし")],
        ],
      },
      {
        type: "p",
        text: "無制限とは、フェアユースの範囲内でプランの上限がないという意味です。表示中の商品とは非表示にしていない商品、サーバーとはサーバーモードに登録した内部アドレス1つのことで、チームメンバーには保留中の招待も含まれます。Stripe の決済手数料はどのプランにも含まれず、Stripe がご自身の Stripe 残高から差し引きます。",
      },
      { type: "heading", text: "各プランの内容" },
      {
        type: "p",
        text: `Free では、サーバー${FREE_LIMITS.serversPerShop}台と最大${FREE_LIMITS.activeProductsPerShop}個の表示中の商品を持つショップを${FREE_LIMITS.shops}つ開けます。プラグインが配達するランク、キット、キーを販売し、割引率、使用回数の上限、終了日を設定した割引コードを発行し、標準テーマ、お知らせバー、コミュニティウィジェットを使い、${ANALYTICS_DAYS.BASIC}日間の売上グラフを確認できます。どのプランにも「Servers」ページがあり、各注文には、支払いからそれを実行したサーバーまでの配達タイムラインが表示されます。ショップを管理できるのはご自身だけです。`,
      },
      {
        type: "p",
        text: `Pro は成長中のサーバー向けです。ショップは最大${PRO_LIMITS.shops}つ、ショップあたりサーバー${PRO_LIMITS.serversPerShop}台と表示中の商品${PRO_LIMITS.activeProductsPerShop}個、ショップあたりチームメンバー${PRO_LIMITS.teamMembers}人、${ANALYTICS_DAYS.PRO}日間の売上グラフ、${PRO_FEE}のプラットフォーム手数料です。次の機能が加わります。`,
      },
      {
        type: "list",
        items: [
          "バリエーションとセット商品: VIP を1つの商品の選択肢として30日、90日、365日で販売し、商品をまとめてセットにし、設定した在庫数で販売を止められます。",
          "セールと公開の予約: セールや新商品を、選んだ日時に開始・終了できます。",
          "高度な割引コード: 定額割引、開始日、最低購入額、特定の商品やカテゴリーだけに使えるコード、プレイヤーごとの上限。",
          DOMAINS
            ? "プレミアムテーマ、独自ドメイン、売上目標と最近の購入を表示するショップウィジェット、高度な外観設定。"
            : "プレミアムテーマ、売上目標と最近の購入を表示するショップウィジェット、高度な外観設定。",
          "高度なレポート、注文と売上の CSV エクスポート、ショップ全体のバックアップ。",
          "ショップの「Powered by quickshop」を非表示にするなどのブランディング設定。",
        ],
      },
      {
        type: "p",
        text: `Network は、多くのサーバーとスタッフを抱えるネットワーク向けです。プラットフォーム手数料なし(${NETWORK_FEE})、ショップ、サーバー、商品にプランの上限なし、ショップあたりチームメンバー${NETWORK_LIMITS.teamMembers}人、${ANALYTICS_DAYS.NETWORK}日間の売上グラフです。Pro のすべてに加えて、次の機能があります。`,
      },
      {
        type: "list",
        items: [
          "チームのロール: サポートスタッフが、商品や入金に触れずに注文と配達を扱えます。",
          "ご自身のツールやダッシュボード向けの読み取り専用 REST API。",
          "どのテーマにも上乗せできるカスタム CSS。",
          "すべてのショップとサーバーをまとめて見られる一覧。",
          "優先サポート。",
        ],
      },
      {
        type: "p",
        text: "管理者が、アカウントに Pro または Network を、終了日つき、またはなしで付与することもあります。その場合、「Account」ページには、そのプランが付与されたものとして、終了日とともに表示されます。支払っているプランと付与されたプランのうち、上位のほうが適用され、付与が終了すると、支払っているプランに戻ります。",
      },
      {
        type: "p",
        text: "有料プランの支払いは、PLN、EUR、USD で行います。支払い画面は、ブラウザの言語から通貨を提案しますが、変更できます。サブスクリプションとその請求書は、その通貨のままです。Stripe の決済手数料はどのプランにもかかります。また、あなたと個別に合意した手数料は、プランの料率に代わって適用されます。",
      },
      {
        type: "p",
        text: "チェックアウト、入金、プラグイン、サーバーモード、バウチャー、MOTD、Look ページは、どのプランでも同じように動作します。どのプランでも注文が削除されることはありません。グラフの履歴の制限は、グラフに表示される期間にだけ関わります。",
      },
      { type: "heading", text: "プランの変更" },
      {
        type: "p",
        text: "「Account」を開き、「See plans」または「Manage plan」を開きます。Free から Pro または Network を選ぶと、請求先住所を求める Stripe の支払い画面が開きます。会社名と税番号は任意です。プランは支払いが確認されると切り替わり、解約するまで毎月更新されます。",
      },
      {
        type: "p",
        text: "有料プランでは、「Switch to Pro」または「Switch to Network」が、確定の前に、請求期間の残りに応じた日割りの金額を表示する Stripe のページを開きます。サブスクリプションは通貨を維持します。別の通貨で支払うには、プランを解約し、古いほうが終了したら新しく開始してください。",
      },
      { type: "p", text: "「Switch to Free」は、プランを解約できる Stripe の請求ページを開きます。プランは支払い済みの期間の終わりまで有効で、「Account」ページに、その日付が表示されます。" },
      { type: "p", text: "すべての支払いに請求書が発行され、「Account」ページの「Invoices」に PDF つきで表示されます。「[請求書と領収書](#invoices)」をご覧ください。" },
      {
        type: "p",
        text: `小さいプランに移っても、何も削除されません。新しい上限を超えるショップ、サーバー、商品、チームメンバーはそのまま動き続け、上限を超えている間は追加できなくなるだけです。Free に戻ると、新しい販売には${FEE}の手数料がかかり、長い期間の売上グラフはロックされ${DOMAINS && !DOMAINS_ON_BASIC ? "、独自ドメインではショップが開かなくなり(設定は保存されたままです)" : ""}、プレミアムテーマのショップはデフォルトの見た目に戻り、カスタム CSS は適用されなくなります。すでに設定した予約セールはそのまま実行されます。`,
      },
      { type: "note", text: "quickshop と quickpay は1つのアカウントを共有しているため、1つのプランで両方が対象になります。" },
    ],
  },
  {
    section: "アカウント",
    slug: "api",
    title: "REST API",
    summary: "自分のツールから注文、商品、売上を読み取ります。",
    blocks: [
      { type: "p", text: "Network プランには、所有しているショップ向けの読み取り専用 REST API が含まれます。Discord ボット、スプレッドシート、自作のダッシュボードにデータを送るのに使えます。ショップの内容を変更することはありません。" },
      { type: "heading", text: "API キー" },
      { type: "p", text: `ダッシュボードの「Account」を開き、「Network API」を探します。「All your stores」または1つのショップを選び、「New API key」をクリックします。キーは qsa_ で始まり、全体が表示されるのは1回だけなので、すぐにコピーしてください。API キーは最大${MAX_API_KEYS}個まで持つことができ、それぞれの最終使用日時を確認し、どれでも取り消せます。` },
      { type: "note", text: "API キーとプラグインのキーは別物です。プラグインのキーは REST API では使えず、API キーはプラグインでは使えません。API キーはパスワードと同じように扱ってください。" },
      { type: "p", text: "ショップのキーを作成できるのは、そのショップのオーナーだけです。チームメンバーとして手伝っているだけのショップは API の対象外です。キーはリクエストのたびにプランを確認します。プランに API アクセスが含まれなくなると、Network に戻るまで、リクエストは 403 とコード plan_feature で拒否されます。キーの取り消しはどのプランでもできます。" },
      { type: "heading", text: "リクエストの送り方" },
      { type: "p", text: "キーは Authorization ヘッダーで Bearer トークンとして送ります。応答はすべて JSON です。" },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["エンドポイント", "返す内容"],
        rows: [
          ["GET /api/v1/shops", "キーで読み取れるショップを古い順に返します。id、name、currency、created_at です。"],
          ["GET /api/v1/shops/{id}/orders", `注文を新しい順に返します。limit(1から${ORDER_PAGE_MAX}、既定は${ORDER_PAGE_DEFAULT})、cursor(前のページの next_cursor)、since(ISO 8601 の日付または unix 秒。その時刻以降に作成された注文)が使えます。`],
          ["GET /api/v1/shops/{id}/products", `非表示のものも含むすべての商品を、一定の順序で返します。limit(1から${ORDER_PAGE_MAX}、既定は${ORDER_PAGE_DEFAULT})と cursor が使えます。`],
          ["GET /api/v1/shops/{id}/sales", `今日を含む直近 days 日間について、UTC の日ごとの売上と注文数を返します。返金された注文は含みません。days は1から${PLANS.NETWORK.analyticsDays}、既定は30です。`],
        ],
      },
      { type: "p", text: "注文と商品は { \"data\": [...], \"next_cursor\": \"...\" } の形でページごとに返ります。次のページを取得するには、next_cursor を cursor として送り返します。null になったら、それ以上のページはありません。ショップは { \"data\": [...] }、売上は1つの { \"data\": {...} } オブジェクトで返ります。時刻は unix 秒、売上の日付は YYYY-MM-DD 形式、金額はただの数値です。" },
      {
        type: "list",
        items: [
          "注文には id、product_id、product、items、nickname、price、discount、currency、delivered、delivered_at、refunded_at、disputed、created_at があります。購入者のメールアドレスが API に含まれることはありません。",
          "商品には id、name、description、icon、price、compare_at_price、currency、hidden、stock、max_per_order、category_id、category、created_at、updated_at があります。",
          "売上には currency、days、revenue、orders、series があり、series には日ごとに { day, revenue, orders } のエントリが1つずつ入ります。",
        ],
      },
      { type: "heading", text: "エラーと上限" },
      { type: "p", text: "エラーは error: true と message を含む JSON で、ほとんどのエラーには code も付きます。" },
      {
        type: "table",
        columns: ["ステータス", "意味"],
        rows: [
          ["400", "パラメーターが無効です(コード bad_request)。たとえば cursor、since、days の値です。どれが問題かはメッセージに書かれています。"],
          ["401", "キーがない、間違っている、取り消されている、または API キーではありません(コード unauthorized)。"],
          ["403", "プランに API アクセスが含まれていません(コード plan_feature)。"],
          ["404", "このキーで読める、その id のショップはありません(コード not_found)。自分のショップではないか、キーが別のショップ用です。"],
          ["429", `リクエストが多すぎます。各キーは1分あたり${API_REQUESTS_PER_MINUTE}回までリクエストできます。Retry-After の秒数だけ待ってください。`],
        ],
      },
    ],
  },
  {
    section: "アカウント",
    slug: "account",
    title: "あなたのアカウント",
    summary: "ログイン、キー、データのエクスポート、アカウントの削除です。",
    blocks: [
      {
        type: "p",
        text: "ログインは Discord で行います。パスワードはありません。「Account」ページには、プラン、プランの請求書、「Invoices」の手数料の書類と訂正請求書、「Credentials」の API キー、「Request your data」、「Delete account」があります。",
      },
      { type: "heading", text: "請求書" },
      {
        type: "p",
        text: "「Invoices」には、最新の書類(請求書は最大24件、訂正請求書は最大24件)が一覧表示されます。プランの請求書は、番号、日付、合計、ステータス(「Paid」、「Due」、「Void」、「Unpaid」)つきで、「Platform fees」の月次の書類とその下の訂正請求書も、それぞれ PDF つきで表示されます。「Billing details」は Stripe の請求ページを開き、以降の書類の氏名または名称、住所、税番号、メールアドレスを変更できます。会社名と税番号は任意です。このボタンは、すでに請求プロファイルがある場合、つまり最初のプランの支払いか、最初の手数料の書類のあとに表示されます。",
      },
      { type: "heading", text: "データのダウンロード" },
      {
        type: "p",
        text: "「Email me my data」は、quickshop と quickpay に保存されているあなたのアカウントに関するすべての情報(ショップ、商品、注文、サーバー、ページ、販売、購入)を含むファイルを、Discord のメールアドレスに送ります。1時間に2回まで依頼できます。",
      },
      { type: "heading", text: "アカウントの削除" },
      {
        type: "p",
        text: "quickshop と quickpay はアカウントを共有しているため、削除すると両方が閉じられ、取り消すことはできません。次のページに、先に整理が必要なものがすべて表示され、確認のためにフレーズの入力が求められます。",
      },
      {
        type: "list",
        items: [
          "先に、ご自身のショップを削除します。注文も完全に削除されるので、その前にデータをダウンロードしてください。",
          "Pro または Network プランを解約し、サブスクリプションが終了するまで待ちます。",
          "Discord サーバーからの入金、ページのサブスクリプション、未解決の異議申し立て、保留中の出金申請などの quickpay に関することは、quickpay で整理します。",
        ],
      },
      {
        type: "p",
        text: "すぐに削除されるのは、Discord のログイン、すべてのセッション、プラグインの API キー、ほかの人のショップでのあなたのメンバーシップ、あなた宛ての招待、そしてあなたの名前、メールアドレス、アバター、Discord のユーザー名です。会計規則とチャージバックのルールが求める quickpay の販売記録は、あなたの名前とメールアドレスなしで残ります。Stripe アカウント自体は削除されません。Stripe で管理してください。あとでもう一度ログインすると、新しい空のアカウントが作られます。",
      },
    ],
  },
  {
    section: "アカウント",
    slug: "legal",
    title: "利用規約、プライバシー、Cookie",
    summary: "あなたと購入者に関わる文書と選択肢です。",
    blocks: [
      {
        type: "p",
        text: "利用規約、販売者規約、データ処理契約、プライバシーポリシー、Cookie ポリシーは、ポーランド語と英語で公開されています。ショップの作成、Stripe の接続、プランの購入の際には、更新されている場合、最新版への同意が求められます。",
      },
      { type: "p", text: "販売者はあなたです。購入者はあなたから購入し、quickshop はあなたの Stripe アカウントでの支払いを処理します。ショップは、支払いボタンの横で、このことを購入者に伝えます。" },
      {
        type: "p",
        text: "quickshop は、ログインを機能させるために必須の Cookie を使います。Vercel Analytics による訪問者の集計は、「Accept analytics」をクリックしたあとにだけ有効になり、「Reject analytics」を選ぶと無効のままです。選択は、Cookie ポリシーのページの「Cookie settings」で、いつでも変更できます。",
      },
      {
        type: "note",
        text: "quickshop は Minecraft の公式製品ではなく、Mojang や Microsoft の承認を受けたものでも、それらと関連するものでもありません。販売するものが、Minecraft の EULA と、Mojang の商用利用ガイドラインに沿っていることを確認してください。",
      },
    ],
  },

  {
    section: "ヘルプ",
    slug: "troubleshooting",
    title: "トラブルシューティング",
    summary: "よくある問題と、その対処です。",
    blocks: [
      { type: "heading", text: "注文が「Waiting」のまま動かない" },
      {
        type: "list",
        items: [
          "サーバーは動いていますか。ショップの「Settings」に「Plugin connected」と表示されていますか。そうでなければ、shopId と apiKey を確認し、/quickshop test(Velocity では /quickshopv test)を実行してください。",
          "ショップの「Servers」ページを開いてください。プラグインが問い合わせているすべてのサーバー、それぞれが最後に接続した時刻、そのサーバーを待っている注文が一覧で表示されます。注文自体のページには、配達の履歴(送信、配達、再試行、手動でのマーク)、新しいプラグインが報告した最後のエラー、該当する場合は「Retry delivery」が表示されます。",
          "ネットワークの場合: 注文の SERVER が、いずれかのバックエンドの serverInternalIp と、大文字小文字やポートまで完全に一致していますか。バックエンドは自分のアドレス宛ての注文しか受け取らないので、不一致があると、ログに何も出ないまま、注文が「Waiting」で止まります。モードのアドレスを変更すると、待機中の注文は移りますが、serverInternalIp も新しいアドレスに設定してください。",
          "deliverToOfflinePlayers が false で、購入者がオフラインではありませんか。注文は、購入者がサーバーに入ったときに配達されます。",
          "注文が「Held」ではありませんか。異議申し立て中の支払いは、Stripe を待っています。",
          "サーバーのログを確認してください。プラグインは、ユーザー名が不正な注文や、API に対して大きすぎる注文をスキップしたことを、一度だけログに記録します(そのコマンドを自分で実行してから、「Mark as delivered」を使ってください)。オフラインの購入者のために保留された注文は、debug: true のときだけログに出ます。",
          "注文ページに「Deliver by hand」と表示されていませんか。その注文は複数のサーバーにまたがり、注文の分割が始まる前に記録されたものです。正しいサーバーでそのコマンドを実行してから、「Mark as delivered」を使ってください。",
        ],
      },
      { type: "heading", text: "プレイヤーに表示されるメッセージ" },
      { type: "p", text: "プレイヤーには、ショップの言語でメッセージが表示されます。以下は、日本語での表示です。" },
      {
        type: "table",
        columns: ["メッセージ", "理由", "対処"],
        rows: [
          ["このショップはまだオープンしていません", "ショップにまだテーマがありません。", "テーマをインストールしてください。"],
          ["このショップはまだお支払いを受け付けられません", "Stripe が接続されていない、または準備ができていません。", "「Wallet」ページで Stripe の設定を完了してください。"],
          ["最低注文金額は...です", "プロモコード適用後の合計が、その通貨の Stripe の最低額を下回っています。", "アイテムを追加してください。無料のアイテムは、100% のコードまたはバウチャーで提供できます。"],
          [
            "この注文は、このショップが受け付けられる最低支払額を下回っています",
            "入金通貨に換算すると、合計がその通貨の最低額を下回ります。",
            "アイテムを追加するか、ショップの価格を入金通貨で設定してください。",
          ],
          ["このショップは閉店しています", "ショップのオーナーがアカウントを削除したか、削除中のショップのバウチャーです。", "対処は不要です。そのショップは、もうアイテムを提供していません。"],
          ["販売が終了したため、カートから削除しました", "ページの読み込み後に、商品が非表示になったか削除されました。", "対処は不要です。残りは引き続き購入できます。"],
          ["ゲーム内ユーザー名を入力してください: 英字、数字、アンダースコアで3〜16文字", "ユーザー名が Java Edition の名前ではありません。", "Minecraft の正確なユーザー名を使ってください。"],
          ["このコードは無効です / このコードは使用上限に達しました", "コードが間違っているか、残りの使用回数がありません。", "「Promo codes」ページで確認してください。"],
          ["このコードを使った購入手続きがすでに開いています", "未完了の支払いのために、使用回数が確保されています。", "その支払いを完了するか、約30分待ってください。"],
          ["このバウチャーコードは無効です / このバウチャーはすでに引き換え済みです", "コードが間違っているか、すでに使用済みです。", "「Vouchers」ページで確認してください。"],
          ["購入手続きを開始できませんでした", "Stripe が支払いを拒否しました。", "もう一度試すか、Stripe アカウントを確認してください。"],
          ["Too many requests(常に英語)", "1分間の試行回数が多すぎます。", "1分待ってください。"],
        ],
      },
      { type: "heading", text: "あなたに表示されるメッセージ" },
      {
        type: "table",
        columns: ["メッセージ", "対処"],
        rows: [
          [
            "「Couldn't connect. Check your shopId and apiKey.」(ゲーム内)",
            "「Settings」から、両方をもう一度コピーしてください。削除されたキーや、別のショップで使ったショップのキーも使えません。両方が正しい場合は、quickshop がエラーを返しているので、少し待ってからもう一度お試しください。",
          ],
          ["「quickshop is rate limiting this shop right now. Try again in ...」(ゲーム内)", "このショップで、1分間に20回を超えてテストしました。表示された時間だけ待ってください。"],
          ["「No plugin has connected yet」", "このショップに対して、まだどのプラグインも quickshop に接続していません。設定を確認し、reload してから、テストしてください。"],
          ["「... includes up to ... stores. ... raises the limit.」", "ご利用プランのショップ上限です。ショップはそのまま動き続けます。不要なショップを削除するか、「Account」で上位プランに変更してください。"],
          ["「Today's exchange rate could not be loaded」", "新しい通貨を保存するにはレートが必要です。数分後にもう一度お試しください。"],
          ["「... have an open Stripe dispute / are not delivered yet / are still open」", "まだショップを削除できません。「[ショップ設定](#shop-settings)」をご覧ください。"],
          ["「This theme comes with the Pro and Network plans」", "プレミアムテーマには、ショップオーナーのアカウントで Pro または Network が必要です。"],
          ["「Only the shop owner can change the theme」", "オーナーにインストールを依頼してください。"],
          ["「You can keep at most 10 credentials」", "「Account」ページで、使っていないキーを削除してください。"],
        ],
      },
      { type: "p", text: "何も読み込まれませんか。ステータスページで、quickshop、その API、独自ドメインが動作しているかを確認できます: https://status.kotelek.dev" },
      { type: "p", text: "それでも解決しませんか。quickshop の Discord でご質問ください: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
