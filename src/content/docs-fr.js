// French documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the French versions show them.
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

export const CURRENCY_NAMES_FR = Object.freeze({
  PLN: "zloty polonais",
  EUR: "euro",
  USD: "dollar américain",
  GBP: "livre sterling",
  CAD: "dollar canadien",
  AUD: "dollar australien",
  CHF: "franc suisse",
  SEK: "couronne suédoise",
  NOK: "couronne norvégienne",
  DKK: "couronne danoise",
  CZK: "couronne tchèque",
  BRL: "réal brésilien",
  JPY: "yen japonais",
});

export const LANGUAGE_NAMES_FR = Object.freeze({
  en: "anglais",
  pl: "polonais",
  de: "allemand",
  fr: "français",
  es: "espagnol",
  it: "italien",
  pt: "portugais (Brésil)",
  nl: "néerlandais",
  sv: "suédois",
  nb: "norvégien",
  da: "danois",
  fi: "finnois",
  cs: "tchèque",
  sk: "slovaque",
  hu: "hongrois",
  ro: "roumain",
  tr: "turc",
  uk: "ukrainien",
  ja: "japonais",
});

export const VARIABLE_DESCRIPTIONS_FR = Object.freeze({
  player: "Le pseudo Minecraft de l'acheteur",
  product: "Le nom de ce produit",
  price: "Le prix d'une unité dans votre boutique, avant les codes promo",
  currency: "Le code de la devise de votre boutique",
  shop: "Le nom de votre boutique",
  order_id: "L'ID de la commande, utile dans les journaux et pour aider un acheteur",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Aucune" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_FR[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_FR[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("fr-FR");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("fr-FR")} à ${max.toLocaleString("fr-FR")}`];
});

const CUSTOM_DOMAIN = {
  section: "Vente",
  slug: "custom-domain",
  title: "Domaine personnalisé",
  summary: "Ouvrez votre boutique sur votre propre domaine, par exemple shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Votre boutique peut fonctionner sur un domaine que vous possédez, par exemple shop.example.com, à la place du lien quickshop. Le paiement, le plugin et la livraison marchent de la même façon : après le paiement sur Stripe, les acheteurs reviennent sur votre domaine, et le lien quickshop continue de fonctionner.",
    },
    { type: "heading", text: "Configuration" },
    {
      type: "steps",
      items: [
        "Ouvrez « Paramètres » de la boutique, repérez « Domaine personnalisé », saisissez le domaine et cliquez sur « Ajouter le domaine ». Le tableau de bord indique où gérer le DNS de ce domaine, par exemple dans Cloudflare.",
        DOMAIN_CONNECT
          ? "Si le tableau de bord propose « Se connecter avec Cloudflare », cliquez dessus, connectez-vous à Cloudflare si besoin et validez la modification. Cloudflare ajoute les deux enregistrements avec le réglage « DNS only » et vous renvoie vers « Paramètres », où le DNS se vérifie tout seul. Sinon, ou si vous préférez, cliquez sur « Ajouter les enregistrements à la main »."
          : "Connectez-vous là où vous gérez le DNS de ce domaine (chez votre registraire, dans Cloudflare, OVH, etc.).",
        `${DOMAIN_CONNECT ? "Pour ajouter les enregistrements à la main, créez" : "Créez"} chacun d'eux exactement comme dans le tableau du tableau de bord : type, nom, valeur et, dans Cloudflare, « Proxy status » réglé sur « DNS only ».`,
        "Patientez quelques minutes, puis cliquez sur « Vérifier le DNS ». Quand les deux vérifications passent, le domaine passe à l'état « Live ».",
        "Ouvrez le domaine. La première visite peut prendre quelques secondes, car le certificat HTTPS est émis à ce moment-là.",
      ],
    },
    { type: "heading", text: "Enregistrements" },
    {
      type: "table",
      columns: ["Votre domaine", "Enregistrement", "Valeur", "Proxy"],
      rows: [
        ["Sous-domaine, p. ex. shop.example.com", "CNAME nommé shop", PROXY_HOST, "DNS only"],
        ["Domaine racine, p. ex. example.com", "Enregistrement A nommé @", "L'adresse IP affichée dans le tableau de bord", "DNS only"],
        ["Tous", "TXT nommé _quickshop.shop (ou _quickshop pour un domaine racine)", "quickshop-verify= suivi du code affiché dans le tableau de bord", "Sans proxy"],
      ],
    },
    {
      type: "p",
      text: "L'enregistrement TXT prouve que le domaine est à vous et le lie à cette boutique, de sorte que personne d'autre ne peut le connecter. Ne le supprimez pas. Donnez les noms relativement à votre domaine, comme le demandent la plupart des fournisseurs DNS : shop, @ ou _quickshop.shop. Si votre fournisseur exige le nom complet, par exemple _quickshop.shop.example.com, utilisez le nom grisé affiché sous chaque enregistrement dans le tableau de bord.",
    },
    {
      type: "note",
      text: "Dans Cloudflare, l'enregistrement CNAME ou A doit être en « DNS only » (nuage gris), jamais en « Proxied » (nuage orange). Le nuage orange masque l'adresse de quickshop : « Vérifier le DNS » échoue alors et le domaine n'obtient pas de certificat HTTPS. Le tableau de bord écrit « DNS only » sur chaque enregistrement qui a un interrupteur de proxy.",
    },
    {
      type: "note",
      text: `Le sous-domaine est le plus simple. Chez la plupart des fournisseurs, un domaine racine ne peut pas avoir d'enregistrement CNAME : il utilise donc un enregistrement A. Un ALIAS, un ANAME ou un aplatissement de CNAME (CNAME flattening) sur le domaine racine, pointant vers ${PROXY_HOST}, fonctionnent aussi. Une boutique peut utiliser votre domaine (example.com) ou un seul sous-domaine de celui-ci (shop.example.com), pas un niveau plus profond comme a.shop.example.com.`,
    },
    { type: "heading", text: "Combien de temps ça prend" },
    {
      type: "p",
      text: "La plupart des fournisseurs publient les nouveaux enregistrements en quelques minutes, certains en quelques heures, et dans de rares cas cela peut prendre jusqu'à 48 heures. « Vérifier le DNS » relit les enregistrements à chaque clic : si une vérification ne passe pas encore, recliquez plus tard. Un enregistrement modifié peut rester en cache aussi longtemps que durait son ancien TTL ; un TTL de 300 secondes aide donc pendant la configuration.",
    },
    { type: "heading", text: "Offres et équipe" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "Le domaine personnalisé fonctionne avec toutes les offres."
        : "Le domaine personnalisé est inclus dans les offres Pro et Network. Si le propriétaire de la boutique repasse à Free, le domaine n'ouvre plus la boutique, mais il reste enregistré et refonctionne dès que le propriétaire a Pro ou Network.",
    },
    { type: "p", text: "Seul le propriétaire de la boutique peut ajouter, connecter, vérifier ou supprimer un domaine. La connexion, le tableau de bord et les documents juridiques s'ouvrent toujours sur quickshop lui-même." },
    { type: "heading", text: "Supprimer un domaine" },
    { type: "p", text: "Cliquez sur « Retirer » dans « Paramètres ». La boutique cesse aussitôt de fonctionner sur ce domaine ; supprimez ensuite les enregistrements chez votre fournisseur DNS." },
    { type: "heading", text: "Dépannage" },
    {
      type: "table",
      columns: ["Ce que vous voyez", "Solution"],
      rows: [
        ["« Not pointing to quickshop yet: No CNAME record / No A record »", "L'enregistrement manque ou n'est pas encore publié. Vérifiez son nom et patientez quelques minutes."],
        ["« Via le proxy Cloudflare »", "L'enregistrement est en « Proxied » (nuage orange). Dans Cloudflare, modifiez-le et réglez « Proxy status » sur « DNS only » (nuage gris)."],
        ["« Pointe ailleurs »", "L'enregistrement CNAME ou A a une autre valeur. Remplacez-la par celle du tableau de bord."],
        ["« Un autre enregistrement gêne »", "Un enregistrement A supplémentaire ou un enregistrement AAAA (IPv6) pointe ailleurs, si bien qu'une partie des visiteurs n'arrive pas à la boutique. Supprimez l'enregistrement cité dans le message."],
        ["« Enregistrement TXT de propriété pas encore trouvé »", "Créez l'enregistrement TXT avec le nom et la valeur du tableau de bord, puis patientez quelques minutes."],
        ["« L'enregistrement TXT de propriété a une autre valeur »", "Recopiez la valeur du tableau de bord, sans guillemets ni espaces."],
        [
          "« Ce domaine est connecté à une autre boutique quickshop »",
          "Quelqu'un l'a ajouté avant vous. Si le domaine est à vous, ajoutez l'enregistrement TXT indiqué, supprimez tout autre enregistrement TXT quickshop-verify= portant le même nom, patientez quelques minutes et ajoutez de nouveau le domaine : il passe à votre boutique.",
        ],
        ["« Les domaines racine ne sont pas encore disponibles »", "Utilisez un sous-domaine, par exemple shop.example.com."],
        [
          "Avertissement de certificat ou de confidentialité dans le navigateur",
          "Attendez une minute et actualisez la page ; le certificat est émis à la première visite. Si l'avertissement persiste, cliquez sur « Vérifier le DNS » : le domaine doit être « Live ».",
        ],
        ["Une page « Introuvable » ordinaire sur le domaine", "Le domaine n'est pas « Live » : il n'est pas encore vérifié, la boutique n'est pas encore ouverte, ou le propriétaire n'a ni Pro ni Network."],
      ],
    },
  ],
};

export const DOCS_FR = [
  {
    section: "Premiers pas",
    slug: "introduction",
    title: "Introduction",
    summary: "Ce qu'est quickshop et comment fonctionne la vente.",
    blocks: [
      {
        type: "p",
        text: "quickshop vous permet de vendre des objets sur votre serveur de jeu - grades, clés, kits et tout le reste - et de les livrer automatiquement dès que le joueur a payé. Aujourd'hui, il prend en charge les serveurs Minecraft Java Edition sous Spigot et Paper à partir de la 1.8.8, Folia à partir de la 1.20.1, ainsi que les réseaux BungeeCord, Waterfall et Velocity. D'autres jeux viendront plus tard. Détails dans l'article [Plateformes prises en charge](#platforms).",
      },
      {
        type: "p",
        text: "L'ensemble se compose de trois parties. Dans le tableau de bord, vous créez boutiques, produits et paiements. Sur la page de la boutique, les joueurs achètent. Le plugin quickshop, sur votre serveur, récupère les commandes payées et exécute leurs commandes dans la console.",
      },
      {
        type: "p",
        text: "L'argent reste chez vous. Les paiements sont créés sur votre propre compte Stripe, quickshop ne détient jamais votre solde, et Stripe verse les fonds sur votre compte bancaire selon son calendrier habituel. Commencez gratuitement et passez à Pro ou Network quand une commission plus basse ou davantage de boutiques vous seront utiles.",
      },
      {
        type: "note",
        text: "Il vous faut un compte Discord pour vous connecter, un compte Stripe pouvant accepter des paiements dans votre pays, et un serveur Minecraft sur lequel vous pouvez installer des plugins. Le tableau de bord existe aussi en français ; les noms des boutons sont donnés ici entre guillemets.",
      },
      {
        type: "p",
        text: "Vous débutez ? Lisez dans l'ordre [Créer une boutique](#create-a-shop), [Connecter Stripe](#connect-stripe) et [Liste avant le lancement](#go-live). [Dépannage](#troubleshooting) rassemble les messages les plus fréquents et indique quoi en faire.",
      },
    ],
  },
  {
    section: "Premiers pas",
    slug: "create-a-shop",
    title: "Créer une boutique",
    summary: "Vous ouvrez votre première boutique en une minute.",
    blocks: [
      { type: "p", text: "Connectez-vous via Discord, ouvrez le tableau de bord et cliquez sur « Nouvelle boutique ». L'assistant pose cinq questions et affiche à côté un aperçu en direct de la boutique :" },
      {
        type: "table",
        columns: ["Étape", "Quoi choisir"],
        rows: [
          ["« Name »", `Le nom affiché dans l'en-tête de la boutique, jusqu'à ${MAX_SHOP_NAME} caractères.`],
          ["« Jeu »", "Minecraft. D'autres jeux viendront plus tard."],
          ["« Devise »", "La devise dans laquelle les joueurs paient. C'est dans celle-ci que vous fixez les prix des produits et que Stripe encaisse. Voir [Devises et langues](#currencies-languages)."],
          [
            "« Langue »",
            "La langue de la boutique, du panier, des messages et du paiement Stripe. Au départ, c'est la langue de votre navigateur, et choisir une devise comme PLN ou JPY suggère la langue correspondante, tant que vous n'en avez pas choisi une vous-même.",
          ],
          ["« Récapitulatif »", "Vérifiez tout et cliquez sur « Créer la boutique ». « Modifier » ramène à n'importe quelle étape."],
        ],
      },
      { type: "p", text: "Vous pourrez modifier le nom, la devise et la langue plus tard dans « Paramètres » de la boutique." },
      { type: "heading", text: "Après la création" },
      {
        type: "p",
        text: "Vous arrivez sur la page de la boutique. Elle affiche les gains totaux, le graphique des ventes, le chiffre d'affaires des dernières 24 heures, 7 et 30 jours, ainsi que la grille « Gérer » : « Produits », « Modes serveur », « Codes promo », « Bons d'achat », « Commandes », « Équipe », « MOTD » et « Paramètres ». « Modifier » ouvre les réglages et « Voir » ouvre la page de la boutique dans un nouvel onglet.",
      },
      {
        type: "note",
        text: "Une nouvelle boutique n'est pas encore ouverte. Sa page répond « not found » et le paiement est refusé tant que vous n'avez pas installé de thème. La bannière « Choisissez un thème » vous y conduit. Voir [Liste avant le lancement](#go-live).",
      },
      { type: "heading", text: "Combien de boutiques" },
      {
        type: "p",
        text: `Free inclut ${SHOP_LIMIT} boutique à vous, Pro jusqu'à ${PRO_LIMITS.shops} et Network n'a pas de limite d'offre, dans le cadre d'un usage raisonnable. Les boutiques que d'autres ont partagées avec vous ne comptent pas. En général, on crée une boutique par serveur ou par réseau. Les boutiques que vous avez déjà continuent de fonctionner après un passage à une offre inférieure ; vous ne pouvez simplement pas en ouvrir une autre.`,
      },
      {
        type: "p",
        text: "Si quickshop vous demande d'accepter les documents en vigueur, lisez ceux qui sont listés, cochez la case et continuez. Consulter, exporter vos données et supprimer votre compte ne l'exigent jamais.",
      },
    ],
  },
  {
    section: "Premiers pas",
    slug: "connect-stripe",
    title: "Connecter Stripe",
    summary: "Configurez les paiements avant de commencer à vendre.",
    blocks: [
      {
        type: "p",
        text: "Ouvrez « Portefeuille » dans le menu du tableau de bord et cliquez sur « Connecter Stripe ». Sur ses propres pages, Stripe vous demandera les informations de votre entreprise et de votre compte bancaire, puis vous renverra ici. Sans cela, vous ne pouvez rien vendre, car les paiements arrivent directement sur votre compte.",
      },
      {
        type: "table",
        columns: ["Statut", "Ce que cela signifie"],
        rows: [
          ["« Non connecté »", "Vous n'avez pas encore de compte Stripe. Cliquez sur « Connecter Stripe »."],
          ["« Configuration inachevée »", "Stripe a encore besoin d'informations. Cliquez sur « Terminer la configuration de Stripe » ; la page indique combien d'éléments Stripe attend."],
          [
            "« En cours d'examen »",
            "Les informations sont envoyées et Stripe les vérifie. Cela prend en général jusqu'à un jour et vous n'avez rien à faire. Un compte en mode test peut rester ici tant que vous ne le passez pas en mode production.",
          ],
          ["« Connecté »", "Vous pouvez vendre. La page affiche votre pays et la devise de vos versements."],
        ],
      },
      {
        type: "p",
        text: "La liste sous le statut suit « Informations de l'entreprise envoyées », « Paiements par carte activés » et « Versements vers votre banque activés ». « Tableau de bord Stripe » ouvre votre compte Stripe, où vous voyez les paiements, les remboursements, les litiges et les versements. Une fois connecté, l'interrupteur « FACTURES POUR LES ACHETEURS » plus bas active les factures Stripe pour vos ventes (voir [Factures et reçus](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop ne voit jamais les données de carte ni vos clés d'API Stripe. Un seul compte Stripe sert toutes vos boutiques. Les boutiques que vous aidez seulement à gérer en tant que membre de l'équipe encaissent sur le compte Stripe de leur propriétaire, pas sur le vôtre.",
      },
    ],
  },
  {
    section: "Premiers pas",
    slug: "go-live",
    title: "Liste avant le lancement",
    summary: "Tout ce dont la boutique a besoin avant que les joueurs commencent à acheter.",
    blocks: [
      {
        type: "steps",
        items: [
          "La page « Portefeuille » affiche Stripe comme « Connecté ».",
          "La boutique a un thème. Ouvrez « Thèmes », choisissez un thème et installez-le sur la boutique - c'est cela qui ouvre la boutique.",
          "Il y a au moins un produit avec des commandes et « Afficher dans la boutique » activé.",
          "Le plugin est installé, l'ID de la boutique et la clé d'API sont dans sa configuration, et /quickshop test répond « Connected to the API successfully. »",
          "« Paramètres » de la boutique affiche « Plugin connecté » dans la section « CONNEXION DE VOTRE SERVEUR ».",
          "Faites une livraison d'essai : générez un bon, utilisez-le sur la page de la boutique avec votre pseudo et regardez les commandes s'exécuter. Cela ne coûte rien et apparaît dans « Commandes » comme une commande gratuite.",
        ],
      },
      {
        type: "p",
        text: "Partagez ensuite le lien du bouton « Voir » de la page de la boutique : https://quickshop.kotelek.dev/shop/<l'ID de votre boutique>. Les aperçus de lien sur Discord et ailleurs affichent votre logo et le nom de votre boutique.",
      },
    ],
  },

  {
    section: "Votre boutique",
    slug: "shop-settings",
    title: "Réglages de la boutique",
    summary: "Chaque option de la page « Paramètres ».",
    blocks: [
      {
        type: "p",
        text: "Ouvrez la boutique et cliquez sur « Paramètres » (ou « Modifier »). Les modifications s'accumulent dans la barre en bas de l'écran : « Enregistrer les modifications » (ou Ctrl+S / Cmd+S) les enregistre, « Abandonner » les annule, et si vous quittez la page avec des modifications non enregistrées, une confirmation s'affiche.",
      },
      {
        type: "table",
        columns: ["Option", "Ce qu'elle fait", "Limites"],
        rows: [
          ["« Nom de la boutique »", "Affiché dans l'en-tête de la boutique et dans les aperçus de lien.", `Jusqu'à ${MAX_SHOP_NAME} caractères.`],
          ["« Logo »", "Affiché dans l'en-tête de la boutique et dans les aperçus de lien.", "PNG, JPG, WEBP ou GIF, jusqu'à 2 Mo."],
          ["« Devise »", "La devise dans laquelle les joueurs paient. En enregistrer une nouvelle convertit les prix de tous les produits, détails plus bas.", `L'une des ${CURRENCIES.length} devises prises en charge.`],
          [
            "« Langue de la boutique »",
            "Dans cette langue, les joueurs voient la boutique, le panier et le paiement Stripe. Les noms et descriptions des produits restent tels que vous les avez écrits.",
            `L'une des ${LOCALES.length} langues prises en charge.`,
          ],
          [
            "« Adresse du réseau »",
            "L'adresse publique que les joueurs saisissent, par exemple play.example.net. La boutique affiche alors le nombre de joueurs en ligne et le bouton « Copier l'IP ». Laissez vide pour masquer les deux.",
            `Jusqu'à ${MAX_NETWORK_ADDRESS} caractères.`,
          ],
        ],
      },
      { type: "heading", text: "Changer de devise" },
      {
        type: "p",
        text: "Enregistrer une nouvelle devise demande une confirmation, puis convertit les prix de tous les produits et les prix d'origine (barrés) au taux du jour, arrondis au centime (au yen entier pour JPY). Les joueurs voient aussitôt les nouveaux prix. Les anciennes commandes gardent leur devise. Les codes promo en pourcentage n'ont pas besoin d'être modifiés. Les prix des options, les prix promotionnels fixes, les codes à montant fixe, les paniers minimums et l'objectif mensuel sont aussi convertis.",
      },
      {
        type: "note",
        text: "Si le taux du jour ne peut pas être récupéré, rien n'est enregistré et le tableau de bord affiche « Today's exchange rate could not be loaded, so nothing was changed. » Réessayez dans quelques minutes.",
      },
      { type: "heading", text: "Thème" },
      {
        type: "p",
        text: "Le panneau « THÈME » montre le thème installé. Si le thème a plus d'une palette de couleurs, le propriétaire peut les changer ici et la boutique utilise aussitôt les nouvelles couleurs. « Changer de thème » ouvre la boutique de thèmes, et « Personnaliser l'apparence » ouvre la page Look de la boutique. Voir [Thèmes](#themes) et [Look](#look).",
      },
      { type: "heading", text: "Connecter votre serveur" },
      {
        type: "p",
        text: "Cette section vous guide dans la configuration du plugin : « Créer une clé pour cette boutique », « Copier l'identifiant », coller les deux valeurs dans la configuration du plugin, puis la commande /quickshop test. Le statut en dessous change quand le plugin se connecte à quickshop. Voir [Installer le plugin](#install-plugin).",
      },
      { type: "heading", text: "Supprimer la boutique" },
      {
        type: "p",
        text: "Seul le propriétaire voit « ZONE DE DANGER ». « Supprimer la boutique » supprime définitivement la boutique avec ses produits, ses modes de serveur, ses codes promo, ses bons, ses commandes et les images envoyées. Si vous voulez conserver l'historique des commandes, utilisez d'abord « Demander vos données » sur la page « Compte ». La suppression est refusée dans les cas suivants :",
      },
      {
        type: "list",
        items: [
          "une commande a un litige ouvert chez Stripe - attendez que Stripe le clôture ;",
          "une commande des 120 derniers jours, payante ou gratuite, n'est ni livrée ni remboursée - livrez-la d'abord, marquez-la comme livrée ou remboursez-la ;",
          "un paiement Stripe de cette boutique est encore ouvert ou attend un paiement différé, par exemple un virement bancaire - attendez qu'il soit réglé ou qu'il expire (les paiements expirent au bout d'environ 30 minutes).",
        ],
      },
    ],
  },
  {
    section: "Votre boutique",
    slug: "currencies-languages",
    title: "Devises et langues",
    summary: "La devise des joueurs et la langue dans laquelle ils lisent.",
    blocks: [
      { type: "heading", text: "Devises" },
      {
        type: "p",
        text: `Une boutique a une seule devise : ${CURRENCY_LIST}. Les joueurs paient toujours dans celle-ci - il n'y a pas de sélecteur de devise dans la boutique. Si elle diffère de la devise de vos versements, Stripe la convertit.`,
      },
      {
        type: "p",
        text: "Chaque commande payante, après les codes promo, doit atteindre au moins le minimum Stripe de la devise concernée. Le panier affiche le minimum tant que le total est plus bas, et le paiement répond « Le montant minimum de commande est de ... » suivi du montant. Une commande gratuite (code à 100 % ou bon) n'a pas de minimum. Le prix d'un produit doit rester dans les plages du tableau.",
      },
      {
        type: "table",
        columns: ["Devise", "Plus petite commande payante", "Prix d'un produit"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY n'a pas de subdivision : les prix sont en yens entiers.",
          "Si vous recevez vos versements Stripe dans une autre devise, Stripe convertit le total, et celui-ci doit aussi atteindre le minimum de cette devise (par exemple 2.00 PLN ou 15.00 CZK). Un total trop petit reçoit le message « Cette commande est inférieure au plus petit paiement que cette boutique peut accepter. Ajoutez d'autres articles. » Fixer les prix dans la devise de vos versements permet d'éviter cela.",
        ],
      },
      { type: "heading", text: "Langues" },
      { type: "p", text: `La boutique parle la langue définie dans « Paramètres » : ${LANGUAGE_LIST}. Les joueurs ne peuvent pas la changer.` },
      {
        type: "p",
        text: "Sont traduits : les boutons, le panier, les messages et les erreurs, ainsi que la page de paiement Stripe (pour l'ukrainien, Stripe choisit lui-même la langue). Ne sont pas traduits : tout ce que vous saisissez vous-même (nom de la boutique, produits, modes de serveur, MOTD), les e-mails de confirmation et les aperçus de lien. Les documents juridiques existent en anglais et en polonais ; les autres langues renvoient vers la version anglaise.",
      },
    ],
  },
  {
    section: "Votre boutique",
    slug: "team",
    title: "Inviter des personnes dans la boutique",
    summary: "Laissez votre équipe gérer la boutique sans partager votre connexion.",
    blocks: [
      {
        type: "p",
        text: `Ouvrez la boutique et cliquez sur « Équipe » (dans le menu de la boutique ou dans la grille « Gérer ») pour inviter quelqu'un à vous aider. Vous invitez par adresse e-mail ou par nom d'utilisateur Discord - celui avec le @ qui sert à se connecter, pas le nom affiché. Les places dans l'équipe dépendent de l'offre du propriétaire de la boutique : aucune avec Free, jusqu'à ${PRO_LIMITS.teamMembers} personnes par boutique avec Pro et ${NETWORK_LIMITS.teamMembers} avec Network, invitations en attente comprises. Les personnes déjà dans l'équipe y restent après un passage à une offre inférieure.`,
      },
      {
        type: "steps",
        items: [
          "Ouvrez la boutique, puis « Équipe ».",
          "Saisissez l'adresse e-mail ou le nom d'utilisateur Discord et cliquez sur « Inviter ».",
          "La personne invitée reçoit un e-mail avec un lien. S'il n'y a pas d'adresse où envoyer un e-mail, le lien est copié dans votre presse-papiers et vous l'envoyez vous-même. « Invitations en attente » affiche chaque lien avec un bouton de copie.",
          "La personne se connecte via Discord et accepte l'invitation. La boutique apparaît alors dans son tableau de bord avec la mention « Partagée avec vous ».",
        ],
      },
      {
        type: "p",
        text: "Une invitation ne fonctionne que pour la personne qu'elle désigne : une invitation par e-mail pour le compte Discord ayant cette adresse e-mail, une invitation par nom pour le compte ayant ce nom d'utilisateur Discord. Elle est valable 7 jours, jusqu'à son utilisation ou son retrait. Vous pouvez envoyer jusqu'à 20 invitations par heure.",
      },
      {
        type: "p",
        text: "Avec Pro, chaque membre de l'équipe gère toute la boutique : produits, modes de serveur, codes promo, bons, MOTD, commandes et remboursements. Avec Network, vous donnez à chaque personne un rôle qui décide de ce qu'elle peut faire, par exemple un support qui traite les commandes et les livraisons mais pas les produits. Une clé d'API créée par un membre de l'équipe fonctionne aussi pour cette boutique : il peut donc lancer le plugin sur son propre serveur.",
      },
      {
        type: "note",
        text: "Vous seul, le propriétaire, pouvez supprimer la boutique, changer son thème, sa palette ou son Look, marquer les commandes comme livrées à la main, et inviter ou retirer des personnes - votre offre, vos autres boutiques et vos versements Stripe restent à vous. Quand vous retirez quelqu'un sur la page « Équipe », son accès, y compris ses clés d'API pour cette boutique, prend fin immédiatement. Un membre de l'équipe peut aussi quitter la boutique de lui-même.",
      },
      { type: "heading", text: "Quand une invitation est refusée" },
      {
        type: "table",
        columns: ["Message", "Que faire"],
        rows: [
          ["« This invitation was sent to ... »", "La personne est connectée à un autre compte Discord. Elle doit se connecter avec le compte invité."],
          ["« Sign out and sign in with Discord again ... »", "quickshop n'a pas pu lire son nom d'utilisateur Discord actuel. Se reconnecter l'actualise."],
          ["« Plus d'un compte correspond à ce nom d'utilisateur Discord »", "Invitez cette personne par adresse e-mail."],
          ["« Cette invitation n'est plus valide »", "L'invitation a expiré, a été utilisée ou a été retirée. Envoyez-en une nouvelle."],
        ],
      },
    ],
  },
  {
    section: "Votre boutique",
    slug: "motd",
    title: "Message du jour (MOTD)",
    summary: "Nouveautés et liens en haut de la boutique.",
    blocks: [
      {
        type: "p",
        text: "Ouvrez la boutique et cliquez sur « MOTD ». Activez « Afficher dans ma boutique », remplissez les champs voulus et enregistrez (Ctrl+S / Cmd+S). L'aperçu montre le message sur ordinateur et sur téléphone. Rien ne s'affiche quand l'interrupteur est désactivé ou que tous les champs sont vides.",
      },
      {
        type: "table",
        columns: ["Champ", "Ce que c'est", "Limite"],
        rows: [
          ["« Surbrillance »", "Une courte ligne sur la bannière, avec un ton : « Info », « Succès », « Avertissement » ou « Danger ».", `${MOTD_LIMITS.highlight} caractères`],
          ["« Titre »", "Un titre sur une seule ligne.", `${MOTD_LIMITS.title} caractères`],
          [
            "« MESSAGE »",
            "Le texte principal. Prend en charge le **gras**, l'*italique*, [libellé](https://example.com) et les sauts de ligne ; tout le reste s'affiche en texte brut.",
            `${MOTD_LIMITS.body} caractères`,
          ],
          ["« AVIS »", "Une note plus petite, par exemple les horaires d'une maintenance. Prend en charge le gras, l'italique et les liens.", `${MOTD_LIMITS.notice} caractères`],
          ["« Liens »", "Des boutons, par exemple Discord ou Règlement.", `Jusqu'à ${MOTD_LIMITS.links}, libellés jusqu'à ${MOTD_LIMITS.linkLabel} caractères`],
        ],
      },
      { type: "note", text: "Seuls les liens https:// sont acceptés, sans nom d'utilisateur ni mot de passe dans l'adresse. L'endroit où le MOTD apparaît sur la page dépend du thème." },
    ],
  },

  {
    section: "Vente",
    slug: "add-products",
    title: "Ajouter des produits",
    summary: "Créez les objets que les joueurs peuvent acheter.",
    blocks: [
      { type: "p", text: `Dans la boutique, ouvrez « Produits » et cliquez sur « Ajouter un produit ». Un produit a besoin d'un nom, d'un prix et, en général, de commandes qui le délivrent. Free affiche jusqu'à ${FREE_LIMITS.activeProductsPerShop} produits dans une boutique et Pro jusqu'à ${PRO_LIMITS.activeProductsPerShop} ; Network n'a pas de limite d'offre. Les produits masqués ne comptent pas.` },
      {
        type: "table",
        columns: ["Champ", "Ce qu'il fait", "Limites"],
        rows: [
          ["« Name »", "Ce que voit le joueur, p. ex. « Grade VIP ».", `Obligatoire, jusqu'à ${PRODUCT_LIMITS.name} caractères.`],
          ["« Description »", "Affichée sous le nom dans la boutique. Les sauts de ligne sont conservés.", `Facultative, jusqu'à ${PRODUCT_LIMITS.description} caractères.`],
          ["« Image du produit »", "Affichée à côté du produit sur la page de la boutique.", "Facultative. PNG, JPG, WEBP ou GIF, jusqu'à 2 Mo."],
          [
            "« Mode serveur »",
            "Apparaît quand la boutique a des modes de serveur. Les commandes vont vers le serveur de ce mode. Par défaut : « Aucun mode précis, s'affiche dans Tous ».",
            "Voir [Modes de serveur et réseaux](#server-modes).",
          ],
          ["« Commandes »", "Les commandes de console qui délivrent l'achat. Voir [Commandes et variables](#commands).", `Jusqu'à ${PRODUCT_LIMITS.commands} commandes, ${PRODUCT_LIMITS.action} caractères au total.`],
          [
            "« Prix »",
            "Le prix d'une unité dans la devise de la boutique. Séparez les centimes par un point, p. ex. 9.99 ; JPY accepte les yens entiers. Le formulaire vous avertit quand une unité coûte moins que la plus petite commande payante.",
            "De la plus petite unité à environ 100 000 dollars américains dans votre devise, voir [Devises et langues](#currencies-languages).",
          ],
          ["« Prix d'origine »", "Affiché à côté du prix, barré, en cas de promotion.", "Facultatif, doit être supérieur au prix."],
          [
            "« Limite par commande »",
            "Le nombre maximal d'unités de ce produit dans une commande. Saisissez 1 pour les grades dont le joueur n'a besoin qu'une fois.",
            `Facultative, de 1 à ${PRODUCT_LIMITS.maxPerOrder}. Un champ vide autorise 64.`,
          ],
          ["« Afficher dans la boutique »", "Désactivé, le produit est masqué : les joueurs ne peuvent ni le voir ni l'acheter, mais ses bons fonctionnent toujours.", "Activé par défaut."],
        ],
      },
      { type: "p", text: "Un produit sans commandes peut être vendu, mais sa livraison ne fera rien sur le serveur - ne l'utilisez que pour des choses que vous remettez vous-même." },
      { type: "heading", text: "Gérer les produits" },
      {
        type: "list",
        items: [
          "La page « Produits » montre chaque produit avec son prix, son prix promotionnel, sa première commande et les repères « Masqué » et « Max » (limite par commande). La recherche trouve les produits par nom ou par commande.",
          "« Modifier » ouvre le formulaire. « Dupliquer » en haut du formulaire ouvre une copie avec les champs remplis et la mention « (copie) » dans le nom ; la copie n'est créée qu'après l'enregistrement.",
          "Un changement de prix arrive aussitôt dans la boutique. Un joueur qui a déjà l'article dans son panier paiera le nouveau prix sur la page Stripe.",
          "Masquer ou supprimer un produit le retire aussitôt de la vente. Un joueur qui l'a dans son panier verra « Plus disponible et retiré de votre panier » et pourra payer le reste.",
          "Supprimer un produit supprime aussi ses bons. Les commandes passées restent, et celles qui ne sont pas encore livrées seront quand même livrées avec les commandes qu'avait le produit à l'achat.",
        ],
      },
    ],
  },
  {
    section: "Vente",
    slug: "import",
    title: "Importer depuis Tebex ou CraftingStore",
    summary: "Transférez vos catégories et vos paquets en quelques minutes.",
    blocks: [
      {
        type: "p",
        text: "Vous venez de Tebex ou de CraftingStore ? Ouvrez « Produits » dans la boutique et cliquez sur « Importer ». quickshop lit votre catalogue avec votre clé, vous montre ce qu'il a trouvé et copie les paquets choisis dans la boutique sous forme de produits masqués.",
      },
      {
        type: "steps",
        items: [
          "Choisissez Tebex ou CraftingStore et collez la clé. Pour Tebex, c'est le « Public token » du tableau de bord de créateur, dans « Developers », « API keys ». Pour CraftingStore, c'est le jeton d'un de vos serveurs, dans « Servers » de son tableau de bord.",
          "Cliquez sur « Charger les packages ». La liste affiche le nom, le prix, la description et l'image de chaque paquet, regroupés par catégorie, ainsi que ce que quickshop ne peut pas copier.",
          "Cochez les paquets voulus et cliquez sur « Importer ». Les paquets qui portent le même nom qu'un produit déjà présent dans la boutique sont décochés au départ.",
          "La page suivante indique ce dont chaque produit a encore besoin. Ouvrez-les un par un, ajoutez les commandes, vérifiez le prix et activez « Afficher dans la boutique ».",
        ],
      },
      { type: "heading", text: "Ce qui est copié" },
      {
        type: "table",
        columns: ["Dans l'ancienne boutique", "Dans quickshop"],
        rows: [
          ["Nom du paquet", `Nom du produit, jusqu'à ${PRODUCT_LIMITS.name} caractères.`],
          ["Prix", "Le même nombre. Il n'est pas converti si l'ancienne boutique utilisait une autre devise : vérifiez-le."],
          ["Description", `Texte brut sans mise en forme (les sauts de ligne et les puces sont conservés), jusqu'à ${PRODUCT_LIMITS.description} caractères.`],
          ["Image", "Copiée dans quickshop quand Tebex ou CraftingStore l'héberge chez eux et qu'il s'agit d'un PNG, JPG, WEBP ou GIF jusqu'à 2 Mo."],
          [
            "Catégorie",
            "Un mode de serveur du même nom (jusqu'à 40 caractères) et sans adresse interne, de sorte que n'importe quel serveur peut le livrer. Une sous-catégorie devient un mode « Catégorie / Sous-catégorie », et un mode existant du même nom est réutilisé. Une boutique peut avoir jusqu'à 30 modes ; les produits au-delà de cette limite arrivent sans mode. Désactivez cette option pour importer sans modes.",
          ],
          ["Quantité désactivée (Tebex)", "Limite par commande égale à 1."],
        ],
      },
      { type: "heading", text: "Ce que vous complétez à la main" },
      {
        type: "list",
        items: [
          "Les commandes. Ni Tebex ni CraftingStore ne partagent les commandes des paquets avec d'autres applications : chaque produit arrive donc sans commande. Voir [Commandes et variables](#commands) ; le pseudo de l'acheteur est {player}.",
          "Les abonnements. quickshop vend des achats uniques : les paquets Tebex disponibles uniquement en abonnement ne sont donc pas importés ; les paquets vendus des deux façons arrivent comme achats uniques.",
          "Les paquets gratuits, les paquets sans prix et les prix hors de la plage de votre boutique ne sont pas importés. Offrez les objets gratuits avec un bon ou un code promo à 100 %.",
          "Les options, les variables, les limites par joueur, les promotions et les remises ne sont pas copiées.",
          "Les images hébergées ailleurs ne sont pas copiées. Envoyez-les dans le formulaire du produit.",
          "Les paquets des catégories dynamiques de Tebex, que Tebex ne montre pas aux autres applications.",
        ],
      },
      {
        type: "note",
        text: `La clé ne sert qu'à cet import. quickshop ne l'enregistre ni ne la journalise, et ne modifie rien dans votre ancienne boutique. Les produits importés restent masqués tant que vous n'activez pas « Afficher dans la boutique » : les joueurs ne verront donc jamais un produit sans commandes. Jusqu'à ${MAX_IMPORT_PACKAGES} paquets par import.`,
      },
    ],
  },
  {
    section: "Vente",
    slug: "commands",
    title: "Commandes et variables",
    summary: "Ce qui s'exécute sur le serveur quand une commande est livrée.",
    blocks: [
      {
        type: "p",
        text: `Un produit a jusqu'à ${PRODUCT_LIMITS.commands} commandes de console. Elles s'exécutent de haut en bas dans la console du serveur, une fois par unité achetée : un panier avec 3 clés de coffre exécute 3 fois la commande de la clé. Omettez la barre oblique au début - l'éditeur la signale et propose de la retirer.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variables" },
      { type: "p", text: "Tapez { dans une commande ou ouvrez « Variables » pour insérer une variable. Sous chaque commande, l'éditeur montre comment elle s'exécutera avec des valeurs d'exemple." },
      {
        type: "table",
        columns: ["Variable", "Est remplacée par", "Exemple"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_FR[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} est renseigné par le plugin sur votre serveur ; {{player}} et %player% fonctionnent aussi. Les autres sont renseignées par quickshop au moment de la commande, et fonctionnent donc avec toutes les versions du plugin. {price} a deux décimales (aucune pour JPY). Tout le reste entre accolades est envoyé exactement tel que vous l'écrivez, et l'éditeur vous en avertit.",
      },
      { type: "heading", text: "Modèles" },
      {
        type: "p",
        text: "Les modèles (« Préréglages ») insèrent une commande toute prête, avec en sélection la partie que vous changez d'habitude : il suffit de commencer à taper. Ils exigent le plugin indiqué à côté sur votre serveur. Les noms sont ceux du tableau de bord.",
      },
      {
        type: "table",
        columns: ["Modèle", "Plugin", "Commande"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Raccourcis dans l'éditeur" },
      {
        type: "list",
        items: [
          "Entrée ajoute une nouvelle commande en dessous et coupe la ligne à l'endroit du curseur. Retour arrière dans une commande vide la supprime.",
          "Alt+flèche haut et Alt+flèche bas déplacent une commande ; les boutons fléchés font la même chose.",
          "Coller plusieurs lignes crée une commande par ligne.",
          "Ctrl+Entrée ou Cmd+Entrée enregistre le produit.",
          "Les tabulations et autres caractères de contrôle sont rejetés.",
        ],
      },
      { type: "note", text: "Les commandes sont copiées dans chaque commande au moment où elle est passée. Modifier ensuite le produit ne change pas les commandes qui attendent déjà leur livraison." },
    ],
  },
  {
    section: "Vente",
    slug: "promo-codes",
    title: "Codes promo",
    summary: "Accordez des réductions avec des codes.",
    blocks: [
      { type: "p", text: "Ouvrez « Codes promo » dans la boutique. Remplissez « Code », « Réduction % » et, si vous voulez, « Utilisations max. », puis créez le code. Il fonctionne aussitôt dans la boutique." },
      {
        type: "table",
        columns: ["Champ", "Règles"],
        rows: [
          ["« Code »", `Jusqu'à ${MAX_CODE_LENGTH} caractères, sans espaces, unique dans la boutique. Enregistré en majuscules ; les joueurs peuvent le saisir avec n'importe quelle casse.`],
          ["« Réduction % »", "Un nombre entier de 1 à 100."],
          ["« Utilisations max. »", `Vide : sans limite ; sinon de 1 à ${MAX_USES}. Une utilisation est comptée quand un paiement avec le code démarre, et elle est rendue si ce paiement expire sans être réglé.`],
        ],
      },
      {
        type: "p",
        text: "Chaque code a le statut « Actif » ou « Épuisé » et une barre d'utilisation. « Modifier » change la réduction et la limite d'utilisations ; supprimer un code le désactive aussitôt. Un code peut avoir une date de fin ; s'il n'en a pas, supprimez-le quand la promotion se termine.",
      },
      { type: "heading", text: "Au paiement" },
      {
        type: "list",
        items: [
          "Les joueurs saisissent le code dans le champ « Code promo (facultatif) » du panier. La réduction apparaît sur la page de paiement Stripe.",
          "Un pourcentage est retiré de chaque produit du panier, avec un arrondi par unité. Avec Pro et Network, un code peut aussi retirer un montant fixe ou ne s'appliquer qu'à certains produits ou certaines catégories.",
          "Un code à 100 % rend la commande gratuite : elle passe outre Stripe, n'a pas de minimum et part aussitôt en livraison.",
          "Dans les autres cas, le total après réduction doit toujours atteindre la plus petite commande payante de votre devise.",
        ],
      },
      { type: "heading", text: "Codes à utilisations limitées" },
      {
        type: "p",
        text: "Quand un joueur démarre un paiement avec un code, une utilisation est réservée pour lui pendant environ 30 minutes : le code ne sera donc jamais utilisé plus souvent que la limite ne le permet. Un paiement abandonné rend l'utilisation quand Stripe le fait expirer. Pour un code limité, un acheteur, reconnu à son adresse réseau, ne peut démarrer qu'un paiement avec ce code par demi-heure (deux pour les codes d'au moins 20 utilisations), réglé ou non ; la tentative suivante verra « Vous avez déjà un paiement en cours avec ce code. Terminez-le ou réessayez plus tard. » Les paiements avec un code limité ne proposent que des moyens confirmés immédiatement, sans virements ni bons qui se règlent en plusieurs jours.",
      },
      { type: "note", text: "C'est pourquoi un code à 1 utilisation peut sembler épuisé pendant une demi-heure au plus, quand quelqu'un reste sur la page Stripe sans payer." },
    ],
  },
  {
    section: "Vente",
    slug: "vouchers",
    title: "Bons",
    summary: "Des codes à usage unique qui offrent un produit.",
    blocks: [
      { type: "p", text: "Un bon est un code à usage unique qui offre une unité d'un produit. Il est utile pour les concours, les événements et pour dépanner les joueurs." },
      {
        type: "steps",
        items: [
          "Ouvrez « Bons d'achat » dans la boutique. La boutique doit avoir au moins un produit.",
          "Choisissez « Produit » et « Combien », jusqu'à 50 d'un coup, puis cliquez sur « Générer ».",
          "Copiez un code ou tous les nouveaux codes d'un coup et distribuez-les. Les codes ressemblent à ceci : VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Les joueurs les utilisent sur la page de votre boutique : « Utiliser un bon », puis le code et le pseudo en jeu. Aucun paiement n'est nécessaire. quickshop enregistre une commande gratuite, et le plugin la livre comme toutes les autres, en exécutant une fois les commandes du produit.",
      },
      {
        type: "list",
        items: [
          "Chaque code ne fonctionne qu'une fois. La liste affiche « Prêt » ou « Utilisé » et par qui ; filtrez par « Toutes », « Non utilisé » ou « Utilisé ».",
          "Les bons fonctionnent aussi pour les produits masqués : les récompenses peuvent donc rester hors de la boutique.",
          "Supprimer un bon le désactive aussitôt. Supprimer un produit supprime ses bons.",
          "La boutique doit être ouverte (elle a besoin d'un thème) pour que les bons puissent être utilisés.",
        ],
      },
    ],
  },
  {
    section: "Vente",
    slug: "storefront",
    title: "La page de votre boutique",
    summary: "Ce que les joueurs voient et font dans la boutique.",
    blocks: [
      {
        type: "p",
        text: `Votre boutique est accessible à l'adresse /shop/<l'ID de votre boutique>${DOMAINS ? " et peut aussi fonctionner sur votre propre domaine (voir [Domaine personnalisé](#custom-domain))" : ""}. La mise en page dépend du thème. Les sections sont le slogan, l'adresse du serveur avec le nombre de joueurs, le MOTD, les produits (avec une navigation par modes de serveur si vous en utilisez) et les meilleurs acheteurs.`,
      },
      { type: "heading", text: "Acheter" },
      {
        type: "steps",
        items: [
          "Le joueur ajoute des produits au panier. Le bouton + s'arrête à la limite par commande du produit.",
          "Dans le panier, il saisit son pseudo en jeu et, s'il en a un, un code promo, puis clique sur « Payer ».",
          "Il paie sur la page de paiement Stripe, dans la langue et la devise de votre boutique, avec les [moyens de paiement](#payment-methods) que Stripe lui propose.",
          "De retour dans la boutique, il voit « Commande terminée. Vos articles seront livrés en jeu après confirmation du paiement. » La commande est enregistrée dès que Stripe confirme le paiement, même si le joueur ferme l'onglet, et quickshop envoie à l'acheteur un e-mail de confirmation avec le lien vers le reçu Stripe (et vers la facture quand « FACTURES POUR LES ACHETEURS » est activé).",
          "Le plugin livre l'achat sur votre serveur, en général en quelques secondes. Voir [Comment fonctionne la livraison](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "Le pseudo doit comporter de 3 à 16 lettres, chiffres ou tirets bas - comme les noms de Java Edition. La boutique le vérifie avant le paiement ou l'utilisation d'un bon, dans la langue de la boutique ; les noms Bedrock avec des espaces ou un point au début sont refusés.",
          "Tant que le total du panier est inférieur à la plus petite commande payante de votre devise, la fenêtre de paiement l'indique.",
          "Une commande peut contenir jusqu'à 20 produits différents et jusqu'à 64 unités de chacun.",
          "Le panier est enregistré dans le navigateur du joueur : il est conservé quand la page est actualisée.",
          "Quand vous utilisez des modes de serveur, un même panier peut contenir des produits de modes ayant des adresses de serveur différentes. La commande est alors divisée en une partie par serveur, et le plugin de chaque serveur ne livre que sa partie : définissez donc serverInternalIp sur chaque backend.",
          "Les paiements qui se confirment en plusieurs jours, par exemple les prélèvements, sont livrés quand Stripe les confirme.",
        ],
      },
      { type: "heading", text: "Meilleurs acheteurs" },
      {
        type: "p",
        text: "La section « Meilleurs acheteurs » montre les cinq joueurs qui ont le plus dépensé dans la boutique, avec leurs skins et leurs totaux dans la devise de la boutique. Les commandes remboursées et les commandes réglées dans une devise que la boutique n'utilise plus ne comptent pas. La visibilité de cette section dépend du thème.",
      },
      { type: "heading", text: "Mentions en petits caractères" },
      {
        type: "p",
        text: "Le pied de page de chaque boutique contient la phrase « quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft. » (en anglais, dans la formulation exigée par Mojang) et des liens vers les conditions, la politique de confidentialité et la politique de cookies. À côté du bouton de paiement, le joueur apprend qu'il achète auprès de vous, le propriétaire de la boutique, et que quickshop gère le paiement.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Vente",
    slug: "themes",
    title: "Thèmes",
    summary: "Changez l'apparence de votre boutique.",
    blocks: [
      {
        type: "p",
        text: "Ouvrez « Thèmes » dans le menu du tableau de bord pour parcourir la boutique de thèmes. Cherchez par nom, auteur, description ou tag, filtrez par « Toutes », « Gratuits », « Premium », « Utilisé » ou par tag, et triez par « Recommandés », « Nom de A à Z » ou « Version la plus récente ».",
      },
      {
        type: "p",
        text: "Ouvrez un thème pour voir les captures d'écran, l'aperçu en direct et la comparaison côte à côte (« Comparer côte à côte »). Dans « INSTALLER SUR UNE BOUTIQUE », choisissez la boutique et, si le thème en a une, la palette de couleurs, puis confirmez. La boutique change aussitôt ; les produits, les commandes et les réglages restent inchangés.",
      },
      {
        type: "list",
        items: [
          "Installer un premier thème ouvre la nouvelle boutique aux joueurs.",
          "Seul le propriétaire de la boutique peut installer un thème ou changer la palette. Les membres de l'équipe peuvent voir l'aperçu mais pas installer.",
          `Une palette est un autre jeu de couleurs pour la même mise en page. Un thème a une palette par défaut et jusqu'à ${MAX_PALETTES} supplémentaires. Vous changez de palette à tout moment dans « Paramètres » de la boutique.`,
          "Un thème marqué « Retiré » continue de fonctionner là où il est installé, mais une fois remplacé par un autre, il n'est plus possible d'y revenir.",
        ],
      },
      { type: "heading", text: "Thèmes premium" },
      {
        type: "p",
        text: "Les thèmes marqués « Premium » dans la boutique de thèmes, aujourd'hui Forge, Nebula, Obsidian, Prism et Realm, sont inclus dans les offres Pro et Network du compte du propriétaire de la boutique, qu'elles soient payées ou offertes.",
      },
      {
        type: "list",
        items: [
          "Les comptes Free peuvent les ouvrir, voir l'aperçu en direct et les comparer, mais pas les installer.",
          "Aucune offre ne permet d'utiliser un thème premium comme point de départ dans « Concevez le vôtre », et un brouillon commencé à partir d'un tel thème ne peut pas être soumis.",
          "Look fonctionne sur les thèmes premium comme sur n'importe quel autre.",
          "Quand l'offre payée du propriétaire se termine, ses boutiques gardent le thème premium mais affichent l'apparence par défaut tant que le propriétaire n'a pas de nouveau Pro ou Network.",
          "Il en va de même quand un Pro ou un Network offert se termine.",
        ],
      },
      { type: "note", text: "Une boutique dont l'auteur a supprimé le thème continue elle aussi de fonctionner avec l'apparence par défaut. Vous pouvez installer un autre thème à tout moment." },
    ],
  },
  {
    section: "Vente",
    slug: "look",
    title: "Apparence (Look)",
    summary: "Adaptez la boutique à vos goûts sur n'importe quel thème.",
    blocks: [
      {
        type: "p",
        text: "Ouvrez « Apparence » dans le menu de la boutique ou « Personnaliser l'apparence » dans « Paramètres » de la boutique. Look modifie cette seule boutique par-dessus le thème, sans construire de thème personnalisé, et fonctionne avec tous les thèmes, premium compris, dans toutes les offres. Seul le propriétaire de la boutique peut le modifier ; les membres de l'équipe le voient en lecture seule.",
      },
      {
        type: "list",
        items: [
          "« Couleurs » : les palettes du thème ainsi que vos propres couleurs d'accent et de mise en valeur. Pour l'accent, vous voyez sa lisibilité sur le fond de la page.",
          "« Typographie » : les polices du texte et des titres.",
          "« En-tête » : le style de l'en-tête, l'en-tête fixe et le style de la section d'accueil.",
          "« Produits » : la mise en page, le nombre de colonnes, le style des cartes, la carte produit et l'étiquette de prix.",
          "« Navigation et boutons » : la navigation par catégories, le style et la forme des boutons.",
          "« Sections » : l'ordre des sections de la boutique.",
          "« Pied de page et animations » : le style du pied de page et les animations d'entrée.",
        ],
      },
      {
        type: "p",
        text: "L'aperçu à côté des réglages est votre vraie boutique avec vos produits, sur ordinateur ou sur téléphone. Les modifications s'y voient aussitôt, et les joueurs ne les voient qu'après un clic sur « Enregistrer » (Ctrl+S). « Défaut du thème » à côté d'un réglage rétablit la valeur du thème ; « Tout réinitialiser » efface toutes les modifications. Si vous quittez avec des modifications non enregistrées, une confirmation s'affiche.",
      },
      { type: "note", text: "Votre Look est conservé quand vous changez de palette et quand le thème est mis à jour. Il s'applique au thème que la boutique utilise à ce moment-là : après un changement de thème, repassez donc dans Look." },
    ],
  },
  {
    section: "Vente",
    slug: "theme-editor",
    title: "Concevoir votre propre thème",
    summary: "Construisez un thème et soumettez-le à la boutique de thèmes.",
    blocks: [
      {
        type: "p",
        text: "Cliquez sur « Concevez le vôtre » dans la boutique de thèmes. Les brouillons ne sont visibles que par vous et ne modifient jamais une boutique en service ; vous pouvez en avoir jusqu'à 20. Commencez par « Vide » ou par un thème gratuit. Les thèmes premium ne peuvent être un point de départ dans aucune offre, et un brouillon commencé à partir d'un tel thème ne peut pas être soumis.",
      },
      {
        type: "p",
        text: "L'éditeur regroupe toutes les options : « Détails » (nom, slug, description, version, tags), « Couleurs », « Palettes », « Typographie », « Mise en page » (en-tête, section d'accueil, mise en page et colonnes des produits, ordre des sections), « Composants » (boutons, champs, cartes, arrondis, mouvement), « Adaptatif » et « CSS personnalisé ». L'aperçu à côté utilise des produits d'exemple aux largeurs ordinateur, tablette et téléphone. Les modifications s'enregistrent toutes seules, Ctrl+S / Cmd+S enregistre tout de suite, et « Revenir à la base » revient au thème dont le brouillon est parti.",
      },
      { type: "heading", text: "Règles du CSS personnalisé" },
      {
        type: "list",
        items: [
          "Chaque sélecteur commence par .qs-store et utilise les classes de la boutique elle-même. Pas d'id, pas de * et pas de !important.",
          "Interdits : url(), @import, @font-face, position fixed ou sticky, content avec des guillemets et tout ce qui charge des fichiers.",
          "@media est la seule règle @, avec au maximum 4 requêtes dans une même règle. Les règles @ ne peuvent pas être imbriquées.",
          "Jusqu'à 64 Ko de CSS. Les erreurs sont listées sous l'éditeur avec ce qu'il faut corriger.",
        ],
      },
      { type: "heading", text: "Comment arriver dans la boutique de thèmes" },
      {
        type: "p",
        text: "Un brouillon ne peut pas être installé directement sur une boutique. Connectez GitHub (« Connecter GitHub »), puis « Soumettre pour examen » : quickshop ouvre une pull request vers le dépôt public quickshop-themes sous votre nom GitHub. Le thème passe par « Soumis », « En cours d'examen », « Approuvé » et « Publié » ; un refus arrive avec une note et déverrouille le brouillon pour modification. Une fois publié, c'est un thème gratuit de la boutique que chacun, vous compris, peut installer. « Actualiser le statut » dans « Mes soumissions » vérifie la pull request ; la fermer sur GitHub retire la soumission.",
      },
      {
        type: "p",
        text: "Pour retirer un thème, supprimez-le de vos brouillons ou utilisez « Demander la suppression » dans « Mes soumissions ». Un thème publié disparaît aussitôt de la boutique de thèmes et est supprimé après confirmation par un administrateur ; les boutiques qui l'utilisent passent à l'apparence par défaut.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Plateformes prises en charge",
    summary: "Les serveurs, proxys et versions sur lesquels le plugin fonctionne.",
    blocks: [
      {
        type: "p",
        text: "Un seul fichier JAR du plugin couvre toutes les plateformes prises en charge. Il est compilé pour Java 8 et se charge donc aussi bien sur les anciens serveurs que sur les récents ; seule la partie pour Velocity exige Java 17. Seul Minecraft Java Edition est pris en charge.",
      },
      {
        type: "table",
        columns: ["Plateforme", "Versions", "Où l'installer"],
        rows: [
          ["Spigot et Paper, et leurs forks", "Minecraft 1.8.8 et plus récent", "Sur chaque serveur qui livre des commandes."],
          ["Folia", "1.20.1 et plus récent", "Sur chaque serveur qui livre des commandes. Le plugin détecte Folia tout seul et utilise ses schedulers."],
          ["Velocity", "Compilé pour l'API Velocity 3.4, Java 17", "Facultatif, sur le proxy, pour les produits dont les commandes sont des commandes de proxy. Les serveurs backend ont toujours besoin du plugin."],
          ["BungeeCord et Waterfall", "Pas de plugin sur le proxy", "Pas sur le proxy. Installez-le sur chaque serveur backend."],
        ],
      },
      {
        type: "p",
        text: "La boutique n'accepte que les pseudos Java Edition : de 3 à 16 lettres, chiffres ou tirets bas. Les noms avec des espaces ou un point au début, fréquents chez les joueurs Bedrock, sont refusés.",
      },
      { type: "heading", text: "Réseaux BungeeCord et Waterfall" },
      {
        type: "steps",
        items: [
          "Ne touchez pas au proxy. Il n'existe pas de version du plugin pour BungeeCord ni pour Waterfall.",
          "Placez le même fichier JAR dans le dossier plugins de chaque serveur backend qui doit livrer des commandes, avec le même shopId et la même clé d'API sur chacun.",
          "Dans la boutique, ajoutez un mode de serveur pour chaque backend avec son adresse interne, et réglez serverInternalIp sur chaque backend à cette adresse.",
          "Attribuez un mode à chaque produit pour que chaque commande s'exécute sur son backend. Voir [Modes de serveur et réseaux](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Les commandes s'exécutent toujours dans la console du serveur backend. Une récompense pour tous les serveurs du réseau exige une commande qui fonctionne depuis le backend, par exemple une commande LuckPerms quand LuckPerms partage ses données entre vos backends.",
      },
      { type: "heading", text: "Réseaux Velocity" },
      {
        type: "p",
        text: "Installez le plugin sur chaque backend, comme ci-dessus. Vous pouvez aussi placer le même fichier JAR sur le proxy Velocity pour les produits dont les commandes sont des commandes de proxy, et donner un mode propre au proxy. Voir [Installer le plugin](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Installer le plugin",
    summary: "Connectez votre serveur à quickshop.",
    blocks: [
      {
        type: "p",
        text: "Le plugin tourne sur votre serveur, demande régulièrement à quickshop les commandes payées et exécute leurs commandes. Un seul fichier JAR fonctionne sur Spigot, Paper et leurs forks à partir de Minecraft 1.8.8, sur Folia à partir de 1.20.1 et sur les proxys Velocity (compilé pour l'API Velocity 3.4, Java 17). Pour BungeeCord et Waterfall, installez-le sur les serveurs backend, pas sur le proxy (voir [Plateformes prises en charge](#platforms)). Vous le téléchargez avec le bouton « Télécharger » de la page de la boutique ou depuis les versions du plugin sur GitHub.",
      },
      {
        type: "steps",
        items: [
          "Placez le fichier JAR dans le dossier plugins du serveur et démarrez le serveur une fois pour qu'il crée plugins/quickshop/config.yml.",
          "Créez une clé d'API : « Créer une clé pour cette boutique » sur la page « Paramètres » de la boutique (valable seulement pour cette boutique) ou « Nouvelle clé » sur la page « Compte » (valable pour toute boutique que vous possédez ou aidez à gérer). Copiez-la tout de suite - elle n'est affichée qu'une fois.",
          "Copiez l'ID de la boutique avec le bouton « Copier l'identifiant » sur la même page « Paramètres ».",
          "Collez les deux dans config.yml comme shopId et apiKey.",
          "Tapez /quickshop reload ou redémarrez le serveur.",
          "Tapez /quickshop test. La réponse « Connected to the API successfully. » signifie que c'est prêt.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<la clé copiée>'" },
      {
        type: "p",
        text: "/quickshop test exige la permission quickshop.test, que les opérateurs ont par défaut, et fonctionne aussi depuis la console. « Couldn't connect. Check your shopId and apiKey. » signifie que quickshop a refusé cette paire : la clé est erronée ou supprimée, l'ID de la boutique contient une faute de frappe, ou la clé appartient à une autre boutique. Le même message apparaît quand quickshop répond par une erreur ; si les deux sont corrects, réessayez donc un peu plus tard. Plus de 20 tests par minute pour une même boutique donnent « quickshop is rate limiting this shop right now. » avec le temps d'attente à respecter.",
      },
      {
        type: "p",
        text: "« Paramètres » et la page « Compte » indiquent quand le plugin s'est connecté pour la dernière fois à quickshop : « Plugin connected, last seen ... », « Last contact ... » (il y a plus d'un jour, donc le serveur est probablement éteint) ou « Aucun plugin ne s'est encore connecté ». Une clé marquée « Jamais utilisée » n'a jamais atteint quickshop.",
      },
      {
        type: "note",
        text: "Gardez la clé d'API secrète. quickshop n'en conserve que l'empreinte : la clé complète n'est donc visible qu'une fois. Si vous la perdez, supprimez-la sur la page « Compte » et créez-en une nouvelle.",
      },
      { type: "heading", text: "Sur un proxy Velocity" },
      {
        type: "p",
        text: "Le même fichier JAR fonctionne aussi sur le proxy, pour les produits dont les commandes sont des commandes de proxy, par exemple lpv user {player} parent add vip pour LuckPerms sur Velocity. Les serveurs backend continuent de livrer leurs commandes avec le fichier JAR dans leur propre dossier plugins.",
      },
      {
        type: "steps",
        items: [
          "Placez le fichier JAR dans le dossier plugins du proxy et démarrez le proxy une fois pour qu'il crée plugins/quickshop/config.yml.",
          "Renseignez shopId et apiKey de la même façon. Le proxy peut utiliser la même clé que les backends.",
          "Tapez /quickshopv reload, puis /quickshopv test.",
        ],
      },
      { type: "p", text: "Le proxy exécute chaque commande dans sa propre console. Quand les backends livrent aussi des commandes, donnez au proxy un mode de serveur propre, voir [Modes de serveur et réseaux](#server-modes)." },
      {
        type: "note",
        text: "Sur Folia, rien de plus à régler : le plugin détecte Folia tout seul et utilise ses schedulers de région. Folia exécute chaque commande de console dans la région globale : une commande de produit qui modifie quelque chose chez un joueur doit donc gérer Folia elle-même.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Configuration du plugin",
    summary: "Chaque option de config.yml et chaque commande.",
    blocks: [
      {
        type: "p",
        text: "La configuration se trouve dans plugins/quickshop/config.yml. Les clés manquantes ou mal saisies reviennent à leur valeur par défaut au démarrage et après /quickshop reload, qui applique aussi aussitôt le nouvel intervalle de vérification. Sur Velocity, le plugin n'écrase jamais config.yml : vos commentaires sont donc conservés ; une clé manquante ou erronée est inscrite dans le journal au démarrage et après /quickshopv reload, et le plugin utilise la valeur par défaut.",
      },
      {
        type: "table",
        columns: ["Clé", "Ce qu'elle fait", "Par défaut"],
        rows: [
          ["shopId", "La boutique pour laquelle ce serveur livre des commandes. Copiez-le depuis « Paramètres » de la boutique.", "vide"],
          ["apiKey", "La clé d'API de cette boutique. Tant que l'un des deux est vide, le plugin ne demande rien.", "vide"],
          [
            "serverInternalIp",
            "Uniquement dans les réseaux : l'adresse interne du mode de ce serveur, exactement comme dans le mode, p. ex. 10.0.0.5:25565, ou proxy sur le proxy Velocity qui livre des commandes. Sur un serveur seul, laissez vide.",
            "vide",
          ],
          ["checkIntervalSeconds", "La fréquence des demandes de nouvelles commandes, en secondes.", "5, minimum 3"],
          [
            "deliverToOfflinePlayers",
            "true livre aussi quand l'acheteur est hors ligne ; false garde la commande jusqu'à ce que l'acheteur soit en ligne : sur Spigot, Paper et Folia sur ce serveur, sur Velocity sur n'importe quel serveur du réseau. Voir [Comment fonctionne la livraison](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true annonce l'achat à tout le monde, sur Velocity à chaque joueur du réseau ; false n'informe que l'acheteur, et personne s'il est hors ligne.", "true"],
          ["boughtMessage", "Les lignes envoyées à l'achat. %player% est l'acheteur et %item% le produit. Une liste vide n'envoie rien.", "message de 4 lignes"],
          ["debug", "Plus de détails dans le journal du serveur.", "false"],
          ["update-check.enabled", "Cherche une version plus récente du plugin sur GitHub. Les résultats ne vont qu'à la console.", "true"],
          ["update-check.interval-hours", "Les heures entre deux vérifications ; 0 ne vérifie qu'au démarrage.", "24, de 1 à 720"],
          ["update-check.download", "Télécharge en plus un fichier JAR plus récent dans plugins/quickshop/updates/ et le vérifie. Vous le remplacez à la main.", "false"],
        ],
      },
      { type: "heading", text: "Commandes" },
      {
        type: "table",
        columns: ["Commande", "Ce qu'elle fait", "Permission"],
        rows: [
          ["/quickshop help", "Liste les commandes. /qs est un alias plus court de /quickshop.", "aucune"],
          ["/quickshop test", "Vérifie que shopId et apiKey forment une paire valide.", "quickshop.test (opérateurs)"],
          ["/quickshop reload", "Recharge config.yml.", "quickshop.reload (opérateurs)"],
          ["/quickshopv help, test, reload", "Les mêmes commandes sur le proxy Velocity, pour qu'elles ne masquent jamais /quickshop sur les backends. /qsv est un alias plus court.", "les mêmes permissions"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin donne les deux permissions. Velocity n'a pas d'opérateurs : accordez-les-y avec un plugin de permissions, par exemple LuckPerms ; la console du proxy peut toujours exécuter ces commandes. Le plugin se connecte toujours à https://quickshop.kotelek.dev ; il n'y a pas d'adresse à régler. L'ancienne clé apiBaseUrl est ignorée, et Spigot, Paper et Folia la suppriment en plus de la configuration.",
      },
      { type: "heading", text: "Mises à jour" },
      {
        type: "p",
        text: "Quand update-check.enabled est activé, le plugin interroge GitHub pour la dernière version du plugin quickshop, en ignorant les versions de test, et n'écrit dans la console que s'il y en a une plus récente. Rien ne change tout seul.",
      },
      {
        type: "p",
        text: "Avec update-check.download: true, le plugin télécharge en plus le nouveau fichier JAR dans plugins/quickshop/updates/ et le vérifie : le SHA-256 avec la somme de contrôle que GitHub publie pour la version (ignoré si la version n'en a pas), la taille et le fait qu'il s'agit bien d'un vrai fichier de plugin. Il ne remplace jamais le fichier JAR en service. Pour mettre à jour, arrêtez le serveur, remplacez le fichier JAR dans le dossier plugins et redémarrez le serveur.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Comment fonctionne la livraison",
    summary: "Ce qui se passe après un achat.",
    blocks: [
      {
        type: "p",
        text: "Quand Stripe confirme le paiement, quickshop enregistre la commande avec ses commandes. Toutes les quelques secondes (checkIntervalSeconds), le plugin demande les commandes non livrées, prend en charge chacune d'elles (quickshop la marque aussitôt comme livrée, aucun autre serveur ne la prendra donc), puis exécute ses commandes dans la console. Une commande payée arrive en général en jeu en quelques secondes.",
      },
      {
        type: "list",
        items: [
          "Serveur éteint au moment de l'achat : la commande attend chez quickshop et sera livrée la prochaine fois que le plugin interrogera.",
          "Acheteur hors ligne : par défaut, la commande est quand même livrée. Voir plus bas « Quand l'acheteur est hors ligne ».",
          "Chaque commande de chaque produit s'exécute une fois par unité achetée, l'une après l'autre, au plus 50 commandes par tick du serveur. Une commande qui échoue est inscrite dans le journal, et le reste s'exécute quand même.",
          "Après l'achat, le plugin envoie boughtMessage à tout le monde ou seulement à l'acheteur.",
          "Sur un proxy Velocity, les commandes s'exécutent l'une après l'autre dans la console du proxy, et une commande qui dure plus de 30 secondes est inscrite dans le journal avant que la suivante ne démarre.",
          "Une commande dont le pseudo n'est pas un nom Minecraft valide ne s'exécute jamais et reste non livrée ; elle est inscrite une fois dans le journal.",
          "Les commandes remboursées ne sont jamais livrées. Une commande avec un litige ouvert est suspendue jusqu'à ce que Stripe clôture le litige.",
        ],
      },
      { type: "heading", text: "Quand l'acheteur est hors ligne" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, le réglage par défaut, exécute les commandes même quand l'acheteur n'est pas en ligne. Une commande qui exige un joueur en jeu, par exemple give, ne marchera pas s'il est hors ligne : utilisez donc des commandes qui fonctionnent pour les joueurs hors ligne, par exemple celles de LuckPerms.",
          "Avec false, le plugin vérifie cela avant la prise en charge : la commande d'un acheteur hors ligne reste chez quickshop en « En attente » et est revérifiée aux demandes suivantes, puis livrée quand le plugin la rencontre alors que l'acheteur est en ligne.",
          "Sur Spigot, Paper et Folia, en ligne signifie sur ce serveur : dans un réseau, l'acheteur doit donc être sur le backend qui livre la commande. Sur un proxy Velocity, cela signifie sur n'importe quel serveur du réseau.",
          "Ce réglage est propre à chaque serveur, dans son config.yml, et concerne chaque commande que ce serveur livre. Il ne peut pas être réglé pour un seul produit.",
          "Si l'acheteur part entre la prise en charge et l'exécution des commandes, la commande attend dans le journal de livraison du plugin, alors que le tableau de bord affiche déjà « Livrée », et s'exécute à son retour. Quand 256 commandes de ce type remplissent le journal, les plus anciennes sont quand même livrées, avec un avertissement dans la console.",
        ],
      },
      { type: "heading", text: "Prise en charge une seule fois" },
      {
        type: "p",
        text: "Chaque prise en charge a un jeton que le plugin enregistre dans plugins/quickshop/delivery-journal.json avant de demander. Si la réponse à la prise en charge se perd en route, le plugin reprend la commande avec le même jeton. Si le serveur plante au milieu d'une commande, le plugin reprend à partir de la dernière commande enregistrée ; celle qui était en cours au moment du plantage n'est pas relancée : le journal du serveur l'indique, pour que vous puissiez la vérifier et l'exécuter vous-même. Une commande dont le journal est perdu après la prise en charge est marquée comme livrée mais ne s'exécute pas : gardez donc plugins/quickshop sur un disque qui survit au redémarrage. Un autre serveur, ou une prise en charge sans jeton, reçoit la réponse que la commande est déjà livrée. Ne modifiez pas le journal pendant que le serveur tourne.",
      },
      {
        type: "note",
        text: "Le plugin lit les commandes par pages d'au plus 50 éléments et d'au plus 512 Kio. Une commande trop grande pour une page est inscrite sans ses commandes et n'est jamais prise en charge : exécutez ses commandes vous-même, puis utilisez « Marquer comme livrée » sur la commande. Les commandes qui la suivent sont livrées normalement.",
      },
      { type: "p", text: "La page d'une commande dans le tableau de bord affiche « Livrée » avec l'heure ou « Non livrée », le serveur vers lequel la commande est dirigée et les commandes exactes qu'elle contient." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Modes de serveur et réseaux",
    summary: "Diriger les commandes dans un réseau BungeeCord, Waterfall ou Velocity.",
    blocks: [
      {
        type: "p",
        text: "Vous avez un réseau avec plusieurs serveurs backend - SkyBlock, BedWars, etc. - derrière BungeeCord, Waterfall ou Velocity ? Ouvrez « Modes serveur » dans la boutique et ajoutez un mode pour chacun : le logo, « Nom du mode » et « Adresse interne » de ce serveur backend.",
      },
      {
        type: "steps",
        items: [
          "Ajoutez un mode par serveur backend, chacun avec son adresse interne, par exemple 10.0.0.5:25565.",
          "Installez le plugin sur chaque serveur backend, avec le même shopId.",
          "Dans la configuration de chaque serveur, réglez serverInternalIp sur l'adresse de ce serveur. Elle doit correspondre exactement au mode - même texte, même casse, même port.",
          "Attribuez à chaque produit un « Mode serveur ».",
        ],
      },
      {
        type: "p",
        text: "Chaque commande est dirigée vers l'adresse du mode de ses produits, et un backend n'exécute que les commandes qui lui sont destinées. Dans la boutique, les joueurs choisissent un mode et voient ses produits ; les modes sans produits ne sont pas affichés. Un même panier peut contenir des produits de plusieurs modes ; la commande est alors divisée en une partie par serveur.",
      },
      {
        type: "p",
        text: "Si un mode change pendant un paiement, la commande payée peut contenir des produits pour plusieurs serveurs. quickshop la découpe alors : chaque serveur ne reçoit que les commandes de ses produits, comme une livraison distincte, et la commande passe à « Livrée » quand chaque partie est livrée. La page de la commande liste les parties dans « LIVRAISONS ». Cela fonctionne avec toutes les versions du plugin.",
      },
      { type: "heading", text: "Livraison sur un proxy Velocity" },
      {
        type: "p",
        text: "Sur Velocity, le plugin peut aussi tourner sur le proxy lui-même, pour les produits dont les commandes sont des commandes de proxy, par exemple lpv user {player} parent add vip. Ajoutez un mode pour le proxy avec une adresse interne, par exemple proxy, réglez serverInternalIp: 'proxy' dans le config.yml du proxy et attribuez le mode à chaque produit. Sans cela, le proxy peut prendre en charge une commande destinée à un backend, et une commande comme give n'existe pas dans la console du proxy.",
      },
      {
        type: "p",
        text: "Le proxy n'exécute que les commandes de son mode et les commandes sans mode, et considère l'acheteur comme en ligne quand il est sur n'importe quel serveur du réseau. Les backends gardent leurs modes comme ci-dessus.",
      },
      { type: "heading", text: "Règles à connaître" },
      {
        type: "list",
        items: [
          "Un produit sans mode (« Aucun mode précis, s'affiche dans Tous ») n'a pas d'adresse. Ses commandes vont au backend qui les prend en charge en premier. Dans un réseau, attribuez un mode à chaque produit, sauf si n'importe quel serveur peut le livrer.",
          "Un backend avec un serverInternalIp vide exécute toutes les commandes, y compris celles destinées à d'autres serveurs. Dans un réseau, réglez-le sur chaque backend.",
          "Un mode sans adresse interne se comporte comme l'absence de mode : n'importe quel serveur livre ses commandes. Utilisez-le pour regrouper des produits dans la boutique sans diriger les commandes.",
          "Changer l'adresse d'un mode déplace ses commandes en attente vers la nouvelle adresse, et le tableau de bord indique combien il y en avait. Les commandes que le plugin a déjà prises en charge restent là où elles se sont exécutées. Réglez aussi serverInternalIp sur le serveur à la nouvelle adresse. Si un autre mode utilise encore l'ancienne adresse, seules les commandes composées uniquement de produits de ce mode sont déplacées.",
          "Supprimer un mode déplace ses produits vers « Toutes », sans mode.",
          "Jusqu'à 30 modes par boutique, des noms de 40 caractères au plus, des adresses de 100 au plus.",
        ],
      },
      { type: "note", text: "Un serveur seul n'a besoin de rien de tout cela - laissez « Modes serveur » vide et serverInternalIp vide, et chaque commande sera livrée sur ce seul serveur." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Compteur de joueurs en direct",
    summary: "Affichez combien de joueurs sont en ligne.",
    blocks: [
      {
        type: "p",
        text: "Dans « Paramètres » de la boutique, renseignez « Adresse du réseau » - l'adresse publique que saisissent les joueurs (dans un réseau, votre proxy, par exemple play.votreserveur.fr). La page de la boutique affiche alors le nombre de joueurs en ligne et le bouton « Copier l'IP ». Laissez vide pour masquer les deux.",
      },
      {
        type: "p",
        text: "Le nombre provient d'un service public d'état des serveurs Minecraft, est mis en cache environ une minute et se rafraîchit tout seul tant que la page est ouverte. Quand le serveur est injoignable, le nombre disparaît et seule l'adresse reste visible.",
      },
      { type: "note", text: "C'est l'adresse publique, pas l'adresse interne d'un mode de serveur." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Clés d'API",
    summary: "Ce que peut une clé et l'API qui se trouve derrière le plugin.",
    blocks: [
      {
        type: "table",
        columns: ["Clé", "Où", "Valable pour"],
        rows: [
          ["Clé de boutique", "« Paramètres » de la boutique, « Créer une clé pour cette boutique »", "Cette boutique uniquement."],
          ["Clé de compte", "« Compte », « Clés API », « Nouvelle clé »", "Toute boutique que vous possédez ou aidez à gérer, maintenant et à l'avenir."],
        ],
      },
      {
        type: "list",
        items: [
          "Vous pouvez avoir jusqu'à 10 clés et en créer jusqu'à 10 par heure. Une clé fait 64 caractères ; quickshop n'en conserve que l'empreinte et les 8 premiers caractères : elle n'est donc visible en entier qu'une fois.",
          "La page « Compte » liste chaque clé avec sa portée (« Toutes vos boutiques » ou « Seulement » et le nom de la boutique) et sa date de dernière utilisation. Une clé supprimée à cet endroit cesse aussitôt de fonctionner.",
          "Une clé peut seulement lister les commandes non livrées, les prendre en charge, signaler l'échec d'une commande de console et tester la connexion. Elle ne modifie pas les produits, ne fait pas de remboursement et ne voit pas les versements.",
          "L'accès est vérifié à chaque requête : une clé cesse de fonctionner pour une boutique que vous quittez. Les clés sont supprimées avec le compte, et les clés de boutique avec la boutique.",
        ],
      },
      { type: "heading", text: "Pour vos propres outils" },
      { type: "p", text: "Le plugin utilise quatre endpoints, et vous pouvez les appeler aussi. Envoyez la clé dans l'en-tête x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Ce qu'il fait"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Vérifie la clé et l'ID de la boutique. Répond avec le nom de la boutique."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Les commandes non livrées, non remboursées et sans litige, des plus anciennes aux plus récentes : id, product, nickname, server et actions (les commandes). En option limit (de 1 à 50), ip (uniquement les commandes pour cette adresse ou sans adresse, et la partie de ce serveur dans les commandes multi-serveurs) et cursor (next_cursor de la page précédente).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Prend une commande en charge : JSON { shop_id, order_id, claim_token }. Répond claimed: true, 409 already_delivered, refunded, disputed ou oversized, 404 Order not found ou 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Une commande dont les produits vont vers plusieurs serveurs est listée comme une entrée par serveur, avec l'ID <order id>~<part> ; vous prenez chacune en charge comme une commande ordinaire. Prendre en charge l'ID de la commande seul est refusé avec le code 409.",
      },
      {
        type: "p",
        text: "Erreurs : 400 pour un shop_id, order_id ou claim_token manquant ou erroné, 401 Missing API key ou Invalid API key, 404 No shop with that id for this key et 429 avec l'en-tête Retry-After (en secondes) quand la boutique interroge trop souvent : 20 tests, 180 listes de commandes et 300 prises en charge par minute, en commun pour tous les serveurs de la boutique. La dernière utilisation et le dernier contact ne changent que pour les requêtes qui passent la vérification de la clé et de la limite.",
      },
      { type: "heading", text: "Rapports des plugins récents" },
      { type: "p", text: "Les versions récentes du plugin peuvent en dire un peu plus à quickshop. Tout cela est facultatif : les versions du plugin antérieures à la 1.10.0 n'envoient rien de tout cela et fonctionnent sans changement. La requête des commandes peut ajouter ces paramètres, que quickshop enregistre au plus une fois par minute et par serveur et affiche sur la page « Serveurs » de la boutique. Une valeur illisible est ignorée et la requête répond comme d'habitude." },
      {
        type: "table",
        columns: ["Paramètre", "Valeur"],
        rows: [
          ["players", "Joueurs en ligne, un nombre entier jusqu'à 100 000."],
          ["max_players", "Places de joueurs, un nombre entier jusqu'à 100 000. Si players est plus élevé, players est ignoré."],
          ["platform", "Le logiciel du serveur, par exemple Paper 1.21.4 : jusqu'à 40 lettres, chiffres, espaces et . _ ( ) + / -"],
          ["version", "La version du plugin : jusqu'à 32 lettres, chiffres et . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail signale que l'exécution d'une commande a échoué : JSON { shop_id, order_id, claim_token, error }, où order_id peut être une entrée <order id>~<part>. Avec le jeton de la prise en charge d'une commande ou d'une partie, la commande redevient non livrée, avec l'erreur, et n'est pas exécutée de nouveau tant que le vendeur ne relance pas la livraison ou ne la marque pas comme livrée. Sans jeton, une commande pas encore prise en charge reste en attente, le plugin la retente donc lors d'une prochaine requête. Le vendeur voit l'erreur sur la page de la commande sous « DERNIÈRE ERREUR » et dans son historique. La même erreur signalée à nouveau n'est enregistrée qu'une fois. La réponse est recorded: true ou false, 409 already_delivered, refunded ou disputed, ou 404 Order not found, avec au plus 120 signalements par minute et par boutique." },
    ],
  },

  {
    section: "Commandes et argent",
    slug: "orders",
    title: "Commandes",
    summary: "Suivez chaque vente, du paiement à la livraison.",
    blocks: [
      {
        type: "p",
        text: "Ouvrez « Commandes » dans la boutique pour voir ses commandes, des plus récentes aux plus anciennes, ou « Dernières commandes » sur la page d'accueil du tableau de bord pour toutes vos boutiques. 100 se chargent à la fois ; « Charger les commandes plus anciennes » en fin de liste en récupère 100 de plus. Cherchez par produit, joueur ou ID de commande et filtrez par état, parmi les commandes chargées. Les tuiles comptent les commandes de la liste, et « Revenus conservés dans cette liste » additionne celles qui ne sont pas remboursées, séparément pour chaque devise.",
      },
      {
        type: "table",
        columns: ["État", "Signification"],
        rows: [
          ["« En attente »", "Payée, attend d'être livrée par le plugin."],
          ["« Livrée »", "Le plugin a pris la commande en charge et exécute ses commandes en jeu."],
          ["« Échec »", "Une commande de console a échoué sur le serveur. Corrigez la cause, puis utilisez « Relancer la livraison » ou marquez la commande comme livrée."],
          ["« Bloquée »", "Suspendue, car le paiement est en litige. Le plugin ne la livrera pas tant que Stripe n'a pas clôturé le litige."],
          ["« Remboursée »", "L'argent est revenu à l'acheteur. Elle n'est pas comptée dans les totaux et ne sera jamais livrée."],
        ],
      },
      {
        type: "p",
        text: "La page d'une commande affiche le pseudo en jeu, l'e-mail de l'acheteur chez Stripe, le total, l'heure de la commande et de la livraison, le serveur vers lequel la commande est dirigée, l'ID de la commande et les commandes de livraison. Les commandes gratuites issues d'un code à 100 % ou d'un bon ont un total de 0 et pas d'e-mail.",
      },
      { type: "heading", text: "Marquer comme livrée" },
      {
        type: "p",
        text: "Le propriétaire de la boutique peut régler à la main une commande en attente : quand il a lui-même remis les objets ou que le plugin ne peut pas la livrer (trop grande pour le plugin, ou commande multi-serveurs antérieure au découpage des commandes). « Marquer comme livrée » demande une confirmation, puis enregistre la commande comme « Livrée à la main », avec la date et la personne. Le plugin ne l'exécutera plus jamais ensuite, même s'il l'avait déjà en file, et la commande cesse de bloquer la suppression de la boutique. Impossible de l'annuler, et les commandes remboursées ou avec un litige ouvert ne peuvent pas être marquées ainsi.",
      },
      { type: "note", text: "Une commande bloquée en « En attente » a sa propre section dans [Dépannage](#troubleshooting)." },
    ],
  },
  {
    section: "Commandes et argent",
    slug: "refunds-disputes",
    title: "Remboursements et litiges",
    summary: "Rendez l'argent et gérez les rétrofacturations.",
    blocks: [
      {
        type: "p",
        text: "Sur la page d'une commande, « Rembourser la commande » rembourse à l'acheteur la totalité du montant depuis votre compte Stripe, et quickshop vous rend sa commission sur ce montant. C'est irréversible. Une commande non livrée ne sera plus jamais livrée ; les objets déjà remis en jeu ne sont pas retirés automatiquement : retirez-les vous-même si besoin.",
      },
      {
        type: "list",
        items: [
          "Un remboursement total fait dans le tableau de bord Stripe marque aussi la commande comme remboursée ici, mais ne rend pas la commission de la plateforme ; remboursez depuis quickshop pour récupérer la commission. Un remboursement partiel fait dans Stripe laisse la commande inchangée.",
          "Après un remboursement total, l'acheteur reçoit un e-mail l'informant que l'argent lui revient. Quand le paiement a une facture, chaque remboursement reçoit un avoir, y compris un remboursement partiel ou fait dans le tableau de bord Stripe, et l'e-mail y renvoie.",
          "Les commandes gratuites n'ont pas de paiement : il n'y a donc rien à rembourser.",
          "Si Stripe refuse, rien n'est remboursé et le message indique la raison, par exemple un litige sur le paiement ou un solde Stripe trop bas.",
          "Les membres de l'équipe peuvent rembourser les commandes des boutiques qu'ils aident à gérer.",
        ],
      },
      { type: "heading", text: "Litiges" },
      {
        type: "p",
        text: "Quand un acheteur conteste un paiement auprès de sa banque, la commande passe au statut « En litige » et, si elle n'était pas encore livrée, elle est suspendue pour que rien ne soit remis tant que l'argent est en litige. Répondez dans le tableau de bord Stripe avant l'échéance de Stripe. Gagner, ou une clôture sous forme de simple demande, libère la commande suspendue et la livre ; perdre fait compter la commande comme remboursée. Une commande livrée reste livrée dans les deux cas.",
      },
      { type: "note", text: "Vous êtes le vendeur de tout ce que vend votre boutique : vous gérez donc vous-même les remboursements et les rétrofacturations, sur votre propre compte Stripe." },
    ],
  },
  {
    section: "Commandes et argent",
    slug: "fees-and-payouts",
    title: "Commissions et versements",
    summary: "Ce que vous payez et comment vous recevez l'argent.",
    blocks: [
      {
        type: "p",
        text: `Ouvrir une boutique est gratuit. quickshop prélève sur chaque vente une commission de plateforme qui dépend de l'offre du propriétaire de la boutique : ${FEE} avec Free, ${PRO_FEE} avec Pro et ${PLANS.NETWORK.feePercent === 0 ? "aucune" : NETWORK_FEE} avec Network. Stripe ajoute ses propres frais de traitement, prélevés sur votre solde Stripe. La page « Portefeuille » affiche la commission qui s'applique à vous, y compris un taux individuel s'il a été convenu avec vous.`,
      },
      {
        type: "p",
        text: "Stripe prélève la commission de la plateforme au moment de la vente : il n'y a donc rien à payer ensuite. Rembourser une commande depuis quickshop vous rend la commission. Les commandes gratuites n'ont pas de frais. Chaque mois, vous recevez un document récapitulant les commissions payées le mois précédent ; voir [Factures et reçus](#invoices).",
      },
      {
        type: "p",
        text: "Stripe verse automatiquement le solde sur votre compte bancaire selon son calendrier habituel. Il n'y a pas de demande de versement ni d'attente côté quickshop. « Portefeuille » affiche vos gains dans chaque devise après remboursements, ainsi que vos 30 derniers jours.",
      },
      { type: "note", text: "Vous êtes le vendeur de tout ce que vend votre boutique : les taxes, les remboursements et les rétrofacturations sont donc de votre côté, dans votre tableau de bord Stripe." },
    ],
  },
  {
    section: "Commandes et argent",
    slug: "invoices",
    title: "Factures et reçus",
    summary: "Les documents que vous et vos acheteurs recevez.",
    blocks: [
      {
        type: "p",
        text: "Trois sortes de paiements donnent lieu à des documents : ce que les joueurs paient à vos boutiques, où le vendeur, c'est vous, et ce que vous payez pour l'offre et les commissions prélevées sur vos ventes, où le vendeur est quickshop.",
      },
      { type: "heading", text: "Reçus pour les acheteurs" },
      {
        type: "list",
        items: [
          "Chaque commande payée reçoit de quickshop un e-mail de confirmation à l'adresse que l'acheteur a donnée à Stripe : les articles, le total, l'ID de la commande et le lien vers le reçu Stripe, qui affiche le nom de votre entreprise et les informations publiques de votre compte Stripe.",
          "Stripe peut aussi envoyer son propre reçu. Dans le tableau de bord Stripe, activez « Successful payments » et « Refunds » dans « « Paramètres » », « Customer emails » et réglez votre image de marque et les informations publiques de l'entreprise ; c'est ce que voient les acheteurs.",
          "Les commandes gratuites n'ont pas de paiement : elles n'ont donc pas de reçu.",
        ],
      },
      { type: "heading", text: "Factures pour les acheteurs" },
      { type: "p", text: "Désactivé par défaut. Activez « FACTURES POUR LES ACHETEURS » sur la page « Portefeuille », et Stripe émet depuis votre compte Stripe une facture acquittée pour chaque paiement." },
      {
        type: "list",
        items: [
          "Le paiement demande alors une adresse de facturation et permet d'acheter en tant qu'entreprise, avec un nom d'entreprise et un numéro de TVA qui figurent sur la facture.",
          "La facture utilise vos réglages de facturation dans Stripe : numérotation et préfixe, pied de page, image de marque et votre numéro fiscal. Réglez-les dans le tableau de bord Stripe, dans « « Paramètres » », « Billing », « Invoices », avant d'activer cette option.",
          "L'e-mail de confirmation renvoie vers le PDF de la facture. Stripe envoie aussi la facture lui-même quand « Successful payments » est activé.",
          "Stripe facture des frais pour chaque facture ainsi émise, prélevés sur votre solde Stripe.",
          "Ce réglage appartient à votre compte Stripe : il couvre donc aussi les ventes dans quickpay, et s'applique aux paiements démarrés une minute après le changement.",
          "Quand il est désactivé, un acheteur qui a besoin d'une facture vous la demande, et vous l'émettez dans votre logiciel de comptabilité ou dans le tableau de bord Stripe. La commande affiche son e-mail.",
        ],
      },
      { type: "heading", text: "Remboursements et avoirs" },
      {
        type: "p",
        text: "Un remboursement total envoie à l'acheteur un e-mail l'informant que l'argent lui revient, avec le reçu Stripe. Quand le paiement a une facture, quickshop émet sur votre compte Stripe un avoir pour chaque remboursement, y compris ceux faits dans le tableau de bord Stripe, et l'e-mail de remboursement y renvoie. Les remboursements partiels reçoivent un avoir du montant remboursé, sans e-mail. Un avoir qui n'a pas pu être émis est inscrit dans le journal et peut être émis depuis la facture dans le tableau de bord Stripe.",
      },
      { type: "heading", text: "Factures de votre offre" },
      {
        type: "list",
        items: [
          "Chaque paiement de Pro ou de Network reçoit une facture dans la devise choisie au paiement : PLN, EUR ou USD. « Compte », « Factures » les liste avec le PDF et un lien vers la page de facture Stripe, ainsi qu'un avoir pour chaque montant remboursé, même partiel.",
          "Un passage entre Pro et Network est calculé au prorata par Stripe, et la facture le montre.",
          "Le paiement demande le prénom, le nom et l'adresse de facturation. Le nom de l'entreprise et le numéro fiscal sont facultatifs : en tant que particulier, laissez-les vides, et les documents n'affichent que vos prénom, nom et adresse. « Informations de facturation » ouvre la page de facturation de Stripe, où vous les modifiez pour les documents suivants.",
        ],
      },
      { type: "heading", text: "Documents des commissions de la plateforme" },
      {
        type: "list",
        items: [
          "Le deuxième jour de chaque mois, chaque vendeur qui a payé des commissions le mois précédent reçoit un document qui les liste séparément pour chaque application, quickshop et quickpay, et pour chaque devise.",
          "Les commissions ont déjà été prélevées sur chaque vente : le document est donc émis comme acquitté. Il n'y a rien à payer.",
          "Un document Stripe couvre une seule devise : si vous vendez en plusieurs devises, vous recevez donc un document par devise.",
          "Vous les voyez dans « Factures » sur la page « Compte », sous les factures de l'offre, avec le PDF.",
        ],
      },
      {
        type: "p",
        text: "Les factures de l'offre, les documents des commissions et leurs avoirs portent le nom et l'adresse de l'émetteur et indiquent que l'émetteur est exonéré de TVA en vertu de l'art. 113 ust. 1 de la loi polonaise sur la TVA : ils ne font donc apparaître aucune TVA et aucune n'est facturée.",
      },
      {
        type: "note",
        text: "Vous êtes le vendeur dans vos boutiques : la TVA et les autres taxes sur vos ventes sont donc de votre côté, et quickshop n'ajoute aucune taxe à vos paiements. La commission de la plateforme est visible sur chaque paiement dans le tableau de bord Stripe comme frais d'application (application fee).",
      },
    ],
  },
  {
    section: "Commandes et argent",
    slug: "analytics",
    title: "Ventes et statistiques",
    summary: "Comment lire les graphiques de ventes.",
    blocks: [
      {
        type: "p",
        text: "La page de la boutique affiche un graphique des ventes sur les 7, 30, 90 ou 365 derniers jours, avec le chiffre d'affaires, le nombre de commandes (gratuites comprises) et l'évolution des deux par rapport au même nombre de jours précédent. Les commandes remboursées sont partout ignorées.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Graphiques de ventes", `${ANALYTICS_DAYS.BASIC} jours`, `${ANALYTICS_DAYS.PRO} jours`, `${ANALYTICS_DAYS.NETWORK} jours`],
          ["Périodes", "7j et 30j", "7j, 30j et 90j", "7j, 30j, 90j et 365j"],
          ["Comparaison avec la période précédente", "7j", "7j et 30j", "7j, 30j et 90j"],
        ],
      },
      {
        type: "p",
        text: "Les tuiles sous le graphique - dernières 24 heures, 7 jours, 30 jours et gains totaux - ne dépendent pas de l'offre. La page d'accueil du tableau de bord additionne les boutiques dont vous êtes propriétaire, sans celles partagées avec vous : le nombre de boutiques, les produits vendus (les commandes non remboursées), les gains et vos 30 derniers jours. L'historique ne limite que les graphiques ; aucune offre ne supprime de commandes.",
      },
    ],
  },
  {
    section: "Commandes et argent",
    slug: "payment-methods",
    title: "Moyens de paiement",
    summary: "Les moyens de paiement que voient les acheteurs et comment en ajouter.",
    blocks: [
      {
        type: "p",
        text: "Le paiement fonctionne sur votre propre compte Stripe, et Stripe choisit les moyens qu'il montre à chaque acheteur : ceux activés sur votre compte qui conviennent au pays de l'acheteur, à la devise de la boutique et au montant. Les cartes, Apple Pay et Google Pay fonctionnent presque partout. Les moyens locaux, comme BLIK, Przelewy24, iDEAL, Bancontact et EPS, apparaissent là où ils conviennent.",
      },
      {
        type: "p",
        text: "La page « Portefeuille » liste les moyens actifs sur votre compte ainsi que ceux activés mais encore en attente chez Stripe. « En activer plus dans Stripe » ouvre le tableau de bord Stripe dans « « Paramètres » », « Payment methods ». Certains moyens exigent de votre part des informations supplémentaires avant que Stripe ne les active.",
      },
      {
        type: "table",
        columns: ["Moyen", "Devise de la boutique", "Bon à savoir"],
        rows: [
          ["Cartes, Apple Pay, Google Pay, Link", "N'importe laquelle", "Apple Pay et Google Pay apparaissent sur les appareils et dans les navigateurs où l'acheteur les a configurés."],
          ["BLIK", "PLN", "Les acheteurs en Pologne confirment le paiement avec un code de l'application de leur banque."],
          ["Przelewy24", "PLN ou EUR", "Virements en ligne rapides en Pologne."],
          ["iDEAL", "EUR", "Paiements bancaires en ligne aux Pays-Bas."],
          ["Bancontact", "EUR", "Paiements par carte et dans l'application en Belgique."],
          ["EPS", "EUR", "Paiements bancaires en ligne en Autriche."],
          [
            "Prélèvement SEPA et autres prélèvements",
            "Selon le moyen",
            "Le paiement se règle en plusieurs jours. La commande n'est enregistrée et livrée qu'à ce moment-là. Le paiement masque ces moyens quand un code promo à utilisations limitées a été utilisé.",
          ],
        ],
      },
      { type: "heading", text: "Non disponibles" },
      {
        type: "list",
        items: [
          "PayPal. Via Stripe, PayPal n'est disponible que pour les marketplaces qui encaissent elles-mêmes les paiements. Stripe ne le propose pas aux plateformes comme quickshop, où chaque vendeur encaisse directement sur son propre compte.",
          "paysafecard. Stripe ne prend pas en charge paysafecard. Cela exigerait un contrat distinct avec paysafecard et un circuit de paiement en dehors de Stripe, que quickshop n'a pas.",
        ],
      },
      { type: "heading", text: "Remboursements" },
      {
        type: "p",
        text: "Un remboursement retourne sur le moyen avec lequel l'acheteur a payé. Pour les moyens autres que les cartes, Stripe a besoin d'un solde disponible suffisant sur votre compte, sinon le remboursement échoue au lieu d'attendre. BLIK, Przelewy24, iDEAL, Bancontact et EPS confirment le paiement tout de suite : la livraison est donc aussi rapide qu'avec une carte.",
      },
    ],
  },
  {
    section: "Guide du vendeur",
    slug: "healthy-stripe-account",
    title: "Prendre soin de votre compte Stripe",
    summary: "De petits réglages pour que les versements arrivent et que les litiges restent rares.",
    blocks: [
      {
        type: "p",
        text: "Stripe surveille de près les comptes qui vendent des objets numériques. La plupart des ennuis commencent par un acheteur qui ne reconnaît pas le paiement ou ne peut pas vous joindre. Ces réglages prennent quelques minutes dans le tableau de bord Stripe et en évitent la plupart.",
      },
      {
        type: "list",
        items: [
          "Libellé sur le relevé. Dans « « Paramètres » », « Business details », indiquez le nom que vos joueurs connaissent, par exemple le nom du serveur. Les acheteurs le voient sur leur relevé bancaire, et un nom que personne ne reconnaît est une cause fréquente de litiges.",
          "E-mail de contact et site. Ajoutez aux informations publiques un e-mail de contact, un numéro de téléphone si vous en avez un, et le lien de la boutique. Stripe les affiche sur les reçus. Les lignes directrices de Mojang exigent aussi que les acheteurs puissent vous joindre autrement que par un chat ou un lien vers un forum.",
          "Des produits clairs. Écrivez précisément ce que donne un pack, sur quel serveur et pour combien de temps. « VIP 30 jours sur Survival : /hat et pseudo doré » vaut mieux que « VIP ».",
          "Une politique de remboursement. Affichez-la dans la boutique et dans le règlement du serveur, et tenez-vous-y. Voir [Mineurs et remboursements](#minors-and-refunds).",
          "La trace des livraisons. Chaque commande conserve le pseudo du joueur, l'e-mail de l'acheteur, l'heure de livraison et les commandes exécutées. Gardez aussi les journaux du serveur. Ce sont vos preuves quand un paiement est contesté.",
          "Répondez à Stripe. Quand Stripe demande des documents ou des informations, répondez vite. La page « Portefeuille » indique quand Stripe attend quelque chose.",
          "Gardez les litiges rares. Les réseaux de cartes placent les entreprises qui ont beaucoup de litiges sous des programmes de surveillance. Remboursez une erreur de bonne foi avant que l'acheteur n'aille voir sa banque.",
        ],
      },
      { type: "note", text: "Le compte Stripe est le vôtre et les conditions de Stripe s'y appliquent directement. quickshop ne peut pas lever une restriction que Stripe y impose." },
    ],
  },
  {
    section: "Guide du vendeur",
    slug: "disputes",
    title: "Litiges et rétrofacturations",
    summary: "Ce qui se passe quand un acheteur va voir sa banque, et comment répondre.",
    blocks: [
      {
        type: "p",
        text: "Un litige, ou rétrofacturation (chargeback), commence quand un acheteur demande à sa banque d'annuler un paiement par carte. Stripe prélève aussitôt sur votre solde le montant du litige et d'éventuels frais de litige, puis vous en informe. Vous acceptez alors le litige ou envoyez vos preuves avant l'échéance, en général de 7 à 21 jours selon le réseau de cartes. C'est la banque de l'acheteur qui décide.",
      },
      {
        type: "p",
        text: "Les acheteurs peuvent en général ouvrir un litige jusqu'à environ 120 jours après le paiement. quickshop marque la commande comme « En litige » et, si elle n'était pas encore livrée, la suspend jusqu'à ce que Stripe clôture le litige.",
      },
      { type: "heading", text: "Comment répondre à un litige" },
      {
        type: "steps",
        items: [
          "Ouvrez le litige dans le tableau de bord Stripe et notez son motif et son échéance.",
          "Ouvrez la commande dans quickshop. Notez le pseudo du joueur, l'e-mail de l'acheteur, l'heure de la commande et de la livraison, et les commandes exécutées.",
          "Ajoutez des preuves que le joueur a reçu son achat : les journaux du serveur avec les commandes, la connexion du joueur au serveur après l'achat et l'usage de ce qu'il a acheté.",
          "Ajoutez votre politique de remboursement et les messages échangés avec l'acheteur.",
          "Rédigez un résumé court et factuel, puis envoyez. Stripe n'accepte qu'une seule réponse : joignez donc tout d'un coup.",
        ],
      },
      {
        type: "table",
        columns: ["Motif", "Ce qui aide"],
        rows: [
          [
            "Fraude (Fraudulent)",
            "La preuve que c'est le joueur du titulaire de la carte qui a acheté : le même joueur se connectait au serveur avant et après l'achat, utilisait les objets ou avait déjà acheté sans problème. Si le paiement a été confirmé par 3D Secure, Stripe l'ajoute pour vous.",
          ],
          ["Produit non reçu (Product not received)", "L'heure de livraison et les commandes de la page de la commande, ainsi que les journaux du serveur montrant que les objets sont arrivés."],
          ["Produit inacceptable (Product unacceptable)", "La description du produit au moment de l'achat et ce que le joueur a reçu."],
          ["Paiement non reconnu (Unrecognized)", "Votre libellé sur le relevé, l'e-mail de confirmation et les données de la commande. Souvent, l'acheteur n'a simplement pas reconnu le nom."],
          ["Doublon (Duplicate)", "La preuve que chaque paiement était une commande distincte, ou le remboursement du doublon."],
          ["Remboursement non traité (Credit not processed)", "Votre politique de remboursement et la raison pour laquelle cette commande n'y donnait pas droit, ou la preuve du remboursement."],
        ],
      },
      { type: "heading", text: "Demandes d'information" },
      {
        type: "p",
        text: "Certains litiges commencent par une demande d'information, c'est-à-dire une demande de renseignements avant la rétrofacturation. Répondez-y toujours. Une demande ignorée se transforme en général en rétrofacturation impossible à gagner.",
      },
      { type: "heading", text: "Quand accepter" },
      {
        type: "p",
        text: "Si l'acheteur a raison ou que le montant ne vaut pas votre temps, acceptez le litige. Un litige perdu compte ici comme un remboursement, et une commande suspendue ne sera alors jamais livrée. Un remboursement fait avant que l'acheteur n'ouvre un litige permet d'éviter complètement les frais de litige.",
      },
    ],
  },
  {
    section: "Guide du vendeur",
    slug: "minors-and-refunds",
    title: "Mineurs et remboursements",
    summary: "Beaucoup de joueurs ont moins de 18 ans. Préparez-vous-y.",
    blocks: [
      {
        type: "p",
        text: "Beaucoup de joueurs de Minecraft sont des enfants ou des adolescents, et certains paient avec la carte d'un parent sans le demander. Quand le parent voit le prélèvement, il appelle souvent la banque, et vous recevez un litige pour fraude difficile à gagner. Des règles claires et un remboursement rapide coûtent moins cher qu'un litige perdu.",
      },
      {
        type: "list",
        items: [
          "Rédigez votre politique de remboursement et affichez-la dans la boutique et dans le règlement du serveur. Indiquez quand vous remboursez, par exemple un paiement sans l'accord du titulaire de la carte, une commande qui n'est jamais arrivée ou un doublon.",
          "Précisez que les joueurs de moins de 18 ans ont besoin de l'accord d'un parent ou d'un tuteur avant d'acheter.",
          "Quand un parent vous parle d'un achat qu'il n'a pas autorisé, remboursez la commande, puis retirez les objets en jeu. Un remboursement rapide met en général fin au litige.",
          "Répondez vite aux demandes de remboursement, par e-mail. Les lignes directrices de Mojang exigent aussi que les acheteurs aient accès à l'historique de leurs paiements et achats ; la page « Commandes » retrouve chaque commande d'un joueur par son pseudo.",
          "Dans certains pays, les consommateurs ont le droit de se rétracter d'un achat en ligne, avec des règles particulières pour les contenus numériques livrés immédiatement. Ce qui s'applique dépend de l'endroit où vous et vos acheteurs vous trouvez : renseignez-vous sur la réglementation locale de la consommation.",
        ],
      },
      {
        type: "note",
        text: "« Rembourser la commande » sur la page d'une commande rembourse à l'acheteur la totalité du montant, et quickshop vous rend sa commission. C'est irréversible, et les objets déjà livrés restent en jeu tant que vous ne les retirez pas.",
      },
    ],
  },
  {
    section: "Guide du vendeur",
    slug: "fraud",
    title: "Fraude, Radar et 3D Secure",
    summary: "Gardez les cartes volées hors de votre boutique.",
    blocks: [
      {
        type: "p",
        text: "Les objets numériques livrés en quelques secondes attirent les cartes volées. Un litige pour fraude vous coûte le paiement, les objets et des frais : mieux vaut donc arrêter la fraude tôt.",
      },
      { type: "heading", text: "Ce que fait Stripe" },
      {
        type: "list",
        items: [
          "Radar, le système de détection de fraude de Stripe, examine les paiements par carte et bloque les plus risqués. Dans quickshop, les paiements se font directement sur votre compte : vos propres réglages et règles Radar s'appliquent donc.",
          "3D Secure demande à l'acheteur de confirmer le paiement auprès de sa banque, en général dans l'application bancaire. Le paiement l'utilise quand la banque ou la réglementation l'exige, comme l'authentification forte du client (SCA) européenne, et quand Radar le demande.",
          "Quand un paiement confirmé par 3D Secure est ensuite contesté pour fraude, la perte revient en général à la banque émettrice. Stripe ne le garantit pour aucun paiement en particulier.",
          "Avec Radar for Fraud Teams, un module payant de Stripe, vous pouvez écrire vos propres règles, par exemple exiger 3D Secure au-dessus d'un certain montant ou bloquer les pays dans lesquels vous ne vendez jamais.",
        ],
      },
      { type: "heading", text: "Signes d'une carte volée" },
      {
        type: "list",
        items: [
          "Plusieurs commandes à la suite pour un même joueur, chacune avec une autre carte ou un autre e-mail.",
          "Un joueur tout neuf qui achète aussitôt les packs les plus chers.",
          "De nombreux petits paiements, ce qui peut signifier que quelqu'un teste des cartes.",
          "Un e-mail sans rapport avec le joueur, ou une adresse jetable.",
        ],
      },
      { type: "heading", text: "Que faire" },
      {
        type: "list",
        items: [
          "Remboursez un paiement que vous jugez frauduleux avant qu'il ne devienne un litige, et retirez les objets. Un remboursement coûte moins cher qu'un litige.",
          "Passez en revue les paiements signalés par Radar dans le tableau de bord Stripe.",
          "Bannissez les joueurs qui insistent. Une commande en litige qui n'était pas encore livrée reste suspendue jusqu'à ce que Stripe clôture le litige.",
        ],
      },
    ],
  },
  {
    section: "Guide du vendeur",
    slug: "minecraft-rules",
    title: "Ce que les serveurs Minecraft peuvent vendre",
    summary: "Les lignes directrices de Mojang en mots simples.",
    blocks: [
      {
        type: "p",
        text: "Si vous vendez quoi que ce soit sur un serveur Minecraft, les Minecraft Usage Guidelines de Mojang s'appliquent à vous, et c'est Mojang qui décide si une façon de gagner de l'argent y est conforme. Ceci est un court résumé. Lisez les lignes directrices complètes sur minecraft.net/usage-guidelines, car elles changent de temps en temps.",
      },
      { type: "heading", text: "Vous pouvez vendre" },
      {
        type: "list",
        items: [
          "L'accès au serveur, au même prix pour tous et avec le même accès pour quiconque paie.",
          "Des cosmétiques, comme des chapeaux, des familiers, des particules, des couleurs de chat ou des badges de pseudo. Pas de capes ni rien qui ressemble à une cape de Minecraft.",
          "Des avantages qui influencent le jeu, tant qu'ils ne gâchent pas la partie des autres joueurs et ne donnent pas d'avantage en compétition.",
          "Une monnaie en jeu, si elle ne peut pas être retirée, transférée vers d'autres serveurs ni échangée contre de l'argent réel, et ne ressemble pas aux Minecoins.",
          "Des dons, tant que le donateur ne reçoit rien que lui seul puisse utiliser. Des récompenses pour tout le serveur quand un objectif de collecte est atteint sont acceptables.",
        ],
      },
      { type: "heading", text: "Vous ne pouvez pas" },
      {
        type: "list",
        items: [
          "Vendre un avantage sur les autres joueurs, ce qu'on appelle le pay-to-win : par exemple des armes, armures ou kits de PvP plus puissants, ou une progression que les autres n'atteignent pas sans payer.",
          "Vendre des capes ni rien qui doive leur ressembler.",
          "Vendre quoi que ce soit d'inadapté à tous les âges. Les lignes directrices citent les jeux d'argent comme inadaptés : réfléchissez donc bien avant de vendre des récompenses aléatoires payantes, comme les clés de coffre.",
          "Subordonner l'accès au serveur à la possession d'un autre produit ou service.",
          "Faire croire que la boutique est officielle ou liée à Mojang ou à Microsoft.",
        ],
      },
      { type: "heading", text: "Ce que vous devez afficher" },
      {
        type: "list",
        items: [
          "Une mention du type « NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT » dans la boutique, sur le site et dans les annonces. La boutique quickshop l'affiche dans son pied de page ; ajoutez-la aussi sur vos propres pages.",
          "Qui gère le serveur et vend les objets, et comment vous joindre au sujet des achats. Un lien vers un chat ou un forum ne suffit pas : indiquez un e-mail.",
          "Tout le contenu et tous les prix, avant que le joueur n'entre sur le serveur ou ne s'inscrive.",
          "L'historique des paiements et des achats pour quiconque vous a payé. Les e-mails de confirmation et votre page « Commandes » le fournissent.",
          "Que vous êtes responsable des données et de la vie privée de vos joueurs.",
        ],
      },
    ],
  },
  {
    section: "Guide du vendeur",
    slug: "taxes",
    title: "Impôts et rôle du vendeur",
    summary: "Le vendeur, c'est vous. Ce que cela implique, dans les grandes lignes.",
    blocks: [
      {
        type: "p",
        text: "quickshop vous donne une boutique, le paiement et la livraison, mais le vendeur, c'est vous. Les paiements se font sur votre propre compte Stripe, les acheteurs achètent chez vous, et les impôts sur vos ventes sont de votre côté. quickshop n'ajoute aucune taxe à vos paiements et ne déclare ni ne règle rien à votre place.",
      },
      { type: "heading", text: "Vendre en tant que particulier" },
      {
        type: "p",
        text: "Beaucoup de propriétaires de serveurs démarrent sans entreprise, et Stripe permet de s'inscrire comme particulier. Dans de nombreux pays, vendre régulièrement dans un but lucratif constitue toutefois une activité commerciale, même modeste. Cela peut signifier s'enregistrer, tenir une comptabilité, payer l'impôt sur le revenu sur vos gains, ou facturer la TVA ou une taxe de vente. Dans certains pays, il existe des seuils en dessous desquels une partie de ces obligations ne s'applique pas, et pour les objets numériques, les règles peuvent dépendre du lieu de résidence de l'acheteur.",
      },
      {
        type: "list",
        items: [
          "Si vendre régulièrement fait de vous un professionnel là où vous vivez, et si vous devez vous enregistrer.",
          "Comment vos gains sont imposés et quels registres vous devez tenir. Les rapports Stripe et votre page « Commandes » aident pour cela.",
          "Si vous devez facturer la TVA, la GST ou une taxe de vente, à partir de quel montant et pour quels acheteurs.",
          "Si les acheteurs doivent recevoir une facture ou un reçu sous une forme précise. « FACTURES POUR LES ACHETEURS » sur la page « Portefeuille » fait émettre les factures par Stripe à votre place.",
          "Si vous avez moins de 18 ans, parlez-en d'abord à un parent ou à un tuteur. La possibilité d'avoir un compte Stripe ou d'exercer une activité dépend des conditions de Stripe et de la loi locale.",
        ],
      },
      {
        type: "note",
        text: "Ce sont des informations générales, pas un conseil juridique ni fiscal, et les règles varient selon les pays. Avant de vendre, renseignez-vous auprès de votre administration fiscale locale ou d'un comptable, et conservez leur réponse par écrit.",
      },
    ],
  },

  {
    section: "Compte",
    slug: "plans",
    title: "Offres : Free, Pro et Network",
    summary: "Commencez gratuitement et montez en gamme quand vous grandissez.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Prix par mois", "Gratuit, pour toujours", planPrices("PRO"), planPrices("NETWORK")],
          ["Commission de la plateforme sur les ventes", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Frais de traitement Stripe", "Payés à Stripe", "Payés à Stripe", "Payés à Stripe"],
          ["Vos boutiques", ...planCount("shops", "Illimité")],
          ["Serveurs par boutique", ...planCount("serversPerShop", "Illimité")],
          ["Produits visibles par boutique", ...planCount("activeProductsPerShop", "Illimité")],
          ["Membres d'équipe par boutique", ...planSeats("Propriétaire seul", "{n}, avec rôles")],
          ["Graphiques de ventes", `${ANALYTICS_DAYS.BASIC} jours`, `${ANALYTICS_DAYS.PRO} jours`, `${ANALYTICS_DAYS.NETWORK} jours`],
          ["Produits, paiement, livraison par le plugin, bons et codes promo", "Oui", "Oui", "Oui"],
          ["Variantes, packs et stock", ...planHas("advancedProducts", "Oui", "Non")],
          ["Promos et publications programmées", ...planHas("scheduledPromotions", "Oui", "Non")],
          ["Codes promo avancés", ...planHas("advancedCoupons", "Oui", "Non")],
          ["Thèmes premium", ...planHas("premiumThemes", "Oui", "Non")],
          ...(DOMAINS ? [["Domaine personnalisé", DOMAINS_ON_BASIC ? "Oui" : "Non", "Oui", "Oui"]] : []),
          ["Widgets de boutique et apparence avancée", ...planHas("advancedAppearance", "Oui", "Non")],
          ["Masquer « Powered by quickshop »", ...planHas("branding", "Oui", "Non")],
          ["Rapports avancés, exports CSV et sauvegarde de la boutique", ...planHas("exports", "Oui", "Non")],
          ["CSS personnalisé", ...planHas("customCss", "Oui", "Non")],
          ["Rôles d'équipe", ...planHas("advancedRoles", "Oui", "Non")],
          ["API REST en lecture seule", ...planHas("apiAccess", "Oui", "Non")],
          ["Vue d'ensemble de toutes les boutiques et de tous les serveurs", ...planHas("networkManagement", "Oui", "Non")],
          ["Assistance prioritaire", ...planHas("prioritySupport", "Oui", "Non")],
        ],
      },
      {
        type: "p",
        text: "Illimité veut dire sans limite d'offre, dans le cadre d'un usage raisonnable. Les produits visibles sont ceux qui ne sont pas masqués, un serveur correspond à une adresse interne de vos modes de serveur, et les membres d'équipe incluent les invitations en attente. Les frais de traitement de Stripe ne font partie d'aucune offre : Stripe les prélève sur votre propre solde Stripe.",
      },
      { type: "heading", text: "Ce que comprend chaque offre" },
      {
        type: "p",
        text: `Avec Free, vous ouvrez ${FREE_LIMITS.shops} boutique avec ${FREE_LIMITS.serversPerShop} serveur et jusqu'à ${FREE_LIMITS.activeProductsPerShop} produits visibles. Vous vendez des grades, kits et clés que le plugin livre, proposez des codes promo avec un pourcentage de réduction, une limite d'utilisation et une date de fin, utilisez les thèmes standard, une barre d'annonce et un widget communauté, et voyez ${ANALYTICS_DAYS.BASIC} jours de graphiques de ventes. Chaque offre a la page « Serveurs » et, sur chaque commande, une chronologie de livraison, du paiement jusqu'au serveur qui l'a exécutée. Vous seul gérez la boutique.`,
      },
      {
        type: "p",
        text: `Pro est fait pour les serveurs en croissance : jusqu'à ${PRO_LIMITS.shops} boutiques, ${PRO_LIMITS.serversPerShop} serveurs et ${PRO_LIMITS.activeProductsPerShop} produits visibles par boutique, ${PRO_LIMITS.teamMembers} membres d'équipe par boutique, ${ANALYTICS_DAYS.PRO} jours de graphiques de ventes et une commission de ${PRO_FEE}. Il ajoute :`,
      },
      {
        type: "list",
        items: [
          "Variantes et packs : vendez le VIP pour 30, 90 et 365 jours comme options d'un seul produit, regroupez des produits en pack et arrêtez la vente au stock que vous fixez.",
          "Promos et publications programmées : une promo ou un nouveau produit commence et se termine aux heures que vous choisissez.",
          "Codes promo avancés : un montant fixe de réduction, une date de début, un panier minimum, des codes réservés à certains produits ou catégories, et une limite par joueur.",
          DOMAINS
            ? "Thèmes premium, un domaine personnalisé, des widgets de boutique pour un objectif de ventes et les achats récents, et des réglages d'apparence avancés."
            : "Thèmes premium, des widgets de boutique pour un objectif de ventes et les achats récents, et des réglages d'apparence avancés.",
          "Rapports avancés, exports CSV de vos commandes et ventes, et une sauvegarde de toute la boutique.",
          "Le contrôle de la marque, par exemple masquer « Powered by quickshop » sur votre boutique.",
        ],
      },
      {
        type: "p",
        text: `Network est fait pour les réseaux avec beaucoup de serveurs et une équipe : aucune commission de la plateforme (${NETWORK_FEE}), aucune limite d'offre sur les boutiques, les serveurs ou les produits, ${NETWORK_LIMITS.teamMembers} membres d'équipe par boutique et ${ANALYTICS_DAYS.NETWORK} jours de graphiques de ventes. Il comprend tout Pro et ajoute :`,
      },
      {
        type: "list",
        items: [
          "Des rôles d'équipe, pour que le support traite les commandes et les livraisons sans toucher aux produits ni aux versements.",
          "Une API REST en lecture seule pour vos propres outils et tableaux de bord.",
          "Du CSS personnalisé par-dessus n'importe quel thème.",
          "Une vue d'ensemble de toutes vos boutiques et de tous vos serveurs.",
          "L'assistance prioritaire.",
        ],
      },
      {
        type: "p",
        text: "Un administrateur peut aussi accorder à un compte Pro ou Network, avec ou sans date de fin. La page « Compte » affiche alors l'offre comme accordée et jusqu'à quand ; vous obtenez la plus élevée entre l'offre que vous payez et celle qui est accordée, et quand l'octroi se termine, l'offre que vous payez s'applique de nouveau.",
      },
      {
        type: "p",
        text: "Vous payez l'offre payante en PLN, EUR ou USD. Le paiement suggère une devise d'après la langue du navigateur, et vous pouvez la changer ; l'abonnement et ses factures restent dans cette devise. Les frais de traitement de Stripe s'appliquent dans chaque offre, et une commission individuelle convenue avec vous remplace le taux de l'offre.",
      },
      {
        type: "p",
        text: "Le paiement, les versements, le plugin, les modes de serveur, les bons, le MOTD et la page Look fonctionnent de la même façon dans chaque offre. Aucune offre ne supprime de commandes ; l'historique des graphiques limite seulement ce que les graphiques affichent.",
      },
      { type: "heading", text: "Changer d'offre" },
      {
        type: "p",
        text: "Ouvrez « Compte », puis « Voir les plans » ou « Gérer le plan ». Depuis Free, choisir Pro ou Network ouvre un paiement Stripe qui demande une adresse de facturation ; le nom de l'entreprise et le numéro fiscal sont facultatifs. L'offre change une fois le paiement confirmé et se renouvelle chaque mois jusqu'à ce que vous l'annuliez.",
      },
      {
        type: "p",
        text: "Avec une offre payante, « Passer à Pro » ou « Passer à Network » ouvre une page Stripe qui, avant la confirmation, montre le montant au prorata de la fin de la période de facturation. L'abonnement garde sa devise ; pour payer dans une autre, annulez l'offre et recommencez-en une quand l'ancienne se termine.",
      },
      { type: "p", text: "« Passer à Free » ouvre la page de facturation de Stripe, où vous annulez l'offre. L'offre reste active jusqu'à la fin de la période payée, et la page « Compte » indique jusqu'à quand." },
      { type: "p", text: "Chaque paiement reçoit une facture, visible dans « Factures » sur la page « Compte » avec le PDF. Voir [Factures et reçus](#invoices)." },
      {
        type: "p",
        text: `Passer à une offre inférieure ne supprime rien. Les boutiques, serveurs, produits et membres d'équipe au-delà des nouvelles limites continuent de fonctionner ; vous ne pouvez simplement plus en ajouter tant que vous dépassez une limite. Après un retour à Free, les nouvelles ventes ont une commission de ${FEE}, les graphiques de ventes plus longs sont verrouillés${DOMAINS && !DOMAINS_ON_BASIC ? ", les domaines personnalisés cessent d'ouvrir la boutique mais restent enregistrés" : ""}, les boutiques avec un thème premium passent à l'apparence par défaut et le CSS personnalisé ne s'applique plus. Les promos programmées que vous avez déjà créées continuent de s'exécuter.`,
      },
      { type: "note", text: "quickshop et quickpay partagent un même compte : une seule offre couvre donc les deux." },
    ],
  },
  {
    section: "Compte",
    slug: "api",
    title: "API REST",
    summary: "Lisez vos commandes, produits et ventes depuis vos propres outils.",
    blocks: [
      { type: "p", text: "L'offre Network inclut une API REST en lecture seule pour les boutiques dont vous êtes propriétaire. Servez-vous-en pour alimenter un bot Discord, un tableur ou votre propre tableau de bord. Elle ne modifie jamais rien dans vos boutiques." },
      { type: "heading", text: "Clés d'API" },
      { type: "p", text: `Ouvrez « Compte » dans le tableau de bord et trouvez « API Network ». Choisissez « Toutes vos boutiques » ou une seule boutique, puis cliquez sur « Nouvelle clé API ». La clé commence par qsa_ et ne s'affiche en entier qu'une fois : copiez-la tout de suite. Vous pouvez garder jusqu'à ${MAX_API_KEYS} clés d'API, voir quand chacune a servi pour la dernière fois et révoquer n'importe laquelle.` },
      { type: "note", text: "Les clés d'API et les clés du plugin sont distinctes. Une clé du plugin ne fonctionne jamais avec l'API REST, et une clé d'API ne fonctionne jamais dans le plugin. Traitez les clés d'API comme des mots de passe." },
      { type: "p", text: "Seul le propriétaire d'une boutique peut créer une clé pour elle. Les boutiques que vous aidez seulement à gérer en tant que membre de l'équipe ne font pas partie de l'API. La clé vérifie votre offre à chaque requête : si votre offre n'inclut plus l'accès à l'API, les requêtes sont refusées avec 403 et le code plan_feature jusqu'à votre retour sur Network. La révocation d'une clé fonctionne avec toutes les offres." },
      { type: "heading", text: "Envoyer des requêtes" },
      { type: "p", text: "Envoyez la clé dans l'en-tête Authorization comme jeton Bearer. Chaque réponse est en JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Ce qu'il renvoie"],
        rows: [
          ["GET /api/v1/shops", "Les boutiques que la clé peut lire, de la plus ancienne à la plus récente : id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Les commandes, de la plus récente à la plus ancienne. limit (1 à ${ORDER_PAGE_MAX}, ${ORDER_PAGE_DEFAULT} par défaut), cursor (le next_cursor de la page précédente) et since (une date ISO 8601 ou des secondes Unix ; les commandes créées à ce moment ou après).`],
          ["GET /api/v1/shops/{id}/products", `Tous les produits, masqués compris, dans un ordre stable. limit (1 à ${ORDER_PAGE_MAX}, ${ORDER_PAGE_DEFAULT} par défaut) et cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Le chiffre d'affaires et le nombre de commandes par jour UTC sur les days derniers jours, aujourd'hui compris, sans les commandes remboursées. days de 1 à ${PLANS.NETWORK.analyticsDays}, 30 par défaut.`],
        ],
      },
      { type: "p", text: "Les commandes et les produits arrivent par pages sous la forme { \"data\": [...], \"next_cursor\": \"...\" }. Renvoyez next_cursor comme cursor pour obtenir la page suivante ; quand il vaut null, il n'y en a plus. Les boutiques arrivent sous la forme { \"data\": [...] } et les ventes comme un seul objet { \"data\": {...} }. Les heures sont en secondes Unix, les jours de vente sont des dates YYYY-MM-DD et les montants sont de simples nombres." },
      {
        type: "list",
        items: [
          "Une commande contient id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed et created_at. Les adresses e-mail des acheteurs ne font jamais partie de l'API.",
          "Un produit contient id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at et updated_at.",
          "Les ventes contiennent currency, days, revenue, orders et series, avec une entrée { day, revenue, orders } par jour.",
        ],
      },
      { type: "heading", text: "Erreurs et limites" },
      { type: "p", text: "Une erreur est un JSON avec error: true et un message, et la plupart des erreurs portent aussi un code." },
      {
        type: "table",
        columns: ["Statut", "Signification"],
        rows: [
          ["400", "Un paramètre n'est pas valide (code bad_request), par exemple une valeur de cursor, since ou days. Le message indique lequel."],
          ["401", "La clé est absente, erronée, révoquée ou n'est pas une clé d'API (code unauthorized)."],
          ["403", "Votre offre n'inclut pas l'accès à l'API (code plan_feature)."],
          ["404", "Aucune boutique avec cet id pour cette clé (code not_found) : elle n'est pas à vous, ou la clé est liée à une autre boutique."],
          ["429", `Trop de requêtes. Chaque clé peut faire ${API_REQUESTS_PER_MINUTE} requêtes par minute ; attendez le nombre de secondes indiqué par Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Compte",
    slug: "account",
    title: "Votre compte",
    summary: "Connexion, clés, export des données et suppression du compte.",
    blocks: [
      {
        type: "p",
        text: "Vous vous connectez via Discord ; il n'y a pas de mot de passe. La page « Compte » contient votre offre, les factures de l'offre, les documents de commissions et les avoirs dans « Factures », les clés d'API dans « Clés API », « Demander vos données » et « Supprimer le compte ».",
      },
      { type: "heading", text: "Factures" },
      {
        type: "p",
        text: "« Factures » liste vos documents les plus récents, jusqu'à 24 factures et 24 avoirs : les factures de l'offre avec numéro, date, total et statut (« Payée », « À payer », « Annulée » ou « Impayée »), les documents mensuels dans « FRAIS DE PLATEFORME » et, en dessous, les avoirs, chacun avec son PDF. « Informations de facturation » ouvre la page de facturation de Stripe, où vous modifiez le prénom et le nom ou la raison sociale, l'adresse, le numéro fiscal ou l'e-mail sur les documents suivants ; le nom de l'entreprise et le numéro fiscal sont facultatifs. Le bouton apparaît quand vous avez déjà un profil de facturation, c'est-à-dire après le premier paiement d'une offre ou le premier document de commissions.",
      },
      { type: "heading", text: "Récupérer vos données" },
      {
        type: "p",
        text: "« M'envoyer mes données » envoie à votre e-mail Discord un fichier avec tout ce qui est enregistré sur votre compte dans quickshop et quickpay - boutiques, produits, commandes, serveurs, sites, ventes et achats. Vous pouvez le demander deux fois par heure.",
      },
      { type: "heading", text: "Supprimer le compte" },
      {
        type: "p",
        text: "quickshop et quickpay partagent un même compte : la suppression ferme donc les deux et ne peut pas être annulée. La page suivante liste tout ce qu'il faut régler d'abord et vous demande de saisir une phrase de confirmation.",
      },
      {
        type: "list",
        items: [
          "Supprimez d'abord vos boutiques. Cela supprime définitivement leurs commandes : téléchargez donc vos données avant.",
          "Annulez l'offre Pro ou Network et attendez la fin de l'abonnement.",
          "Les affaires de quickpay, comme les versements des serveurs Discord, les abonnements des sites, les litiges ouverts et les demandes de versement en attente, se règlent dans quickpay.",
        ],
      },
      {
        type: "p",
        text: "Sont supprimés tout de suite : la connexion Discord, toutes les sessions, les clés d'API du plugin, vos adhésions aux boutiques d'autres personnes, les invitations qui vous ont été envoyées, ainsi que votre nom, votre e-mail, votre avatar et votre nom d'utilisateur Discord. Sans votre nom ni votre e-mail, restent : les enregistrements des ventes de quickpay, que la réglementation comptable et les règles de rétrofacturation exigent. Le compte Stripe lui-même n'est pas supprimé - vous le gérez dans Stripe. Se reconnecter plus tard crée un nouveau compte vide.",
      },
    ],
  },
  {
    section: "Compte",
    slug: "legal",
    title: "Conditions, confidentialité et cookies",
    summary: "Les documents et les choix qui vous concernent, vous et vos acheteurs.",
    blocks: [
      {
        type: "p",
        text: "Les Conditions d'utilisation, les Conditions pour les vendeurs, l'Accord de traitement des données, la Politique de confidentialité et la Politique de cookies sont publiés en anglais et en polonais. Créer une boutique, connecter Stripe et acheter une offre vous demandent d'accepter les versions en vigueur quand elles ont changé.",
      },
      { type: "p", text: "Le vendeur, c'est vous : vos acheteurs achètent chez vous, et quickshop gère le paiement sur votre compte Stripe. Votre boutique l'indique aux acheteurs à côté du bouton de paiement." },
      {
        type: "p",
        text: "quickshop utilise des cookies essentiels pour que la connexion fonctionne. Le comptage des visites par Vercel Analytics ne se charge qu'après un clic sur « Accepter les statistiques » ; « Refuser les statistiques » le laisse désactivé. Vous pouvez changer votre choix à tout moment avec « Cookie settings » sur la page de la politique de cookies.",
      },
      {
        type: "note",
        text: "quickshop n'est pas un produit officiel de Minecraft et n'est ni approuvé par Mojang ou Microsoft ni associé à eux. Assurez-vous que ce que vous vendez respecte le CLUF de Minecraft et les lignes directrices de Mojang sur l'usage commercial.",
      },
    ],
  },

  {
    section: "Aide",
    slug: "troubleshooting",
    title: "Dépannage",
    summary: "Les problèmes courants et que faire.",
    blocks: [
      { type: "heading", text: "Une commande reste « En attente »" },
      {
        type: "list",
        items: [
          "Le serveur tourne-t-il, et « Paramètres » de la boutique affiche-t-il « Plugin connecté » ? Sinon, vérifiez shopId et apiKey et tapez /quickshop test, ou /quickshopv test sur Velocity.",
          "Ouvrez la page « Serveurs » de la boutique : elle liste chaque serveur dont le plugin interroge quickshop, le moment de son dernier contact et les commandes qui l'attendent. La page de la commande montre son historique de livraison (envoyée, livrée, relancée ou marquée à la main), la dernière erreur signalée par un plugin récent et, le cas échéant, « Relancer la livraison ».",
          "Dans un réseau : le SERVER de la commande correspond-il exactement au serverInternalIp d'un backend, avec la même casse et le même port ? Un backend ne reçoit que les commandes de son adresse : une différence laisse donc la commande en « En attente » sans aucune ligne dans le journal. Changer l'adresse d'un mode déplace ses commandes en attente : réglez donc aussi serverInternalIp sur la nouvelle adresse.",
          "deliverToOfflinePlayers vaut-il false alors que l'acheteur est hors ligne ? La commande sera livrée quand il rejoindra le serveur.",
          "La commande est-elle « Bloquée » ? Un paiement en litige attend Stripe.",
          "Regardez le journal du serveur. Le plugin inscrit une seule fois qu'il a ignoré une commande dont le pseudo est invalide ou trop grande pour l'API (exécutez ses commandes vous-même, puis « Marquer comme livrée »). Les commandes suspendues pour des acheteurs hors ligne ne sont inscrites dans le journal qu'avec debug: true.",
          "La page de la commande indique-t-elle « LIVRER À LA MAIN » ? La commande couvre plusieurs serveurs et a été enregistrée avant que les commandes ne soient découpées. Exécutez ses commandes sur les bons serveurs, puis « Marquer comme livrée ».",
        ],
      },
      { type: "heading", text: "Messages que voient les joueurs" },
      { type: "p", text: "Les joueurs voient les messages dans la langue de la boutique. Ci-dessous, ils sont dans leur version française." },
      {
        type: "table",
        columns: ["Message", "Pourquoi", "Que faire"],
        rows: [
          ["Cette boutique n'est pas encore ouverte", "La boutique n'a pas encore de thème.", "Installez un thème dessus."],
          ["Cette boutique ne peut pas encore accepter de paiements", "Stripe n'est pas connecté ou n'est pas prêt.", "Terminez Stripe sur la page « Portefeuille »."],
          ["Le montant minimum de commande est de ...", "Le total après les codes promo est inférieur au minimum Stripe de la devise.", "Ajoutez des articles. Les articles gratuits passent par un code à 100 % ou un bon."],
          [
            "Cette commande est inférieure au plus petit paiement que cette boutique peut accepter",
            "Une fois converti dans la devise de versement, le total est inférieur au minimum de cette devise.",
            "Ajoutez des articles ou fixez les prix de la boutique dans la devise de versement.",
          ],
          ["Cette boutique est fermée", "Un bon d'une boutique dont le propriétaire a supprimé son compte ou est en train de le faire.", "Rien à faire ; la boutique ne délivre plus d'objets."],
          ["Plus disponible et retiré de votre panier", "Le produit a été masqué ou supprimé après le chargement de la page.", "Rien ; le reste peut encore être acheté."],
          ["Entrez votre pseudo en jeu : 3 à 16 lettres, chiffres ou tirets bas", "Le pseudo n'est pas un nom Java Edition.", "Utilisez le pseudo exact de Minecraft."],
          ["Ce code n'est pas valide / Ce code a déjà été entièrement utilisé", "Code erroné ou plus d'utilisations restantes.", "Vérifiez-le sur la page « Codes promo »."],
          ["Vous avez déjà un paiement en cours avec ce code", "Une utilisation est réservée pour un paiement non terminé.", "Terminez-le ou attendez environ 30 minutes."],
          ["Ce code de bon n'est pas valide / Ce bon a déjà été utilisé", "Code erroné ou déjà utilisé.", "Vérifiez-le sur la page « Bons d'achat »."],
          ["Impossible de lancer le paiement", "Stripe a refusé le paiement.", "Réessayez ou vérifiez votre compte Stripe."],
          ["Too many requests (toujours en anglais)", "Trop de tentatives en une minute.", "Attendez une minute."],
        ],
      },
      { type: "heading", text: "Messages que vous voyez" },
      {
        type: "table",
        columns: ["Message", "Que faire"],
        rows: [
          [
            "« Couldn't connect. Check your shopId and apiKey. » (en jeu)",
            "Recopiez les deux depuis « Paramètres ». Une clé supprimée, ou une clé de boutique utilisée pour une autre boutique, ne fonctionnera pas non plus. Si les deux sont corrects, quickshop a répondu par une erreur : réessayez un peu plus tard.",
          ],
          ["« quickshop is rate limiting this shop right now. Try again in ... » (en jeu)", "Plus de 20 tests par minute pour cette boutique. Attendez le temps indiqué."],
          ["« Aucun plugin ne s'est encore connecté »", "Aucun plugin ne s'est encore connecté à quickshop pour cette boutique. Vérifiez la configuration, rechargez, puis testez."],
          ["« ... includes up to ... stores. ... raises the limit. »", "La limite de boutiques de votre offre. Vos boutiques continuent de fonctionner ; supprimez-en une dont vous n'avez plus besoin, ou passez à une offre supérieure dans « Compte »."],
          ["« Le taux de change du jour n'a pas pu être chargé, rien n'a donc été modifié »", "Enregistrer une nouvelle devise demande un taux de change. Réessayez dans quelques minutes."],
          ["« ... have an open Stripe dispute / are not delivered yet / are still open »", "La boutique ne peut pas encore être supprimée. Voir [Réglages de la boutique](#shop-settings)."],
          ["« Ce thème est inclus avec les plans Pro et Network »", "Les thèmes premium exigent Pro ou Network sur le compte du propriétaire de la boutique."],
          ["« Seul le propriétaire de la boutique peut changer le thème »", "Demandez au propriétaire de l'installer."],
          ["« You can keep at most 10 credentials »", "Supprimez une clé inutilisée sur la page « Compte »."],
        ],
      },
      { type: "p", text: "Rien ne se charge ? La page d'état indique si quickshop, son API et les domaines personnalisés fonctionnent : https://status.kotelek.dev" },
      { type: "p", text: "Ça ne marche toujours pas ? Demandez sur le Discord de quickshop : https://quickshop.kotelek.dev/discord" },
    ],
  },
];
