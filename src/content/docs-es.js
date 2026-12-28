// Spanish documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Spanish versions show them.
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

export const CURRENCY_NAMES_ES = Object.freeze({
  PLN: "esloti polaco",
  EUR: "euro",
  USD: "dólar estadounidense",
  GBP: "libra esterlina",
  CAD: "dólar canadiense",
  AUD: "dólar australiano",
  CHF: "franco suizo",
  SEK: "corona sueca",
  NOK: "corona noruega",
  DKK: "corona danesa",
  CZK: "corona checa",
  BRL: "real brasileño",
  JPY: "yen japonés",
});

export const LANGUAGE_NAMES_ES = Object.freeze({
  en: "inglés",
  pl: "polaco",
  de: "alemán",
  fr: "francés",
  es: "español",
  it: "italiano",
  pt: "portugués (Brasil)",
  nl: "neerlandés",
  sv: "sueco",
  nb: "noruego",
  da: "danés",
  fi: "finés",
  cs: "checo",
  sk: "eslovaco",
  hu: "húngaro",
  ro: "rumano",
  tr: "turco",
  uk: "ucraniano",
  ja: "japonés",
});

export const VARIABLE_DESCRIPTIONS_ES = Object.freeze({
  player: "Nick de Minecraft del comprador",
  product: "Nombre de este producto",
  price: "Precio de una unidad en tu tienda, antes de los códigos promocionales",
  currency: "Código de la moneda de tu tienda",
  shop: "Nombre de tu tienda",
  order_id: "ID del pedido, útil en los registros y para ayudar a los compradores",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Ninguna" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_ES[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_ES[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("es-ES");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("es-ES")} a ${max.toLocaleString("es-ES")}`];
});

const CUSTOM_DOMAIN = {
  section: "Ventas",
  slug: "custom-domain",
  title: "Dominio propio",
  summary: "Abre tu tienda en tu propio dominio, por ejemplo shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Tu tienda puede funcionar en un dominio que ya tengas, por ejemplo shop.example.com, en lugar de usar el enlace de quickshop. El pago, el plugin y la entrega funcionan igual: tras pagar en Stripe, los compradores vuelven a tu dominio, y el enlace de quickshop sigue funcionando.",
    },
    { type: "heading", text: "Configuración" },
    {
      type: "steps",
      items: [
        "Abre los «Ajustes» de la tienda, busca «Dominio propio», escribe el dominio y haz clic en «Añadir dominio». El panel te mostrará dónde gestionas el DNS de ese dominio, por ejemplo en Cloudflare.",
        DOMAIN_CONNECT
          ? "Si el panel ofrece «Conectar con Cloudflare», haz clic, inicia sesión en Cloudflare si hace falta y aprueba el cambio. Cloudflare añadirá los dos registros con «DNS only» y te devolverá a «Ajustes», donde el DNS se comprobará solo. Si no, o si lo prefieres, haz clic en «Añadir registros a mano»."
          : "Inicia sesión donde gestionas el DNS de ese dominio (en tu registrador, en Cloudflare, OVH, etc.).",
        `${DOMAIN_CONNECT ? "Para añadir los registros a mano, crea" : "Crea"} cada uno exactamente como en la tabla del panel: tipo, nombre, valor y, en Cloudflare, «Proxy status» en «DNS only».`,
        "Espera unos minutos y haz clic en «Comprobar DNS». Cuando pasen las dos comprobaciones, el dominio queda en estado «Live».",
        "Abre el dominio. La primera visita puede tardar unos segundos, porque en ese momento se emite el certificado HTTPS.",
      ],
    },
    { type: "heading", text: "Registros" },
    {
      type: "table",
      columns: ["Tu dominio", "Registro", "Valor", "Proxy"],
      rows: [
        ["Subdominio, p. ej. shop.example.com", "CNAME con el nombre shop", PROXY_HOST, "DNS only"],
        ["Dominio raíz, p. ej. example.com", "Registro A con el nombre @", "La dirección IP que muestra el panel", "DNS only"],
        ["Cualquiera", "TXT con el nombre _quickshop.shop (o _quickshop para el dominio raíz)", "quickshop-verify= y el código que muestra el panel", "Sin proxy"],
      ],
    },
    {
      type: "p",
      text: "El registro TXT confirma que el dominio es tuyo y lo vincula a esta tienda, de modo que nadie más puede conectarlo. No lo borres. Los nombres se indican relativos a tu dominio, como pide la mayoría de los proveedores de DNS: shop, @ o _quickshop.shop. Si tu proveedor exige el nombre completo, por ejemplo _quickshop.shop.example.com, usa el nombre en gris que el panel muestra bajo cada registro.",
    },
    {
      type: "note",
      text: "En Cloudflare, el registro CNAME o A debe estar en «DNS only» (nube gris), nunca en «Proxied» (nube naranja). La nube naranja oculta la dirección de quickshop, así que «Comprobar DNS» no pasará y el dominio no recibirá certificado HTTPS. El panel escribe «DNS only» junto a cada registro que tiene interruptor de proxy.",
    },
    {
      type: "note",
      text: `Un subdominio es lo más sencillo. En la mayoría de los proveedores el dominio raíz no puede tener un registro CNAME, así que usa un registro A. ALIAS, ANAME o el aplanamiento de CNAME (CNAME flattening) en el dominio raíz, apuntando a ${PROXY_HOST}, también funcionan. Una tienda puede usar tu dominio (example.com) o un subdominio suyo (shop.example.com), no uno más profundo como a.shop.example.com.`,
    },
    { type: "heading", text: "Cuánto tarda" },
    {
      type: "p",
      text: "La mayoría de los proveedores publica los registros nuevos en unos minutos, algunos en unas horas y, en casos raros, puede tardar hasta 48 horas. «Comprobar DNS» vuelve a comprobar los registros desde cero cada vez, así que si una comprobación aún no pasa, vuelve a hacer clic más tarde. Un registro modificado puede quedar en caché tanto tiempo como indicara su TTL anterior, por eso durante la configuración ayuda un TTL de 300 segundos.",
    },
    { type: "heading", text: "Planes y equipo" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "El dominio propio funciona en todos los planes."
        : "El dominio propio está incluido en los planes Pro y Network. Si el propietario de la tienda vuelve a Free, el dominio deja de abrir la tienda, pero se conserva y vuelve a funcionar en cuanto el propietario tenga Pro o Network.",
    },
    { type: "p", text: "Solo el propietario de la tienda puede añadir, conectar, comprobar o quitar un dominio. El inicio de sesión, el panel y los documentos legales siempre se abren en el propio quickshop." },
    { type: "heading", text: "Quitar un dominio" },
    { type: "p", text: "Haz clic en «Quitar» en «Ajustes». La tienda deja de funcionar en ese dominio al instante; después borra los registros en tu proveedor de DNS." },
    { type: "heading", text: "Solución de problemas" },
    {
      type: "table",
      columns: ["Lo que ves", "Solución"],
      rows: [
        ["«Not pointing to quickshop yet: No CNAME record / No A record»", "Falta el registro o aún no está publicado. Revisa su nombre y espera unos minutos."],
        ["«Con proxy de Cloudflare»", "El registro está en «Proxied» (nube naranja). En Cloudflare, edítalo y pon «Proxy status» en «DNS only» (nube gris)."],
        ["«Apunta a otro sitio»", "El registro CNAME o A tiene otro valor. Cámbialo por el valor que muestra el panel."],
        ["«Otro registro estorba»", "Un registro A adicional o un registro AAAA (IPv6) apunta a otro sitio, así que parte de los visitantes no llegará a la tienda. Borra el registro que indica el mensaje."],
        ["«TXT de propiedad aún no encontrado»", "Crea el registro TXT con el nombre y el valor del panel y espera unos minutos."],
        ["«El TXT de propiedad tiene otro valor»", "Copia otra vez el valor del panel, sin comillas ni espacios."],
        [
          "«Este dominio está conectado a otra tienda de quickshop»",
          "Alguien lo añadió antes. Si el dominio es tuyo, añade el registro TXT que se muestra, elimina cualquier otro registro TXT quickshop-verify= con el mismo nombre, espera unos minutos y añade el dominio de nuevo: pasará a tu tienda.",
        ],
        ["«Los dominios raíz aún no están disponibles»", "Usa un subdominio, por ejemplo shop.example.com."],
        [
          "Una advertencia de certificado o de privacidad en el navegador",
          "Espera un minuto y recarga la página; el certificado se emite en la primera visita. Si la advertencia sigue, haz clic en «Comprobar DNS»: el dominio debe estar en estado «Live».",
        ],
        ["Una página «No encontrado» normal en el dominio", "El dominio no está en estado «Live»: aún no está verificado, la tienda aún no está abierta o el propietario no tiene Pro ni Network."],
      ],
    },
  ],
};

export const DOCS_ES = [
  {
    section: "Primeros pasos",
    slug: "introduction",
    title: "Introducción",
    summary: "Qué es quickshop y cómo funciona la venta.",
    blocks: [
      {
        type: "p",
        text: "quickshop te permite vender objetos en tu servidor de juegos (rangos, llaves, kits y lo que quieras) y los entrega automáticamente en cuanto el jugador paga. Hoy se admiten servidores de Minecraft Java Edition con Spigot y Paper desde la 1.8.8, Folia desde la 1.20.1 y redes con BungeeCord, Waterfall y Velocity. Más juegos llegarán después. Los detalles están en el artículo [Plataformas compatibles](#platforms).",
      },
      {
        type: "p",
        text: "Todo consta de tres partes. En el panel creas tiendas, productos y pagos. En la página de la tienda compran los jugadores. El plugin de quickshop en tu servidor recibe los pedidos pagados y ejecuta sus comandos en la consola.",
      },
      {
        type: "p",
        text: "El dinero se queda contigo. Los pagos se crean en tu propia cuenta de Stripe, quickshop nunca guarda tu saldo y Stripe transfiere los fondos a tu cuenta bancaria según su calendario habitual. Empieza gratis y pasa a Pro o Network cuando te convenga una comisión menor o más tiendas.",
      },
      {
        type: "note",
        text: "Necesitas una cuenta de Discord para iniciar sesión, una cuenta de Stripe que pueda aceptar pagos en tu país y un servidor de Minecraft donde puedas instalar plugins. El panel también está en español; aquí los nombres de los botones van entre comillas.",
      },
      {
        type: "p",
        text: "¿Acabas de empezar? Lee en orden [Crea una tienda](#create-a-shop), [Conecta Stripe](#connect-stripe) y [Lista antes de abrir](#go-live). [Solución de problemas](#troubleshooting) reúne los mensajes más habituales y te dice qué hacer con ellos.",
      },
    ],
  },
  {
    section: "Primeros pasos",
    slug: "create-a-shop",
    title: "Crea una tienda",
    summary: "Abrirás tu primera tienda en un minuto.",
    blocks: [
      { type: "p", text: "Inicia sesión con Discord, abre el panel y haz clic en «Nueva tienda». El asistente te preguntará cinco cosas y mostrará al lado una vista previa de la tienda en directo:" },
      {
        type: "table",
        columns: ["Paso", "Qué elegir"],
        rows: [
          ["«Name»", `El nombre que se ve en la cabecera de la tienda, de hasta ${MAX_SHOP_NAME} caracteres.`],
          ["«Juego»", "Minecraft. Más juegos llegarán después."],
          ["«Moneda»", "La moneda con la que pagan los jugadores. En ella fijas los precios de los productos y en ella cobra Stripe. Consulta [Monedas e idiomas](#currencies-languages)."],
          [
            "«Idioma»",
            "El idioma de la tienda, del carrito, de los mensajes y del pago en Stripe. Al principio es el idioma de tu navegador, y elegir una moneda como PLN o JPY sugiere el idioma que le corresponde, hasta que elijas uno tú mismo.",
          ],
          ["«Resumen»", "Revisa todo y haz clic en «Crear tienda». «Editar» vuelve a cualquier paso."],
        ],
      },
      { type: "p", text: "Puedes cambiar el nombre, la moneda y el idioma más tarde en los «Ajustes» de la tienda." },
      { type: "heading", text: "Después de crearla" },
      {
        type: "p",
        text: "Llegas a la página de la tienda. Muestra las ganancias totales, un gráfico de ventas, los ingresos de las últimas 24 horas, 7 y 30 días, y la cuadrícula «Gestionar»: «Productos», «Modos de servidor», «Códigos de descuento», «Vales», «Pedidos», «Equipo», «MOTD» y «Ajustes». «Editar» abre los ajustes y «Ver» abre la página de la tienda en una pestaña nueva.",
      },
      {
        type: "note",
        text: "Una tienda nueva aún no está abierta. Su página responde «not found» y el pago se rechaza hasta que instales un tema. Hacia eso te lleva el banner «Elige un tema». Consulta [Lista antes de abrir](#go-live).",
      },
      { type: "heading", text: "Cuántas tiendas" },
      {
        type: "p",
        text: `Free incluye ${SHOP_LIMIT} tienda tuya, Pro hasta ${PRO_LIMITS.shops} y Network no tiene límite de plan, con un uso razonable. Las tiendas que otros han compartido contigo no cuentan. Lo habitual es una tienda por servidor o red. Las tiendas que ya tienes siguen funcionando si pasas a un plan inferior; solo no puedes abrir otra.`,
      },
      {
        type: "p",
        text: "Si quickshop te pide aceptar los documentos vigentes, lee los documentos indicados, marca la casilla y continúa. Ver, exportar tus datos y borrar la cuenta nunca lo exigen.",
      },
    ],
  },
  {
    section: "Primeros pasos",
    slug: "connect-stripe",
    title: "Conecta Stripe",
    summary: "Configura los pagos antes de empezar a vender.",
    blocks: [
      {
        type: "p",
        text: "Abre «Monedero» en el menú del panel y haz clic en «Conectar Stripe». Stripe te pedirá en sus propias páginas los datos de tu empresa y de tu cuenta bancaria, y después te devolverá aquí. Sin esto no podrás vender nada, porque los pagos van directamente a tu cuenta.",
      },
      {
        type: "table",
        columns: ["Estado", "Qué significa"],
        rows: [
          ["«No conectado»", "Todavía no tienes una cuenta de Stripe. Haz clic en «Conectar Stripe»."],
          ["«Configuración sin terminar»", "Stripe aún necesita datos. Haz clic en «Terminar la configuración de Stripe»; la página muestra cuántos puntos está esperando Stripe."],
          [
            "«En revisión»",
            "Los datos están enviados y Stripe los está revisando. Suele tardar hasta un día y no tienes que hacer nada. Una cuenta en modo de prueba puede quedarse aquí hasta que la pases a modo de producción.",
          ],
          ["«Conectado»", "Ya puedes vender. La página muestra tu país y la moneda de tus pagos."],
        ],
      },
      {
        type: "p",
        text: "La lista bajo el estado sigue «Datos de empresa enviados», «Pagos con tarjeta activados» y «Transferencias a tu banco activadas». «Panel de Stripe» abre tu cuenta de Stripe, donde ves pagos, reembolsos, disputas y transferencias. Una vez conectada, el interruptor «FACTURAS PARA COMPRADORES» de más abajo activa las facturas de Stripe para tus ventas (consulta [Facturas y comprobantes](#invoices)).",
      },
      {
        type: "note",
        text: "quickshop nunca ve los datos de las tarjetas ni tus claves de API de Stripe. Una sola cuenta de Stripe sirve para todas tus tiendas. Las tiendas que solo ayudas a gestionar como miembro del equipo cobran en la cuenta de Stripe de su propietario, no en la tuya.",
      },
    ],
  },
  {
    section: "Primeros pasos",
    slug: "go-live",
    title: "Lista antes de abrir",
    summary: "Todo lo que necesita la tienda antes de que los jugadores empiecen a comprar.",
    blocks: [
      {
        type: "steps",
        items: [
          "La página «Monedero» muestra Stripe como «Conectado».",
          "La tienda tiene un tema. Abre «Temas», elige un tema e instálalo en la tienda: eso es lo que abre la tienda.",
          "Hay al menos un producto con comandos y «Mostrar en la tienda» activado.",
          "El plugin está instalado, el ID de la tienda y la clave de API están en su configuración y /quickshop test responde «Connected to the API successfully.»",
          "Los «Ajustes» de la tienda muestran «Plugin conectado» en la sección «CONECTAR TU SERVIDOR».",
          "Haz una entrega de prueba: genera un cupón, canjéalo en la página de la tienda con tu nick y comprueba cómo se ejecutan los comandos. No cuesta nada y en «Pedidos» aparecerá como un pedido gratuito.",
        ],
      },
      {
        type: "p",
        text: "Después comparte el enlace del botón «Ver» de la página de la tienda: https://quickshop.kotelek.dev/shop/<el ID de tu tienda>. Las vistas previas de los enlaces en Discord y otros sitios muestran el logotipo y el nombre de tu tienda.",
      },
    ],
  },

  {
    section: "Tu tienda",
    slug: "shop-settings",
    title: "Ajustes de la tienda",
    summary: "Todas las opciones de la página «Ajustes».",
    blocks: [
      {
        type: "p",
        text: "Abre la tienda y haz clic en «Ajustes» (o en «Editar»). Los cambios se acumulan en una barra al pie de la pantalla: «Guardar cambios» (o Ctrl+S / Cmd+S) los guarda, «Descartar» los descarta, y si sales de la página con cambios sin guardar aparece un aviso.",
      },
      {
        type: "table",
        columns: ["Opción", "Qué hace", "Límites"],
        rows: [
          ["«Nombre de la tienda»", "Se ve en la cabecera de la tienda y en las vistas previas de los enlaces.", `Hasta ${MAX_SHOP_NAME} caracteres.`],
          ["«Logotipo»", "Se ve en la cabecera de la tienda y en las vistas previas de los enlaces.", "PNG, JPG, WEBP o GIF, hasta 2 MB."],
          ["«Moneda»", "La moneda con la que pagan los jugadores. Al guardar una nueva se recalculan los precios de todos los productos; detalles más abajo.", `Una de las ${CURRENCIES.length} monedas admitidas.`],
          [
            "«Idioma de la tienda»",
            "En este idioma ven los jugadores la tienda, el carrito y el pago de Stripe. Los nombres y las descripciones de los productos se quedan como los escribas.",
            `Uno de los ${LOCALES.length} idiomas admitidos.`,
          ],
          [
            "«Dirección de la red»",
            "La dirección pública a la que entran los jugadores, por ejemplo play.example.net. Entonces la tienda muestra el número de jugadores conectados y el botón «Copiar IP». Déjala vacía para ocultar ambos.",
            `Hasta ${MAX_NETWORK_ADDRESS} caracteres.`,
          ],
        ],
      },
      { type: "heading", text: "Cambiar la moneda" },
      {
        type: "p",
        text: "Guardar una moneda nueva exige confirmación y después recalcula los precios de todos los productos y los precios originales (los tachados) al cambio de hoy, redondeando al céntimo (al yen entero en JPY). Los jugadores ven los precios nuevos al instante. Los pedidos antiguos conservan su moneda. Los códigos de porcentaje no necesitan cambios. También se convierten los precios de las opciones, los precios de oferta fijos, los códigos de importe fijo, los carritos mínimos y la meta mensual.",
      },
      {
        type: "note",
        text: "Si no se puede obtener el tipo de cambio de hoy, no se guarda nada y el panel muestra «Today's exchange rate could not be loaded, so nothing was changed.» Inténtalo de nuevo en unos minutos.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "El panel «TEMA» muestra el tema instalado. Si el tema tiene más de una paleta de colores, el propietario puede cambiar de paleta aquí y la tienda usa los colores nuevos al instante. «Cambiar tema» abre la tienda de temas y «Personalizar aspecto» abre la página Look de la tienda. Consulta [Temas](#themes) y [Look](#look).",
      },
      { type: "heading", text: "Conectar tu servidor" },
      {
        type: "p",
        text: "Esta sección te guía por la configuración del plugin: «Crear una clave para esta tienda», «Copiar ID», pegar ambos valores en la configuración del plugin y el comando /quickshop test. El estado de debajo cambia cuando el plugin se conecta a quickshop. Consulta [Instalar el plugin](#install-plugin).",
      },
      { type: "heading", text: "Eliminar la tienda" },
      {
        type: "p",
        text: "Solo el propietario ve «ZONA DE PELIGRO». «Eliminar tienda» elimina para siempre la tienda junto con sus productos, modos de servidor, códigos promocionales, cupones, pedidos e imágenes subidas. Si quieres conservar el historial de pedidos, usa antes «Solicita tus datos» en la página «Cuenta». La eliminación se rechaza cuando:",
      },
      {
        type: "list",
        items: [
          "un pedido tiene una disputa abierta en Stripe: espera a que Stripe la cierre;",
          "un pedido de los últimos 120 días, de pago o gratuito, no está entregado ni reembolsado: entrégalo antes, márcalo como entregado o reembolsa el dinero;",
          "un pago de Stripe de esta tienda sigue abierto o espera un pago diferido, por ejemplo una transferencia bancaria: espera a que se pague o caduque (los pagos caducan en unos 30 minutos).",
        ],
      },
    ],
  },
  {
    section: "Tu tienda",
    slug: "currencies-languages",
    title: "Monedas e idiomas",
    summary: "En qué pagan los jugadores y en qué idioma leen.",
    blocks: [
      { type: "heading", text: "Monedas" },
      {
        type: "p",
        text: `La tienda tiene una sola moneda: ${CURRENCY_LIST}. Los jugadores siempre pagan en ella: la tienda no tiene selector de moneda. Si es distinta de la moneda de tus pagos, Stripe la convertirá.`,
      },
      {
        type: "p",
        text: "Todo pedido de pago, una vez aplicados los códigos promocionales, debe llegar como mínimo al mínimo de Stripe para esa moneda. El carrito muestra el mínimo mientras el total sea menor, y el pago responde «El importe mínimo del pedido es ...» con la cantidad. Un pedido gratuito (código del 100 % o cupón) no tiene mínimo. El precio de un producto se mueve dentro de los rangos de la tabla.",
      },
      {
        type: "table",
        columns: ["Moneda", "Pedido de pago más pequeño", "Precio de un producto"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "JPY no tiene fracciones: los precios son en yenes enteros.",
          "Si recibes los pagos de Stripe en otra moneda, Stripe convierte el total y este también debe cumplir el mínimo de esa moneda (por ejemplo 2.00 PLN o 15.00 CZK). Un total demasiado pequeño recibe el mensaje «Este pedido es menor que el pago mínimo que esta tienda puede aceptar. Añade más artículos.» Poner los precios en la moneda de tus pagos lo evita.",
        ],
      },
      { type: "heading", text: "Idiomas" },
      { type: "p", text: `La tienda habla el idioma fijado en «Ajustes»: ${LANGUAGE_LIST}. Los jugadores no pueden cambiarlo.` },
      {
        type: "p",
        text: "Se traducen: los botones, el carrito, los mensajes y los errores, y la página de pago de Stripe (para el ucraniano, Stripe elige el idioma por su cuenta). No se traducen: todo lo que escribes tú (nombre de la tienda, productos, modos de servidor, MOTD), los correos de confirmación y las vistas previas de los enlaces. Los documentos legales existen en inglés y en polaco; los demás idiomas enlazan a la versión en inglés.",
      },
    ],
  },
  {
    section: "Tu tienda",
    slug: "team",
    title: "Invita a gente a la tienda",
    summary: "Deja que tu equipo gestione la tienda sin compartir tu inicio de sesión.",
    blocks: [
      {
        type: "p",
        text: `Abre la tienda y haz clic en «Equipo» (en el menú de la tienda o en la cuadrícula «Gestionar») para invitar a alguien a ayudarte. Invitas por correo electrónico o por nombre de usuario de Discord: el que lleva @ y con el que se inicia sesión, no el nombre visible. Las plazas del equipo dependen del plan del propietario de la tienda: ninguna en Free, hasta ${PRO_LIMITS.teamMembers} personas por tienda en Pro y ${NETWORK_LIMITS.teamMembers} en Network, contando las invitaciones pendientes. Quien ya está en el equipo se queda si pasas a un plan inferior.`,
      },
      {
        type: "steps",
        items: [
          "Abre la tienda y luego «Equipo».",
          "Escribe el correo electrónico o el nombre de usuario de Discord y haz clic en «Invitar».",
          "La persona invitada recibe un correo con un enlace. Si no hay una dirección a la que enviarlo, el enlace va a tu portapapeles y lo envías tú mismo. «Invitaciones pendientes» muestra cada enlace con un botón para copiarlo.",
          "La persona inicia sesión con Discord y acepta la invitación. La tienda aparece entonces en su panel con la etiqueta «Compartida contigo».",
        ],
      },
      {
        type: "p",
        text: "La invitación solo sirve para la persona a la que se dirige: la invitación por correo, para la cuenta de Discord con ese correo; la invitación por nombre, para la cuenta con ese nombre de usuario de Discord. Es válida 7 días, hasta que se use o se retire. Puedes enviar hasta 20 invitaciones por hora.",
      },
      {
        type: "p",
        text: "En Pro, cada miembro del equipo gestiona toda la tienda: productos, modos de servidor, códigos promocionales, cupones, MOTD, pedidos y reembolsos. En Network das a cada persona un rol que decide lo que puede hacer, por ejemplo personal de soporte que gestiona pedidos y entregas pero no productos. Una clave de API creada por un miembro del equipo también funciona para esta tienda, así que puede poner en marcha el plugin en su propio servidor.",
      },
      {
        type: "note",
        text: "Solo tú, el propietario, puedes eliminar la tienda, cambiar su tema, su paleta o su Look, marcar pedidos como entregados a mano e invitar o quitar gente: tu plan, tus demás tiendas y tus pagos de Stripe siguen siendo tuyos. Cuando quitas a alguien en la página «Equipo», su acceso, incluidas sus claves de API de esta tienda, termina al instante. Un miembro del equipo también puede abandonar la tienda por su cuenta.",
      },
      { type: "heading", text: "Cuando se rechaza una invitación" },
      {
        type: "table",
        columns: ["Mensaje", "Qué hacer"],
        rows: [
          ["«This invitation was sent to ...»", "La persona ha iniciado sesión con otra cuenta de Discord. Que entre con la cuenta invitada."],
          ["«Sign out and sign in with Discord again ...»", "quickshop no pudo leer su nombre de usuario actual de Discord. Volver a iniciar sesión lo actualiza."],
          ["«Más de una cuenta coincide con este nombre de usuario de Discord»", "Invita a esa persona por correo electrónico."],
          ["«Esta invitación ya no es válida»", "La invitación ha caducado, se ha usado o se ha retirado. Envía una nueva."],
        ],
      },
    ],
  },
  {
    section: "Tu tienda",
    slug: "motd",
    title: "Mensaje del día (MOTD)",
    summary: "Novedades y enlaces en la parte superior de la tienda.",
    blocks: [
      {
        type: "p",
        text: "Abre la tienda y haz clic en «MOTD». Activa «Mostrar en mi tienda», rellena los campos que necesites y guarda (Ctrl+S / Cmd+S). La vista previa muestra el mensaje en ordenador y en móvil. No se muestra nada cuando el interruptor está desactivado o todos los campos están vacíos.",
      },
      {
        type: "table",
        columns: ["Campo", "Qué es", "Límite"],
        rows: [
          ["«Resalte»", "Una línea corta en el banner con un tono: «Info», «Éxito», «Advertencia» o «Peligro».", `${MOTD_LIMITS.highlight} caracteres`],
          ["«Título»", "Un encabezado de una sola línea.", `${MOTD_LIMITS.title} caracteres`],
          [
            "«MENSAJE»",
            "El texto principal. Admite **negrita**, *cursiva*, [etiqueta](https://example.com) y saltos de línea; todo lo demás se muestra como texto normal.",
            `${MOTD_LIMITS.body} caracteres`,
          ],
          ["«AVISO»", "Una nota más pequeña, por ejemplo el horario de un mantenimiento. Admite negrita, cursiva y enlaces.", `${MOTD_LIMITS.notice} caracteres`],
          ["«Enlaces»", "Botones, por ejemplo Discord o las Normas.", `Hasta ${MOTD_LIMITS.links}, etiquetas de hasta ${MOTD_LIMITS.linkLabel} caracteres`],
        ],
      },
      { type: "note", text: "Solo se aceptan enlaces https://, sin nombre de usuario ni contraseña en la dirección. Dónde aparece el MOTD en la página depende del tema." },
    ],
  },

  {
    section: "Ventas",
    slug: "add-products",
    title: "Añade productos",
    summary: "Crea los objetos que los jugadores pueden comprar.",
    blocks: [
      { type: "p", text: `En la tienda abre «Productos» y haz clic en «Añadir un producto». Un producto necesita un nombre, un precio y, normalmente, los comandos que lo entregan. Free muestra hasta ${FREE_LIMITS.activeProductsPerShop} productos en una tienda y Pro hasta ${PRO_LIMITS.activeProductsPerShop}; Network no tiene límite de plan. Los productos ocultos no cuentan.` },
      {
        type: "table",
        columns: ["Campo", "Qué hace", "Límites"],
        rows: [
          ["«Name»", "Lo que ve el jugador, por ejemplo «Rango VIP».", `Obligatorio, hasta ${PRODUCT_LIMITS.name} caracteres.`],
          ["«Descripción»", "Se ve bajo el nombre en la tienda. Los saltos de línea se conservan.", `Opcional, hasta ${PRODUCT_LIMITS.description} caracteres.`],
          ["«Imagen del producto»", "Se ve junto al producto en la página de la tienda.", "Opcional. PNG, JPG, WEBP o GIF, hasta 2 MB."],
          [
            "«Modo de servidor»",
            "Aparece cuando la tienda tiene modos de servidor. Los pedidos van al servidor de ese modo. Por defecto es «Sin modo concreto, aparece en Todos».",
            "Consulta [Modos de servidor y de red](#server-modes).",
          ],
          ["«Comandos»", "Los comandos de consola que entregan la compra. Consulta [Comandos y variables](#commands).", `Hasta ${PRODUCT_LIMITS.commands} comandos, ${PRODUCT_LIMITS.action} caracteres en total.`],
          [
            "«Precio»",
            "El precio de una unidad en la moneda de la tienda. Separa los céntimos con un punto, por ejemplo 9.99; JPY admite yenes enteros. El formulario avisa cuando una unidad cuesta menos que el pedido de pago más pequeño.",
            "Desde la unidad mínima hasta unos 100 000 dólares estadounidenses en tu moneda; consulta [Monedas e idiomas](#currencies-languages).",
          ],
          ["«Precio original»", "Se ve junto al precio, tachado, en una oferta.", "Opcional; debe ser mayor que el precio."],
          [
            "«Límite por pedido»",
            "El máximo de unidades de este producto en un pedido. Pon 1 para los rangos que el jugador solo necesita una vez.",
            `Opcional, de 1 a ${PRODUCT_LIMITS.maxPerOrder}. Si lo dejas vacío, se permiten 64.`,
          ],
          ["«Mostrar en la tienda»", "Desactivado oculta el producto: los jugadores no pueden verlo ni comprarlo, pero sus cupones siguen funcionando.", "Activado por defecto."],
        ],
      },
      { type: "p", text: "Se puede vender un producto sin comandos, pero entregarlo no hará nada en el servidor: úsalo solo para cosas que entregues tú mismo." },
      { type: "heading", text: "Gestionar los productos" },
      {
        type: "list",
        items: [
          "La página «Productos» muestra cada producto con su precio, su precio de oferta, su primer comando y las etiquetas «Oculto» y «Max» (límite por pedido). El buscador encuentra productos por nombre o comando.",
          "«Editar» abre el formulario. «Duplicar», en la parte superior del formulario, abre una copia con los campos rellenos y « (copia)» añadido al nombre; la copia solo se crea al guardar.",
          "Un cambio de precio llega a la tienda al instante. Un jugador que ya tiene el artículo en el carrito pagará el precio nuevo en la página de Stripe.",
          "Ocultar o eliminar un producto lo retira de la venta al instante. Un jugador que lo tiene en el carrito verá «Ya no está disponible y se quitó de tu carrito» y podrá pagar el resto.",
          "Eliminar un producto también elimina sus cupones. Los pedidos ya hechos se conservan, y los no entregados se seguirán entregando con los comandos con los que se compraron.",
        ],
      },
    ],
  },
  {
    section: "Ventas",
    slug: "import",
    title: "Importar desde Tebex o CraftingStore",
    summary: "Traslada categorías y paquetes en unos minutos.",
    blocks: [
      {
        type: "p",
        text: "¿Vienes de Tebex o de CraftingStore? Abre «Productos» en la tienda y haz clic en «Importar». quickshop leerá tu catálogo con tu clave, mostrará lo que ha encontrado y copiará los paquetes elegidos a la tienda como productos ocultos.",
      },
      {
        type: "steps",
        items: [
          "Elige Tebex o CraftingStore y pega la clave. En Tebex es el «Public token» del panel de creador, en «Developers», «API keys». En CraftingStore es el token de uno de tus servidores, en «Servers» de su panel.",
          "Haz clic en «Cargar paquetes». La lista muestra el nombre, el precio, la descripción y la imagen de cada paquete, agrupados por categoría, junto con lo que quickshop no puede copiar.",
          "Marca los paquetes que quieras y haz clic en «Importar». Los paquetes con el mismo nombre que un producto que ya está en la tienda empiezan desmarcados.",
          "La página siguiente muestra lo que aún necesita cada producto. Abre cada uno, añade los comandos, revisa el precio y activa «Mostrar en la tienda».",
        ],
      },
      { type: "heading", text: "Qué se copia" },
      {
        type: "table",
        columns: ["En la tienda antigua", "En quickshop"],
        rows: [
          ["Nombre del paquete", `Nombre del producto, hasta ${PRODUCT_LIMITS.name} caracteres.`],
          ["Precio", "El mismo número. No se convierte si la tienda antigua usaba otra moneda, así que revísalo."],
          ["Descripción", `Texto sin formato (se conservan los saltos de línea y las viñetas), hasta ${PRODUCT_LIMITS.description} caracteres.`],
          ["Imagen", "Se copia a quickshop cuando Tebex o CraftingStore la alojan ellos mismos y es un PNG, JPG, WEBP o GIF de hasta 2 MB."],
          [
            "Categoría",
            "Un modo de servidor con el mismo nombre (hasta 40 caracteres) y sin dirección interna, así que cualquier servidor puede entregarlo. Una subcategoría pasa a ser un modo «Categoría / Subcategoría», y un modo existente con el mismo nombre se reutiliza. Una tienda puede tener hasta 30 modos; los productos que pasen de ese límite se quedan sin modo. Desactiva esta opción para importar sin modos.",
          ],
          ["Cantidad desactivada (Tebex)", "Un límite por pedido de 1."],
        ],
      },
      { type: "heading", text: "Lo que completas a mano" },
      {
        type: "list",
        items: [
          "Los comandos. Ni Tebex ni CraftingStore comparten los comandos de los paquetes con otras aplicaciones, así que cada producto llega sin ellos. Consulta [Comandos y variables](#commands); el nick del comprador es {player}.",
          "Las suscripciones. quickshop vende compras únicas, así que los paquetes de Tebex disponibles solo por suscripción no se importan; los que se venden de ambas formas llegan como compras únicas.",
          "Los paquetes gratuitos, los paquetes sin precio y los precios fuera del rango de tu tienda no se importan. Regala objetos gratis con un cupón o con un código promocional del 100 %.",
          "Las opciones, las variables, los límites por jugador, las ofertas y los descuentos no se copian.",
          "Las imágenes alojadas en otro sitio no se copian. Súbelas en el formulario del producto.",
          "Los paquetes de categorías dinámicas de Tebex, que Tebex no muestra a otras aplicaciones.",
        ],
      },
      {
        type: "note",
        text: `La clave se usa solo para esta importación. quickshop no la guarda ni la registra, y no cambia nada en tu tienda antigua. Los productos importados están ocultos hasta que actives «Mostrar en la tienda», así que los jugadores nunca verán un producto sin comandos. Hasta ${MAX_IMPORT_PACKAGES} paquetes por importación.`,
      },
    ],
  },
  {
    section: "Ventas",
    slug: "commands",
    title: "Comandos y variables",
    summary: "Qué se ejecuta en el servidor cuando se entrega un pedido.",
    blocks: [
      {
        type: "p",
        text: `Un producto tiene hasta ${PRODUCT_LIMITS.commands} comandos de consola. Se ejecutan de arriba abajo en la consola del servidor, una vez por cada unidad comprada: un carrito con 3 llaves de cofre ejecutará el comando de la llave 3 veces. Omite la barra inicial: el editor la marcará y propondrá quitarla.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variables" },
      { type: "p", text: "Escribe { en un comando o abre «Variables» para insertar una variable. Bajo cada comando, el editor muestra cómo se ejecutará con valores de ejemplo." },
      {
        type: "table",
        columns: ["Variable", "Se sustituye por", "Ejemplo"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_ES[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} lo rellena el plugin en tu servidor; también funcionan {{player}} y %player%. Las demás las rellena quickshop al crear el pedido, así que funcionan con cualquier versión del plugin. {price} lleva dos decimales (ninguno en JPY). Cualquier otra cosa entre llaves se envía exactamente como la escribas, y el editor te avisa de ello.",
      },
      { type: "heading", text: "Plantillas" },
      {
        type: "p",
        text: "Las plantillas («Predefinidos») insertan un comando ya preparado con seleccionada la parte que sueles cambiar, así que basta con empezar a escribir. Necesitan en tu servidor el plugin indicado junto a ellas. Los nombres son los del panel.",
      },
      {
        type: "table",
        columns: ["Plantilla", "Plugin", "Comando"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Atajos del editor" },
      {
        type: "list",
        items: [
          "Enter añade un comando nuevo debajo y divide la línea donde está el cursor. Retroceso en un comando vacío lo elimina.",
          "Alt+flecha arriba y Alt+flecha abajo mueven el comando; los botones con flechas hacen lo mismo.",
          "Pegar varias líneas crea un comando por línea.",
          "Ctrl+Enter o Cmd+Enter guarda el producto.",
          "Los tabuladores y otros caracteres de control se rechazan.",
        ],
      },
      { type: "note", text: "Los comandos se copian a cada pedido en el momento de crearlo. Editar el producto después no cambia los pedidos que ya esperan a ser entregados." },
    ],
  },
  {
    section: "Ventas",
    slug: "promo-codes",
    title: "Códigos promocionales",
    summary: "Ofrece descuentos con códigos.",
    blocks: [
      { type: "p", text: "Abre «Códigos de descuento» en la tienda. Rellena «Código», «Descuento %» y, si quieres, «Usos máx.», y crea el código. Funciona en la tienda al instante." },
      {
        type: "table",
        columns: ["Campo", "Reglas"],
        rows: [
          ["«Código»", `Hasta ${MAX_CODE_LENGTH} caracteres, sin espacios, único en la tienda. Se guarda en mayúsculas; los jugadores pueden escribirlo con mayúsculas o minúsculas.`],
          ["«Descuento %»", "Un número entero de 1 a 100."],
          ["«Usos máx.»", `Vacío significa sin límite; si no, de 1 a ${MAX_USES}. Un uso se cuenta cuando empieza un pago con el código, y se devuelve si ese pago caduca sin pagarse.`],
        ],
      },
      {
        type: "p",
        text: "Cada código tiene el estado «Activo» o «Agotado» y una barra de uso. «Editar» cambia el descuento y el límite de usos; eliminarlo desactiva el código al instante. Un código puede tener fecha de fin; si no la tiene, elimínalo cuando termine la promoción.",
      },
      { type: "heading", text: "Al pagar" },
      {
        type: "list",
        items: [
          "Los jugadores escriben el código en el campo «Código promocional (opcional)» del carrito. El descuento aparece en la página de pago de Stripe.",
          "El porcentaje se descuenta de cada producto del carrito, redondeado por unidad. En Pro y Network, un código también puede descontar un importe fijo o aplicarse solo a algunos productos o categorías.",
          "Un código del 100 % hace que el pedido sea gratuito: se salta Stripe, no tiene mínimo y pasa directamente a la entrega.",
          "En los demás casos, el total con descuento aún debe alcanzar el pedido de pago más pequeño de tu moneda.",
        ],
      },
      { type: "heading", text: "Códigos con límite de usos" },
      {
        type: "p",
        text: "Cuando un jugador empieza un pago con un código, se le reserva un uso durante unos 30 minutos, de modo que el código nunca se usa más veces de las que permite el límite. Un pago abandonado devuelve el uso cuando Stripe lo hace caducar. Con un código con límite, un comprador, reconocido por su dirección de red, puede empezar un pago con ese código cada media hora (dos en los códigos con al menos 20 usos), pagado o no; el siguiente intento verá «Ya tienes un pago abierto con este código. Termínalo o inténtalo más tarde.» Los pagos con un código con límite ofrecen solo métodos que se confirman al instante, sin transferencias ni vales que tardan varios días en liquidarse.",
      },
      { type: "note", text: "Por eso, un código de 1 uso puede parecer agotado durante un máximo de media hora mientras alguien está en la página de Stripe sin pagar." },
    ],
  },
  {
    section: "Ventas",
    slug: "vouchers",
    title: "Cupones",
    summary: "Códigos de un solo uso que dan un producto gratis.",
    blocks: [
      { type: "p", text: "Un cupón es un código de un solo uso que da una unidad de un producto gratis. Es útil en concursos, en eventos y para ayudar a los jugadores." },
      {
        type: "steps",
        items: [
          "Abre «Vales» en la tienda. La tienda debe tener al menos un producto.",
          "Elige «Producto» y «Cuántos», hasta 50 a la vez, y haz clic en «Generar».",
          "Copia el código, o todos los nuevos a la vez, y repártelos. Los códigos tienen este aspecto: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Los jugadores los canjean en la página de tu tienda: «Canjear un cupón», y luego el código y el nick del juego. No hace falta pagar. quickshop registra un pedido gratuito y el plugin lo entrega como cualquier otro, ejecutando los comandos del producto una vez.",
      },
      {
        type: "list",
        items: [
          "Cada código funciona una vez. La lista muestra «Listo» o «Canjeado» y quién lo canjeó; filtra por «Todos», «Sin canjear» o «Canjeado».",
          "Los cupones también funcionan con productos ocultos, así que los premios pueden quedarse fuera de la tienda.",
          "Eliminar un cupón lo desactiva al instante. Eliminar un producto elimina sus cupones.",
          "La tienda debe estar abierta (necesita un tema) para que se puedan canjear cupones.",
        ],
      },
    ],
  },
  {
    section: "Ventas",
    slug: "storefront",
    title: "La página de tu tienda",
    summary: "Lo que los jugadores ven y hacen en la tienda.",
    blocks: [
      {
        type: "p",
        text: `Tu tienda funciona en la dirección /shop/<el ID de tu tienda>${DOMAINS ? " y también puede funcionar en tu propio dominio (consulta [Dominio propio](#custom-domain))" : ""}. El diseño depende del tema. Las secciones son el eslogan, la dirección del servidor con el número de jugadores, el MOTD, los productos (con navegación por modos de servidor, si los usas) y los mejores compradores.`,
      },
      { type: "heading", text: "Comprar" },
      {
        type: "steps",
        items: [
          "El jugador añade productos al carrito. El botón + se detiene en el límite por pedido de cada producto.",
          "En el carrito escribe su nick del juego y, si lo tiene, un código promocional, y hace clic en «Pagar».",
          "Paga en la página de pago de Stripe, en el idioma y la moneda de tu tienda, con los [métodos de pago](#payment-methods) que Stripe le ofrezca.",
          "Al volver a la tienda ve «Pedido completado. Tus artículos se entregarán en el juego cuando se confirme el pago.» El pedido se registra cuando Stripe confirma el pago, aunque el jugador cierre la pestaña, y quickshop envía al comprador un correo de confirmación con un enlace al comprobante de Stripe (y a la factura, cuando «FACTURAS PARA COMPRADORES» está activado).",
          "El plugin entrega la compra en tu servidor, normalmente en unos segundos. Consulta [Cómo funciona la entrega](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "El nick debe tener de 3 a 16 letras, números o guiones bajos, igual que los nombres de Java Edition. La tienda lo comprueba antes del pago o del canje de un cupón, en el idioma de la tienda; los nombres de Bedrock con espacios o con un punto al principio se rechazan.",
          "Mientras el total del carrito sea menor que el pedido de pago más pequeño de tu moneda, la ventana de pago lo indica.",
          "Un pedido puede contener hasta 20 productos distintos y hasta 64 unidades de cada uno.",
          "El carrito se guarda en el navegador del jugador, así que se conserva al recargar la página.",
          "Cuando usas modos de servidor, un mismo carrito puede tener productos de modos con direcciones de servidor distintas. El pedido se divide entonces en una parte por servidor y el plugin de cada servidor entrega solo su parte, así que configura serverInternalIp en cada backend.",
          "Los pagos que tardan varios días en confirmarse, como los adeudos directos, se entregan cuando Stripe los confirma.",
        ],
      },
      { type: "heading", text: "Mejores compradores" },
      {
        type: "p",
        text: "La sección «Mejores compradores» muestra a los cinco jugadores que más han gastado en la tienda, con sus skins y sus totales en la moneda de la tienda. Los pedidos reembolsados y los pagados en una moneda que la tienda ya no usa no cuentan. Que la sección sea visible depende del tema.",
      },
      { type: "heading", text: "Letra pequeña" },
      {
        type: "p",
        text: "El pie de cada tienda incluye la frase «quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.» (en inglés, con la redacción que exige Mojang) y enlaces a los términos, a la política de privacidad y a la política de cookies. Junto al botón de pago, el jugador ve que compra a ti, el propietario de la tienda, y que quickshop gestiona el pago.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Ventas",
    slug: "themes",
    title: "Temas",
    summary: "Cambia el aspecto de tu tienda.",
    blocks: [
      {
        type: "p",
        text: "Abre «Temas» en el menú del panel para explorar la tienda de temas. Busca por nombre, autor, descripción o etiqueta, filtra por «Todos», «Gratis», «Premium», «En uso» o una etiqueta, y ordena por «Recomendados», «Nombre de la A a la Z» o «Versión más reciente».",
      },
      {
        type: "p",
        text: "Abre un tema para ver sus capturas, la vista previa en directo y la comparación lado a lado («Comparar lado a lado»). En «INSTALAR EN UNA TIENDA» elige la tienda y, si el tema la tiene, una paleta de colores, y confirma. La tienda cambia al instante; los productos, los pedidos y los ajustes se quedan como están.",
      },
      {
        type: "list",
        items: [
          "Instalar el primer tema abre la tienda nueva a los jugadores.",
          "Solo el propietario de la tienda puede instalar un tema o cambiar la paleta. Los miembros del equipo pueden ver la vista previa, pero no instalar.",
          `Una paleta es otro conjunto de colores para el mismo diseño. Un tema tiene una paleta por defecto y hasta ${MAX_PALETTES} adicionales. Puedes cambiar de paleta en cualquier momento en los «Ajustes» de la tienda.`,
          "Un tema marcado como «Retirado» sigue funcionando donde está instalado, pero si cambias a otro no se puede volver a él.",
        ],
      },
      { type: "heading", text: "Temas premium" },
      {
        type: "p",
        text: "Los temas marcados como «Premium» en la tienda de temas, hoy Forge, Nebula, Obsidian, Prism y Realm, están incluidos en los planes Pro y Network de la cuenta del propietario de la tienda, de pago o concedidos.",
      },
      {
        type: "list",
        items: [
          "Las cuentas Free pueden abrirlos, ver la vista previa en directo y compararlos, pero no instalarlos.",
          "Ningún plan permite usar un tema premium como punto de partida en «Diseña el tuyo», y un borrador que parta de uno no se puede enviar.",
          "Look funciona con los temas premium igual que con cualquier otro.",
          "Cuando termina el plan de pago del propietario, sus tiendas conservan el tema premium pero muestran el aspecto por defecto hasta que el propietario vuelva a tener Pro o Network.",
          "Lo mismo ocurre cuando termina un Pro o Network concedido.",
        ],
      },
      { type: "note", text: "Una tienda cuyo tema ha sido eliminado por su autor también sigue funcionando con el aspecto por defecto. Puedes instalar otro tema en cualquier momento." },
    ],
  },
  {
    section: "Ventas",
    slug: "look",
    title: "Aspecto (Look)",
    summary: "Adapta la tienda a tu gusto con cualquier tema.",
    blocks: [
      {
        type: "p",
        text: "Abre «Aspecto» en el menú de la tienda o «Personalizar aspecto» en los «Ajustes» de la tienda. Look modifica solo esa tienda sobre el tema, sin tener que crear un tema propio, y funciona con cualquier tema, también con los premium, en cualquier plan. Solo el propietario de la tienda puede cambiarlo; los miembros del equipo lo ven en modo de solo lectura.",
      },
      {
        type: "list",
        items: [
          "«Colores»: las paletas del tema y tus propios colores de acento y de resaltado. En el acento se ve lo legible que es sobre el fondo de la página.",
          "«Tipografía»: las fuentes del texto y de los títulos.",
          "«Cabecera»: el estilo de la cabecera, la cabecera fija y el estilo de la sección de bienvenida.",
          "«Productos»: el diseño, el número de columnas, el estilo de las tarjetas, la tarjeta del producto y la etiqueta del precio.",
          "«Navegación y botones»: la navegación por categorías, y el estilo y la forma de los botones.",
          "«Secciones»: el orden de las secciones de la tienda.",
          "«Pie de página y movimiento»: el estilo del pie de página y las animaciones de entrada.",
        ],
      },
      {
        type: "p",
        text: "La vista previa junto a los ajustes es tu tienda real con tus productos, en ordenador o en móvil. Los cambios se ven allí al instante, y los jugadores solo los verán después de hacer clic en «Guardar» (Ctrl+S). «Predeterminado del tema» en un ajuste restablece el valor del tema; «Restablecer todo» borra todos los cambios. Si sales con cambios sin guardar aparece un aviso.",
      },
      { type: "note", text: "Tu Look se conserva al cambiar de paleta y al actualizar el tema. Se aplica al tema que usa la tienda en ese momento, así que, si cambias de tema, revisa Look otra vez." },
    ],
  },
  {
    section: "Ventas",
    slug: "theme-editor",
    title: "Diseña tu propio tema",
    summary: "Crea un tema y envíalo a la tienda de temas.",
    blocks: [
      {
        type: "p",
        text: "Haz clic en «Diseña el tuyo» en la tienda de temas. Los borradores solo los ves tú y nunca cambian una tienda en funcionamiento; puedes tener hasta 20. Empieza con «En blanco» o con un tema gratuito. Los temas premium no pueden ser punto de partida en ningún plan, y un borrador que parta de uno no se puede enviar.",
      },
      {
        type: "p",
        text: "El editor agrupa todas las opciones: «Detalles» (nombre, slug, descripción, versión, etiquetas), «Colores», «Paletas», «Tipografía», «Diseño» (cabecera, sección de bienvenida, diseño y columnas de los productos, orden de las secciones), «Componentes» (botones, campos, tarjetas, redondeos, movimiento), «Adaptable» y «CSS propio». La vista previa de al lado usa productos de ejemplo en anchos de ordenador, tableta y móvil. Los cambios se guardan solos, Ctrl+S / Cmd+S guarda al instante y «Restablecer a la base» vuelve al tema con el que empezó el borrador.",
      },
      { type: "heading", text: "Reglas del CSS propio" },
      {
        type: "list",
        items: [
          "Todo selector empieza por .qs-store y usa las clases de la propia tienda. Sin id, sin * y sin !important.",
          "No se permite: url(), @import, @font-face, position fixed o sticky, content entre comillas ni nada más que cargue archivos.",
          "@media es la única regla @, con un máximo de 4 consultas en una regla. Las reglas @ no se pueden anidar.",
          "Hasta 64 KB de CSS. Los errores se listan bajo el editor junto con lo que hay que corregir.",
        ],
      },
      { type: "heading", text: "Cómo llegar a la tienda de temas" },
      {
        type: "p",
        text: "Un borrador no se puede instalar directamente en una tienda. Conecta GitHub («Conectar GitHub») y después «Enviar a revisión»: quickshop abrirá un pull request en el repositorio público quickshop-themes con tu nombre de GitHub. El tema pasa por «Enviado», «En revisión», «Aprobado» y «Publicado»; un rechazo llega con una nota y desbloquea el borrador para modificarlo. Una vez publicado, es un tema gratuito de la tienda que cualquiera, tú incluido, puede instalar. «Actualizar estado» en «Mis envíos» comprueba el pull request; cerrarlo en GitHub retira el envío.",
      },
      {
        type: "p",
        text: "Para retirar un tema, elimínalo de tus borradores o usa «Solicitar eliminación» en «Mis envíos». Un tema publicado desaparece al instante de la tienda de temas y se elimina cuando un administrador lo confirma; las tiendas que lo usan pasan al aspecto por defecto.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Plataformas compatibles",
    summary: "En qué servidores, proxies y versiones funciona el plugin.",
    blocks: [
      {
        type: "p",
        text: "Un único archivo JAR del plugin sirve para todas las plataformas compatibles. Está compilado para Java 8, así que se carga tanto en servidores antiguos como en nuevos; solo la parte para Velocity requiere Java 17. Solo se admite Minecraft Java Edition.",
      },
      {
        type: "table",
        columns: ["Plataforma", "Versiones", "Dónde instalarlo"],
        rows: [
          ["Spigot y Paper y sus forks", "Minecraft 1.8.8 y posteriores", "En cada servidor que entregue pedidos."],
          ["Folia", "1.20.1 y posteriores", "En cada servidor que entregue pedidos. El plugin detecta Folia por sí solo y usa sus schedulers."],
          ["Velocity", "Compilado para la API de Velocity 3.4, Java 17", "Opcional, en el proxy, para los productos cuyos comandos son comandos del proxy. Los servidores backend siguen necesitando el plugin."],
          ["BungeeCord y Waterfall", "Sin plugin en el proxy", "No en el proxy. Instálalo en cada servidor backend."],
        ],
      },
      {
        type: "p",
        text: "La tienda solo acepta nicks de Java Edition: de 3 a 16 letras, números o guiones bajos. Los nombres con espacios o con un punto al principio, como los que suelen tener los jugadores de Bedrock, se rechazan.",
      },
      { type: "heading", text: "Redes BungeeCord y Waterfall" },
      {
        type: "steps",
        items: [
          "Deja el proxy como está. No hay versión del plugin para BungeeCord ni para Waterfall.",
          "Copia el mismo archivo JAR a la carpeta plugins de cada servidor backend que deba entregar pedidos, con el mismo shopId y la misma clave de API en todos.",
          "En la tienda, añade un modo de servidor para cada backend con su dirección interna y pon en cada backend serverInternalIp con esa dirección.",
          "Asigna un modo a cada producto para que cada pedido se ejecute en su backend. Consulta [Modos de servidor y de red](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Los comandos siempre se ejecutan en la consola del servidor backend. Una recompensa para todos los servidores de la red necesita un comando que funcione desde el backend, por ejemplo un comando de LuckPerms cuando LuckPerms comparte los datos entre tus backends.",
      },
      { type: "heading", text: "Redes Velocity" },
      {
        type: "p",
        text: "Instala el plugin en cada backend, como antes. El mismo archivo JAR también puedes copiarlo al proxy Velocity para los productos cuyos comandos son comandos del proxy, y darle al proxy su propio modo. Consulta [Instalar el plugin](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Instalar el plugin",
    summary: "Conecta el servidor con quickshop.",
    blocks: [
      {
        type: "p",
        text: "El plugin funciona en tu servidor, consulta a quickshop con regularidad si hay pedidos pagados y ejecuta sus comandos. Un solo archivo JAR funciona en Spigot, Paper y sus forks desde Minecraft 1.8.8, en Folia desde la 1.20.1 y en proxies Velocity (compilado para la API de Velocity 3.4, Java 17). En BungeeCord y Waterfall se instala en los servidores backend, no en el proxy (consulta [Plataformas compatibles](#platforms)). Lo descargas con el botón «Descargar» de la página de la tienda o desde las versiones del plugin en GitHub.",
      },
      {
        type: "steps",
        items: [
          "Copia el archivo JAR a la carpeta plugins del servidor e inicia el servidor una vez para que cree plugins/quickshop/config.yml.",
          "Crea una clave de API: «Crear una clave para esta tienda» en la página «Ajustes» de la tienda (solo sirve para esa tienda) o «Nueva clave» en la página «Cuenta» (sirve para cualquier tienda que tengas o ayudes a gestionar). Cópiala enseguida: solo se muestra una vez.",
          "Copia el ID de la tienda con el botón «Copiar ID» de la misma página «Ajustes».",
          "Pega ambos en config.yml como shopId y apiKey.",
          "Escribe /quickshop reload o reinicia el servidor.",
          "Escribe /quickshop test. La respuesta «Connected to the API successfully.» significa que está listo.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<la clave copiada>'" },
      {
        type: "p",
        text: "/quickshop test requiere el permiso quickshop.test, que los operadores tienen por defecto, y también funciona desde la consola. «Couldn't connect. Check your shopId and apiKey.» significa que quickshop ha rechazado ese par: la clave es incorrecta o está eliminada, el ID de la tienda tiene una errata o la clave pertenece a otra tienda. El mismo mensaje aparece cuando quickshop responde con un error, así que si ambos son correctos, inténtalo de nuevo un poco más tarde. Más de 20 pruebas por minuto para una misma tienda dan «quickshop is rate limiting this shop right now.» con el tiempo que hay que esperar.",
      },
      {
        type: "p",
        text: "«Ajustes» y la página «Cuenta» muestran cuándo se conectó el plugin a quickshop por última vez: «Plugin connected, last seen ...», «Last contact ...» (hace más de un día, así que el servidor probablemente está apagado) o «Ningún plugin se ha conectado todavía». Una clave con la etiqueta «Nunca usada» nunca ha llegado a quickshop.",
      },
      {
        type: "note",
        text: "Mantén en secreto la clave de API. quickshop solo guarda su huella, por eso la clave completa solo se ve una vez. Si la pierdes, elimínala en la página «Cuenta» y crea una nueva.",
      },
      { type: "heading", text: "En el proxy Velocity" },
      {
        type: "p",
        text: "El mismo archivo JAR también funciona en el proxy, para los productos cuyos comandos son comandos del proxy, por ejemplo lpv user {player} parent add vip para LuckPerms en Velocity. Los servidores backend siguen entregando sus pedidos con el JAR en su propia carpeta plugins.",
      },
      {
        type: "steps",
        items: [
          "Copia el archivo JAR a la carpeta plugins del proxy e inicia el proxy una vez para que cree plugins/quickshop/config.yml.",
          "Rellena shopId y apiKey igual. El proxy puede usar la misma clave que los backends.",
          "Escribe /quickshopv reload y después /quickshopv test.",
        ],
      },
      { type: "p", text: "El proxy ejecuta cada comando en su propia consola. Cuando los backends también entregan pedidos, dale al proxy su propio modo de servidor; consulta [Modos de servidor y de red](#server-modes)." },
      {
        type: "note",
        text: "En Folia no hay que configurar nada más: el plugin detecta Folia por sí solo y usa sus schedulers de región. Folia ejecuta cada comando de consola en la región global, así que un comando de producto que modifique algo del jugador tiene que manejar Folia por sí mismo.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Configuración del plugin",
    summary: "Cada opción de config.yml y cada comando.",
    blocks: [
      {
        type: "p",
        text: "La configuración está en plugins/quickshop/config.yml. Las claves que faltan o están mal escritas vuelven a sus valores por defecto al iniciar y con /quickshop reload, que además aplica al instante el nuevo intervalo de consulta. En Velocity el plugin nunca sobrescribe config.yml, así que tus comentarios se conservan: una clave que falta o es incorrecta se anota en el registro al iniciar y con /quickshopv reload, y el plugin usa el valor por defecto.",
      },
      {
        type: "table",
        columns: ["Clave", "Qué hace", "Por defecto"],
        rows: [
          ["shopId", "La tienda para la que este servidor entrega pedidos. Cópiala de los «Ajustes» de la tienda.", "vacío"],
          ["apiKey", "La clave de API de esa tienda. Mientras alguna de las dos esté vacía, el plugin no consulta nada.", "vacío"],
          [
            "serverInternalIp",
            "Solo en redes: la dirección interna del modo de este servidor, exactamente como en el modo, por ejemplo 10.0.0.5:25565, o proxy en el proxy Velocity que entrega pedidos. En un servidor único déjala vacía.",
            "vacío",
          ],
          ["checkIntervalSeconds", "Cada cuánto se consultan los pedidos nuevos, en segundos.", "5, mínimo 3"],
          [
            "deliverToOfflinePlayers",
            "true entrega también cuando el comprador está desconectado; false retiene el pedido hasta que el comprador esté conectado: en Spigot, Paper y Folia, en ese servidor; en Velocity, en cualquier servidor de la red. Consulta [Cómo funciona la entrega](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true anuncia la compra a todos, en Velocity a todos los jugadores de la red; false avisa solo al comprador y, si está desconectado, a nadie.", "true"],
          ["boughtMessage", "Las líneas que se envían con la compra. %player% es el comprador y %item% el producto. Una lista vacía no envía nada.", "mensaje de 4 líneas"],
          ["debug", "Más detalles en el registro del servidor.", "false"],
          ["update-check.enabled", "Busca una versión más reciente del plugin en GitHub. Los resultados van solo a la consola.", "true"],
          ["update-check.interval-hours", "Horas entre comprobaciones; 0 comprueba solo al iniciar.", "24, en el rango de 1 a 720"],
          ["update-check.download", "Además descarga y comprueba un JAR más reciente en plugins/quickshop/updates/. Lo sustituyes tú a mano.", "false"],
        ],
      },
      { type: "heading", text: "Comandos" },
      {
        type: "table",
        columns: ["Comando", "Qué hace", "Permiso"],
        rows: [
          ["/quickshop help", "Lista los comandos. /qs es un alias más corto de /quickshop.", "ninguno"],
          ["/quickshop test", "Comprueba que shopId y apiKey forman un par válido.", "quickshop.test (operadores)"],
          ["/quickshop reload", "Vuelve a cargar config.yml.", "quickshop.reload (operadores)"],
          ["/quickshopv help, test, reload", "Los mismos comandos en el proxy Velocity, para que nunca tapen /quickshop en los backends. /qsv es un alias más corto.", "los mismos permisos"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin concede ambos permisos. Velocity no tiene operadores, así que concédelos allí con un plugin de permisos, por ejemplo LuckPerms; la consola del proxy siempre puede ejecutar estos comandos. El plugin siempre se conecta a https://quickshop.kotelek.dev; no hay dirección que configurar. La antigua clave apiBaseUrl se ignora y, además, Spigot, Paper y Folia la eliminan de la configuración.",
      },
      { type: "heading", text: "Actualizaciones" },
      {
        type: "p",
        text: "Cuando update-check.enabled está activado, el plugin pregunta a GitHub por la última versión del plugin quickshop, sin contar las versiones de prueba, y solo escribe en la consola cuando hay una más nueva. Nada cambia por sí solo.",
      },
      {
        type: "p",
        text: "Con update-check.download: true, el plugin además descarga el nuevo JAR en plugins/quickshop/updates/ y lo comprueba: el SHA-256 con la suma de verificación que GitHub publica para la versión (se omite si la versión no la tiene), el tamaño y que sea realmente un archivo de plugin. Nunca sustituye el JAR en uso. Para actualizar, detén el servidor, sustituye el JAR en la carpeta plugins y vuelve a iniciar el servidor.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Cómo funciona la entrega",
    summary: "Qué pasa después de una compra.",
    blocks: [
      {
        type: "p",
        text: "Cuando Stripe confirma el pago, quickshop registra el pedido junto con sus comandos. Cada pocos segundos (checkIntervalSeconds), el plugin consulta los pedidos sin entregar, reclama cada uno (quickshop lo marca al instante como entregado, de modo que ningún otro servidor lo tome) y después ejecuta sus comandos en la consola. Un pedido pagado suele llegar al juego en unos segundos.",
      },
      {
        type: "list",
        items: [
          "Servidor apagado en el momento de la compra: el pedido espera en quickshop y se entrega la próxima vez que el plugin consulte.",
          "Comprador desconectado: por defecto el pedido se entrega igualmente. Consulta más abajo «Cuando el comprador está desconectado».",
          "Cada comando de cada producto se ejecuta una vez por unidad comprada, en orden, con un máximo de 50 comandos por tick del servidor. Un comando que falla se anota en el registro y el resto se ejecuta de todos modos.",
          "Tras la compra, el plugin envía boughtMessage a todos o solo al comprador.",
          "En el proxy Velocity, los pedidos se ejecutan uno tras otro en la consola del proxy, y un comando que tarda más de 30 segundos se anota en el registro antes de que empiece el siguiente.",
          "Un pedido cuyo nick no es un nombre de Minecraft válido nunca se ejecuta y queda sin entregar; se anota en el registro una vez.",
          "Los pedidos reembolsados nunca se entregan. Un pedido con una disputa abierta queda retenido hasta que Stripe cierre la disputa.",
        ],
      },
      { type: "heading", text: "Cuando el comprador está desconectado" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, el valor por defecto, ejecuta los comandos incluso cuando el comprador no está conectado. Un comando que necesita a un jugador en el juego, como give, no funcionará si está desconectado, así que usa comandos que funcionen con jugadores desconectados, por ejemplo los de LuckPerms.",
          "Con false, el plugin lo comprueba antes de reclamar: el pedido de un comprador desconectado queda en quickshop como «En espera» y se vuelve a comprobar en las siguientes consultas, y se entrega cuando el plugin lo encuentra con el comprador conectado.",
          "En Spigot, Paper y Folia, conectado significa en ese servidor, así que en una red el comprador debe estar en el backend que entrega el pedido. En el proxy Velocity significa en cualquier servidor de la red.",
          "Este ajuste es independiente para cada servidor, en su config.yml, y afecta a todos los pedidos que ese servidor entrega. No se puede fijar para un producto concreto.",
          "Si el comprador se desconecta entre el reclamo y la ejecución de los comandos, el pedido espera en el diario de entregas del plugin, aunque el panel ya muestre «Entregado», y se ejecuta cuando vuelva. Cuando 256 pedidos así llenan el diario, los más antiguos se entregan de todos modos, con un aviso en la consola.",
        ],
      },
      { type: "heading", text: "Se reclama una sola vez" },
      {
        type: "p",
        text: "Cada reclamo lleva un token que el plugin guarda en plugins/quickshop/delivery-journal.json antes de consultar. Si la respuesta al reclamo se pierde por el camino, el plugin reclama el pedido otra vez con el mismo token. Si el servidor se cae a mitad de un pedido, el plugin continúa desde el último comando registrado, y el comando que se ejecutaba en el momento de la caída no se vuelve a ejecutar: aparece en el registro del servidor para que lo compruebes y lo ejecutes tú. Un pedido cuyo diario se pierda tras el reclamo queda marcado como entregado pero no se ejecutará, por eso conserva plugins/quickshop en un disco que sobreviva a un reinicio. Otro servidor, o un reclamo sin token, recibe la respuesta de que el pedido ya se entregó. No edites el diario mientras el servidor está en marcha.",
      },
      {
        type: "note",
        text: "El plugin lee los pedidos por páginas de como máximo 50 unidades y 512 KiB. Un pedido demasiado grande para una página se lista sin comandos y nunca se reclama: ejecuta tú mismo sus comandos y después usa «Marcar como entregado» en el pedido. Los pedidos que van detrás se entregan con normalidad.",
      },
      { type: "p", text: "La página del pedido en el panel muestra «Entregado» con la hora o «No entregado», el servidor al que va dirigido el pedido y los comandos exactos que contiene." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Modos de servidor y de red",
    summary: "Dirigir los pedidos en una red BungeeCord, Waterfall o Velocity.",
    blocks: [
      {
        type: "p",
        text: "¿Tienes una red con varios servidores backend (SkyBlock, BedWars, etc.) detrás de BungeeCord, Waterfall o Velocity? Abre «Modos de servidor» en la tienda y añade un modo para cada uno: logotipo, «Nombre del modo» e «Dirección interna» de ese servidor backend.",
      },
      {
        type: "steps",
        items: [
          "Añade un modo por servidor backend, cada uno con su dirección interna, por ejemplo 10.0.0.5:25565.",
          "Instala el plugin en cada servidor backend, con el mismo shopId.",
          "En la configuración de cada servidor pon serverInternalIp con la dirección de ese servidor. Debe coincidir exactamente con el modo: el mismo texto, las mismas mayúsculas y minúsculas y el mismo puerto.",
          "Asigna a cada producto un «Modo de servidor».",
        ],
      },
      {
        type: "p",
        text: "Cada pedido se dirige a la dirección del modo de sus productos, y un backend solo ejecuta los pedidos dirigidos a él. En la tienda, los jugadores eligen un modo y ven sus productos; los modos sin productos no se muestran. Un mismo carrito puede tener productos de varios modos; el pedido se divide entonces en una parte por servidor.",
      },
      {
        type: "p",
        text: "Si un modo cambia durante un pago, el pedido pagado puede contener productos para varios servidores. Entonces quickshop lo divide: cada servidor recibe solo los comandos de sus productos, como una entrega aparte, y el pedido tiene el estado «Entregado» cuando se ha entregado cada parte. La página del pedido enumera las partes en «ENTREGAS». Funciona con cualquier versión del plugin.",
      },
      { type: "heading", text: "Entrega en el proxy Velocity" },
      {
        type: "p",
        text: "En Velocity, el plugin también puede funcionar en el propio proxy, para los productos cuyos comandos son comandos del proxy, por ejemplo lpv user {player} parent add vip. Añade un modo para el proxy con una dirección interna, por ejemplo proxy, pon serverInternalIp: 'proxy' en el config.yml del proxy y asigna el modo a cada producto. Sin esto, el proxy puede reclamar un pedido destinado a un backend, y un comando como give no existe en la consola del proxy.",
      },
      {
        type: "p",
        text: "El proxy solo ejecuta los pedidos de su modo y los pedidos sin modo, y considera conectado al comprador cuando está en cualquier servidor de la red. Los backends mantienen sus modos como antes.",
      },
      { type: "heading", text: "Reglas que conviene conocer" },
      {
        type: "list",
        items: [
          "Un producto sin modo («Sin modo concreto, aparece en Todos») no tiene dirección. Sus pedidos van al backend que los reclame primero. En una red, asigna un modo a cada producto, salvo que lo pueda entregar cualquier servidor.",
          "Un backend con serverInternalIp vacío ejecuta todos los pedidos, también los dirigidos a otros servidores. En una red, ponlo en cada backend.",
          "Un modo sin dirección interna funciona como si no hubiera modo: cualquier servidor entrega sus pedidos. Úsalo para agrupar productos en la tienda sin dirigir los pedidos.",
          "Cambiar la dirección de un modo traslada sus pedidos pendientes a la nueva dirección, y el panel indica cuántos eran. Los pedidos que el plugin ya ha reclamado se quedan donde se ejecutaron. Pon también serverInternalIp del servidor con la nueva dirección. Si otro modo sigue usando la dirección antigua, solo se trasladan los pedidos compuestos únicamente por productos de este modo.",
          "Eliminar un modo traslada sus productos a «Todos», sin modo.",
          "Hasta 30 modos por tienda, nombres de hasta 40 caracteres y direcciones de hasta 100.",
        ],
      },
      { type: "note", text: "Un servidor único no necesita nada de esto: deja «Modos de servidor» vacío y serverInternalIp vacío, y cada pedido se entregará en ese único servidor." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Contador de jugadores en directo",
    summary: "Muestra cuántos jugadores hay conectados.",
    blocks: [
      {
        type: "p",
        text: "En los «Ajustes» de la tienda, rellena «Dirección de la red»: la dirección pública a la que entran los jugadores (en una red, tu proxy, por ejemplo play.tuservidor.es). La página de la tienda mostrará entonces cuántos jugadores hay conectados y un botón «Copiar IP». Déjala vacía para ocultar ambos.",
      },
      {
        type: "p",
        text: "El número procede de un servicio público de estado de servidores de Minecraft, se guarda en caché alrededor de un minuto y se actualiza solo mientras la página está abierta. Cuando el servidor no es accesible, el número se oculta y solo se ve la dirección.",
      },
      { type: "note", text: "Es la dirección pública, no la dirección interna de un modo de servidor." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Claves de API",
    summary: "Qué puede hacer una clave y qué API hay detrás del plugin.",
    blocks: [
      {
        type: "table",
        columns: ["Clave", "Dónde", "Sirve para"],
        rows: [
          ["Clave de tienda", "«Ajustes» de la tienda, «Crear una clave para esta tienda»", "Solo esa tienda."],
          ["Clave de cuenta", "«Cuenta», «Claves de API», «Nueva clave»", "Cualquier tienda que tengas o ayudes a gestionar, ahora y en el futuro."],
        ],
      },
      {
        type: "list",
        items: [
          "Puedes tener hasta 10 claves y crear hasta 10 por hora. Una clave tiene 64 caracteres; quickshop solo guarda su huella y los 8 primeros caracteres, por eso solo se ve completa una vez.",
          "La página «Cuenta» lista cada clave con su alcance («Todas tus tiendas» o «Solo» y el nombre de la tienda) y la fecha del último uso. Una clave eliminada allí deja de funcionar al instante.",
          "Una clave solo puede listar pedidos sin entregar, reclamarlos, informar de un comando fallido y probar la conexión. No cambiará productos, no hará reembolsos y no verá los pagos.",
          "El acceso se comprueba en cada petición: una clave deja de funcionar para una tienda que abandones. Las claves se eliminan con la cuenta, y las claves de tienda con la tienda.",
        ],
      },
      { type: "heading", text: "Para tus propias herramientas" },
      { type: "p", text: "El plugin usa cuatro endpoints y tú también puedes llamarlos. Envía la clave en la cabecera x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "Qué hace"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Comprueba la clave y el ID de la tienda. Responde con el nombre de la tienda."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Pedidos sin entregar, no reembolsados y sin disputa, de los más antiguos a los más nuevos: id, product, nickname, server y actions (comandos). Opcionalmente limit (de 1 a 50), ip (solo los pedidos para esa dirección o sin dirección, y la parte de ese servidor en los pedidos de varios servidores) y cursor (next_cursor de la página anterior).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Reclama un pedido: JSON { shop_id, order_id, claim_token }. Responde claimed: true, 409 already_delivered, refunded, disputed u oversized, 404 Order not found o 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Un pedido cuyos productos van a varios servidores se lista como una entrada por servidor, con el ID <order id>~<part>; reclamas cada una como un pedido normal. Reclamar solo el ID del pedido se rechaza con un 409.",
      },
      {
        type: "p",
        text: "Errores: 400 para un shop_id, order_id o claim_token que falta o es incorrecto, 401 Missing API key o Invalid API key, 404 No shop with that id for this key y 429 con la cabecera Retry-After (en segundos) cuando la tienda consulta con demasiada frecuencia: 20 pruebas, 180 listados de pedidos y 300 reclamos por minuto, en conjunto para todos los servidores de la tienda. El último uso y el último contacto solo cambian con las peticiones que superan la comprobación de la clave y del límite.",
      },
      { type: "heading", text: "Informes de los plugins más nuevos" },
      { type: "p", text: "Las versiones más nuevas del plugin pueden contarle algo más a quickshop. Todo es opcional: las versiones del plugin anteriores a la 1.10.0 no envían nada de esto y siguen funcionando igual. La consulta de pedidos puede añadir estos parámetros, que quickshop guarda como máximo una vez por minuto y servidor y muestra en la página «Servidores» de la tienda. Un valor que no puede leer se descarta y la consulta responde como siempre." },
      {
        type: "table",
        columns: ["Parámetro", "Valor"],
        rows: [
          ["players", "Jugadores conectados, un número entero de hasta 100 000."],
          ["max_players", "Plazas de jugadores, un número entero de hasta 100 000. Si players es mayor, players se descarta."],
          ["platform", "El software del servidor, por ejemplo Paper 1.21.4: hasta 40 letras, dígitos, espacios y . _ ( ) + / -"],
          ["version", "La versión del plugin: hasta 32 letras, dígitos y . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail informa de que la ejecución de un pedido ha fallado: JSON { shop_id, order_id, claim_token, error }, donde order_id puede ser una entrada <order id>~<part>. Con el token del reclamo de un pedido o de una parte, el pedido vuelve a quedar sin entregar, con el error, y no se ejecuta de nuevo hasta que el vendedor reintente la entrega o lo marque como entregado. Sin token, un pedido sin reclamar sigue pendiente, así que el plugin lo vuelve a intentar en una consulta posterior. El vendedor ve el error en la página del pedido como «ÚLTIMO ERROR» y en su historial. El mismo error informado de nuevo se registra una sola vez. Responde recorded: true o false, 409 already_delivered, refunded o disputed, o 404 Order not found, y admite 120 informes por minuto y tienda." },
    ],
  },

  {
    section: "Pedidos y dinero",
    slug: "orders",
    title: "Pedidos",
    summary: "Sigue cada venta desde el pago hasta la entrega.",
    blocks: [
      {
        type: "p",
        text: "Abre «Pedidos» en la tienda para ver sus pedidos, de los más recientes a los más antiguos, o «Últimos pedidos» en la página principal del panel para todas tus tiendas. Se cargan 100 a la vez; «Cargar pedidos anteriores» al final de la lista trae otros 100. Busca por producto, jugador o ID del pedido y filtra por estado, dentro de los pedidos cargados. Los recuadros cuentan los pedidos de la lista, y «Ingresos conservados en esta lista» suma los no reembolsados, por separado para cada moneda.",
      },
      {
        type: "table",
        columns: ["Estado", "Significado"],
        rows: [
          ["«En espera»", "Pagado, esperando a que el plugin lo entregue."],
          ["«Entregado»", "El plugin ha reclamado el pedido y ejecuta sus comandos en el juego."],
          ["«Fallido»", "Un comando ha fallado en el servidor. Corrige la causa y después usa «Reintentar entrega» o marca el pedido como entregado."],
          ["«Retenido»", "Retenido porque el pago está en disputa. El plugin no lo entregará hasta que Stripe cierre la disputa."],
          ["«Reembolsado»", "El dinero ha vuelto al comprador. No cuenta en los totales y nunca se entregará."],
        ],
      },
      {
        type: "p",
        text: "La página del pedido muestra el nick del juego, el correo electrónico del comprador en Stripe, el total, la hora del pedido y de la entrega, el servidor al que se dirige el pedido, el ID del pedido y los comandos de entrega. Los pedidos gratuitos con un código del 100 % o un cupón tienen total 0 y no tienen correo.",
      },
      { type: "heading", text: "Marcar como entregado" },
      {
        type: "p",
        text: "El propietario de la tienda puede liquidar a mano un pedido en espera: cuando ha entregado él mismo los objetos o cuando el plugin no puede entregarlo (demasiado grande para el plugin, o un pedido de varios servidores anterior a la división de pedidos). «Marcar como entregado» pide confirmación y después registra el pedido como «Entregado a mano», con la fecha y la persona. El plugin nunca lo ejecutará después, aunque ya lo tuviera en cola, y el pedido deja de bloquear la eliminación de la tienda. No se puede deshacer, y los pedidos reembolsados y los que tienen una disputa abierta no se pueden marcar así.",
      },
      { type: "note", text: "Un pedido que se ha quedado atascado como «En espera» tiene su propia sección en [Solución de problemas](#troubleshooting)." },
    ],
  },
  {
    section: "Pedidos y dinero",
    slug: "refunds-disputes",
    title: "Reembolsos y disputas",
    summary: "Devuelve dinero y gestiona los contracargos.",
    blocks: [
      {
        type: "p",
        text: "En la página del pedido, «Reembolsar pedido» devuelve al comprador el importe completo desde tu cuenta de Stripe, y quickshop te devuelve su comisión sobre ese importe. No se puede deshacer. Un pedido sin entregar no se entregará nunca más; los objetos ya entregados en el juego no se retiran automáticamente, así que, si hace falta, quítalos tú.",
      },
      {
        type: "list",
        items: [
          "Un reembolso completo hecho en el panel de Stripe también marca aquí el pedido como reembolsado, pero no devuelve la comisión de la plataforma; reembolsa desde quickshop para recuperar la comisión. Un reembolso parcial hecho en Stripe deja el pedido sin cambios.",
          "Tras un reembolso completo, el comprador recibe un correo diciendo que el dinero vuelve a él. Cuando el pago tiene factura, cada reembolso genera una factura rectificativa, también el parcial y el hecho en el panel de Stripe, y el correo enlaza a ella.",
          "Los pedidos gratuitos no tienen pago, así que no hay nada que reembolsar.",
          "Si Stripe lo rechaza, no se devuelve nada y el mensaje indica el motivo, por ejemplo una disputa del pago o un saldo de Stripe insuficiente.",
          "Los miembros del equipo pueden reembolsar pedidos de las tiendas que ayudan a gestionar.",
        ],
      },
      { type: "heading", text: "Disputas" },
      {
        type: "p",
        text: "Cuando un comprador cuestiona un pago en su banco, el pedido pasa a «En disputa» y, si aún no se había entregado, queda retenido para que no se entregue nada mientras el dinero está en disputa. Responde en el panel de Stripe antes del plazo de Stripe. Ganarla o cerrarla como consulta libera el pedido retenido y lo entrega; perderla hace que el pedido cuente como reembolsado. Un pedido ya entregado sigue entregado en ambos casos.",
      },
      { type: "note", text: "Eres el vendedor de todo lo que vende tu tienda, así que gestionas tú los reembolsos y los contracargos, en tu propia cuenta de Stripe." },
    ],
  },
  {
    section: "Pedidos y dinero",
    slug: "fees-and-payouts",
    title: "Comisiones y pagos",
    summary: "Cuánto pagas y cómo recibes el dinero.",
    blocks: [
      {
        type: "p",
        text: `Abrir una tienda es gratis. quickshop cobra por cada venta una comisión de plataforma que depende del plan del propietario de la tienda: ${FEE} en Free, ${PRO_FEE} en Pro y ${PLANS.NETWORK.feePercent === 0 ? "ninguna" : NETWORK_FEE} en Network. Stripe añade su propia tarifa de procesamiento, que se cobra de tu saldo de Stripe. La página «Monedero» muestra la comisión que te corresponde, incluida una tarifa individual si se ha acordado una contigo.`,
      },
      {
        type: "p",
        text: "Stripe cobra la comisión de plataforma en el momento de la venta, así que después no queda nada por pagar. Reembolsar un pedido desde quickshop te devuelve la comisión. Los pedidos gratuitos no tienen comisiones. Cada mes recibes un documento con las comisiones pagadas el mes anterior; consulta [Facturas y comprobantes](#invoices).",
      },
      {
        type: "p",
        text: "Stripe transfiere automáticamente el saldo a tu cuenta bancaria según su calendario habitual. No hay solicitudes de pago ni que esperar a quickshop. «Monedero» muestra tus ganancias en cada moneda después de los reembolsos y tus últimos 30 días.",
      },
      { type: "note", text: "Eres el vendedor de todo lo que vende tu tienda, así que los impuestos, los reembolsos y los contracargos los gestionas tú, por tu parte y en tu panel de Stripe." },
    ],
  },
  {
    section: "Pedidos y dinero",
    slug: "invoices",
    title: "Facturas y comprobantes",
    summary: "Qué documentos recibes tú y tus compradores.",
    blocks: [
      {
        type: "p",
        text: "Hay tres clases de pagos que generan documentos: lo que los jugadores pagan a tus tiendas, donde el vendedor eres tú, y lo que pagas tú por tu plan y por las comisiones cobradas sobre tus ventas, donde el vendedor es quickshop.",
      },
      { type: "heading", text: "Comprobantes para los compradores" },
      {
        type: "list",
        items: [
          "Cada pedido pagado recibe de quickshop un correo de confirmación en la dirección que el comprador dio en Stripe: los artículos, el total, el ID del pedido y un enlace al comprobante de Stripe, que muestra el nombre de tu empresa y los datos públicos de tu cuenta de Stripe.",
          "Stripe también puede enviar su propio comprobante. En el panel de Stripe activa «Successful payments» y «Refunds» en «Settings», «Customer emails», y configura la marca y los datos públicos de la empresa; es lo que ven los compradores.",
          "Los pedidos gratuitos no tienen pago, así que no tienen comprobante.",
        ],
      },
      { type: "heading", text: "Facturas para los compradores" },
      { type: "p", text: "Desactivadas por defecto. Activa «FACTURAS PARA COMPRADORES» en la página «Monedero» y Stripe emitirá desde tu cuenta de Stripe una factura pagada por cada pago." },
      {
        type: "list",
        items: [
          "El pago pide entonces una dirección de facturación y permite comprar como empresa, con nombre de empresa y número de IVA, que pasan a la factura.",
          "La factura usa tus ajustes de facturas de Stripe: la numeración y el prefijo, el pie, la marca y tu número fiscal. Configúralos en el panel de Stripe, en «Settings», «Billing», «Invoices», antes de activarlo.",
          "El correo de confirmación enlaza al PDF de la factura. Stripe también envía la factura por su cuenta cuando «Successful payments» está activado.",
          "Stripe cobra una tarifa por cada factura emitida así, de tu saldo de Stripe.",
          "Este ajuste pertenece a tu cuenta de Stripe, así que también abarca las ventas en quickpay, y se aplica a los pagos iniciados un minuto después del cambio.",
          "Cuando está desactivado, el comprador que necesita una factura te la pide a ti, y la emites desde tu programa de contabilidad o desde el panel de Stripe. El pedido muestra su correo.",
        ],
      },
      { type: "heading", text: "Reembolsos y facturas rectificativas" },
      {
        type: "p",
        text: "Un reembolso completo envía al comprador un correo diciendo que el dinero vuelve a él, con el comprobante de Stripe. Cuando el pago tiene factura, quickshop emite en tu cuenta de Stripe una factura rectificativa por cada reembolso, también por los hechos en el panel de Stripe, y el correo del reembolso enlaza a ella. Los reembolsos parciales reciben una factura rectificativa por el importe reembolsado, sin correo. Una factura rectificativa que no se haya podido emitir se anota en el registro y se puede emitir desde la factura en el panel de Stripe.",
      },
      { type: "heading", text: "Facturas de tu plan" },
      {
        type: "list",
        items: [
          "Cada pago de Pro o Network recibe una factura en la moneda elegida al pagar: PLN, EUR o USD. «Cuenta», «Facturas» las lista con el PDF y un enlace a la página de la factura de Stripe, y además una factura rectificativa por cada importe reembolsado, también parcial.",
          "Stripe prorratea el cambio entre Pro y Network, y la factura lo refleja.",
          "El pago pide nombre y apellidos y dirección de facturación. El nombre de la empresa y el número fiscal son opcionales: como particular los dejas vacíos, y los documentos muestran solo tu nombre, apellidos y dirección. «Datos de facturación» abre la página de facturación de Stripe, donde puedes cambiarlos para los documentos siguientes.",
        ],
      },
      { type: "heading", text: "Documentos de comisiones de la plataforma" },
      {
        type: "list",
        items: [
          "El segundo día de cada mes, cada vendedor que pagó comisiones el mes anterior recibe un documento que las enumera por separado para cada aplicación, quickshop y quickpay, y para cada moneda.",
          "Las comisiones ya se cobraron en cada venta, así que el documento se emite como pagado. No hay nada que pagar.",
          "Un documento de Stripe abarca una sola moneda, así que si vendes en varias monedas recibes un documento por cada una.",
          "Los ves en «Facturas» de la página «Cuenta», bajo las facturas del plan, con el PDF.",
        ],
      },
      {
        type: "p",
        text: "Las facturas del plan, los documentos de comisiones y sus facturas rectificativas incluyen el nombre y la dirección del emisor y la indicación de que el emisor está exento del IVA en virtud del art. 113, apartado 1, de la ley polaca del IVA, por lo que no desglosan IVA y no se aplica.",
      },
      {
        type: "note",
        text: "Eres el vendedor en tus tiendas, así que el IVA y otros impuestos sobre tus ventas corren de tu cuenta, y quickshop no añade impuestos a tus pagos. La comisión de la plataforma se ve en cada pago en el panel de Stripe como comisión de la aplicación (application fee).",
      },
    ],
  },
  {
    section: "Pedidos y dinero",
    slug: "analytics",
    title: "Ventas y estadísticas",
    summary: "Cómo leer los gráficos de ventas.",
    blocks: [
      {
        type: "p",
        text: "La página de la tienda muestra un gráfico de ventas de los últimos 7, 30, 90 o 365 días, con los ingresos, el número de pedidos (incluidos los gratuitos) y el cambio de ambos respecto al mismo número de días anteriores. Los pedidos reembolsados se omiten en todas partes.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Gráficos de ventas", `${ANALYTICS_DAYS.BASIC} días`, `${ANALYTICS_DAYS.PRO} días`, `${ANALYTICS_DAYS.NETWORK} días`],
          ["Rangos", "7d y 30d", "7d, 30d y 90d", "7d, 30d, 90d y 365d"],
          ["Comparación con el periodo anterior", "7d", "7d y 30d", "7d, 30d y 90d"],
        ],
      },
      {
        type: "p",
        text: "Los recuadros bajo el gráfico (las últimas 24 horas, 7 días, 30 días y las ganancias totales) no dependen del plan. La página principal del panel suma las tiendas de las que eres propietario, sin las que se han compartido contigo: el número de tiendas, los productos vendidos (pedidos no reembolsados), las ganancias y tus últimos 30 días. El historial solo limita los gráficos; ningún plan elimina pedidos.",
      },
    ],
  },
  {
    section: "Pedidos y dinero",
    slug: "payment-methods",
    title: "Métodos de pago",
    summary: "Qué métodos de pago ven los compradores y cómo añadir más.",
    blocks: [
      {
        type: "p",
        text: "El pago funciona en tu propia cuenta de Stripe, y Stripe elige los métodos que muestra a cada comprador: los activados en tu cuenta que encajan con el país del comprador, la moneda de la tienda y el importe. Las tarjetas, Apple Pay y Google Pay funcionan casi en todas partes. Los métodos locales, como BLIK, Przelewy24, iDEAL, Bancontact y EPS, aparecen donde corresponden.",
      },
      {
        type: "p",
        text: "La página «Monedero» enumera los métodos activos en tu cuenta y los que están activados pero aún esperan a Stripe. «Activar más en Stripe» abre el panel de Stripe en «Settings», «Payment methods». Algunos métodos requieren datos adicionales tuyos antes de que Stripe los active.",
      },
      {
        type: "table",
        columns: ["Método", "Moneda de la tienda", "Conviene saber"],
        rows: [
          ["Tarjetas, Apple Pay, Google Pay, Link", "Cualquiera", "Apple Pay y Google Pay aparecen en los dispositivos y navegadores donde el comprador los ha configurado."],
          ["BLIK", "PLN", "Los compradores en Polonia confirman el pago con un código de la aplicación de su banco."],
          ["Przelewy24", "PLN o EUR", "Transferencias online rápidas en Polonia."],
          ["iDEAL", "EUR", "Pagos bancarios online en los Países Bajos."],
          ["Bancontact", "EUR", "Pagos con tarjeta y con aplicación en Bélgica."],
          ["EPS", "EUR", "Pagos bancarios online en Austria."],
          [
            "Adeudo directo SEPA y otros adeudos directos",
            "Según el método",
            "El pago se liquida en varios días. El pedido se registra y se entrega solo entonces. El pago oculta estos métodos cuando se ha usado un código promocional con límite de usos.",
          ],
        ],
      },
      { type: "heading", text: "No disponibles" },
      {
        type: "list",
        items: [
          "PayPal. A través de Stripe, PayPal solo está disponible para marketplaces que gestionan ellos mismos los pagos. Stripe no lo ofrece a plataformas como quickshop, donde cada vendedor cobra directamente en su propia cuenta.",
          "paysafecard. Stripe no admite paysafecard. Requeriría un contrato aparte con paysafecard y un flujo de pago fuera de Stripe, que quickshop no tiene.",
        ],
      },
      { type: "heading", text: "Reembolsos" },
      {
        type: "p",
        text: "El reembolso vuelve por el método con el que pagó el comprador. Con métodos distintos de las tarjetas, Stripe necesita saldo disponible suficiente en tu cuenta; si no, el reembolso falla en lugar de esperar. BLIK, Przelewy24, iDEAL, Bancontact y EPS confirman el pago al instante, así que la entrega es tan rápida como con una tarjeta.",
      },
    ],
  },
  {
    section: "Guía del vendedor",
    slug: "healthy-stripe-account",
    title: "Cuida tu cuenta de Stripe",
    summary: "Pequeños ajustes para que los pagos fluyan y haya pocas disputas.",
    blocks: [
      {
        type: "p",
        text: "Stripe vigila de cerca las cuentas que venden artículos digitales. La mayoría de los problemas empiezan con un comprador que no reconoce el cargo o que no puede ponerse en contacto contigo. Estos ajustes llevan unos minutos en el panel de Stripe y evitan la mayoría.",
      },
      {
        type: "list",
        items: [
          "Descriptor del extracto. En «Settings», «Business details» pon el nombre que conocen tus jugadores, por ejemplo el nombre del servidor. Los compradores lo ven en el extracto del banco, y un nombre que nadie reconoce es un motivo frecuente de disputas.",
          "Correo de contacto y página web. Añade a los datos públicos un correo de contacto, un teléfono si lo tienes y el enlace de la tienda. Stripe los muestra en los comprobantes. Las directrices de Mojang también exigen que los compradores puedan contactarte por algo más que un chat o un enlace a un foro.",
          "Productos claros. Escribe exactamente qué da el paquete, en qué servidor y por cuánto tiempo. «VIP durante 30 días en Survival: /hat y nick dorado» es mejor que «VIP».",
          "Política de reembolsos. Ponla en la tienda y en las normas del servidor, y cúmplela. Consulta [Menores y reembolsos](#minors-and-refunds).",
          "Registro de entregas. Cada pedido guarda el nick del jugador, el correo del comprador, la hora de entrega y los comandos ejecutados. Conserva también los registros del servidor. Son tus pruebas cuando un pago acaba en disputa.",
          "Responde a Stripe. Cuando Stripe te pida documentos o datos, responde rápido. La página «Monedero» muestra cuándo Stripe está esperando algo.",
          "Mantén las disputas raras. Las redes de tarjetas incluyen en programas de seguimiento a las empresas con muchas disputas. Reembolsa un error honesto antes de que el comprador vaya al banco.",
        ],
      },
      { type: "note", text: "La cuenta de Stripe es tuya y las condiciones de Stripe se aplican directamente a ella. quickshop no puede levantar una restricción que Stripe imponga a la cuenta." },
    ],
  },
  {
    section: "Guía del vendedor",
    slug: "disputes",
    title: "Disputas y contracargos",
    summary: "Qué pasa cuando un comprador acude a su banco y cómo responder.",
    blocks: [
      {
        type: "p",
        text: "Una disputa, o contracargo (chargeback), empieza cuando un comprador pide a su banco que revierta un pago con tarjeta. Stripe descuenta enseguida de tu saldo el importe de la disputa y, si la hay, la tarifa por disputa, y después te avisa. Entonces aceptas la disputa o envías pruebas antes del plazo, normalmente de 7 a 21 días según la red de tarjetas. Decide el banco del comprador.",
      },
      {
        type: "p",
        text: "Los compradores suelen poder abrir una disputa hasta unos 120 días después del pago. quickshop marca el pedido como «En disputa» y, si aún no se había entregado, lo retiene hasta que Stripe cierre la disputa.",
      },
      { type: "heading", text: "Cómo responder a una disputa" },
      {
        type: "steps",
        items: [
          "Abre la disputa en el panel de Stripe y anota su motivo y su plazo.",
          "Abre el pedido en quickshop. Anota el nick del jugador, el correo del comprador, la hora del pedido y de la entrega, y los comandos ejecutados.",
          "Añade pruebas de que el jugador recibió su compra: los registros del servidor con los comandos, que el jugador entró al servidor después de la compra y que usó lo que compró.",
          "Añade tu política de reembolsos y los mensajes intercambiados con el comprador.",
          "Escribe un resumen breve y objetivo y envíalo. Stripe solo acepta una respuesta, así que adjunta todo a la vez.",
        ],
      },
      {
        type: "table",
        columns: ["Motivo", "Qué ayuda"],
        rows: [
          [
            "Fraude (Fraudulent)",
            "Pruebas de que compró el jugador del titular de la tarjeta: el mismo jugador entraba al servidor antes y después de la compra, usaba los objetos o ya había comprado antes sin problemas. Si el pago se confirmó con 3D Secure, Stripe lo adjunta por ti.",
          ],
          ["Producto no recibido (Product not received)", "La hora de entrega y los comandos de la página del pedido, y los registros del servidor que muestren que los objetos llegaron."],
          ["Producto inaceptable (Product unacceptable)", "La descripción del producto en el momento de la compra y lo que recibió el jugador."],
          ["Cargo no reconocido (Unrecognized)", "Tu descriptor del extracto, el correo de confirmación y los datos del pedido. A menudo el comprador simplemente no reconoció el nombre."],
          ["Duplicado (Duplicate)", "Pruebas de que cada pago fue un pedido distinto, o el reembolso del duplicado."],
          ["Reembolso no procesado (Credit not processed)", "Tu política de reembolsos y el motivo por el que este pedido no cumplía los requisitos, o la prueba del reembolso."],
        ],
      },
      { type: "heading", text: "Consultas" },
      {
        type: "p",
        text: "Algunas disputas empiezan con una consulta, es decir, una petición de información antes del contracargo. Respóndelas siempre. Una consulta ignorada suele convertirse en un contracargo que no se puede ganar.",
      },
      { type: "heading", text: "Cuándo aceptar" },
      {
        type: "p",
        text: "Si el comprador tiene razón o el importe no merece tu tiempo, acepta la disputa. Una disputa perdida cuenta aquí como un reembolso, y el pedido retenido nunca se entregará. Un reembolso hecho antes de que el comprador abra la disputa permite evitar por completo la tarifa por disputa.",
      },
    ],
  },
  {
    section: "Guía del vendedor",
    slug: "minors-and-refunds",
    title: "Menores y reembolsos",
    summary: "Muchos jugadores tienen menos de 18 años. Prepárate.",
    blocks: [
      {
        type: "p",
        text: "Muchos jugadores de Minecraft son niños o adolescentes, y algunos pagan con la tarjeta de sus padres sin preguntar. Cuando el padre o la madre ve el cargo, a menudo llama al banco, y tú recibes una disputa por fraude difícil de ganar. Unas normas claras y un reembolso rápido cuestan menos que una disputa perdida.",
      },
      {
        type: "list",
        items: [
          "Redacta una política de reembolsos y muéstrala en la tienda y en las normas del servidor. Indica cuándo reembolsas, por ejemplo por un pago sin el consentimiento del titular de la tarjeta, por un pedido que nunca llegó o por un duplicado.",
          "Indica que los jugadores menores de 18 años necesitan el permiso de un padre, una madre o un tutor antes de comprar.",
          "Cuando un padre o una madre te cuente una compra que no autorizó, reembolsa el pedido y después quita los objetos en el juego. Un reembolso rápido suele detener la disputa.",
          "Responde rápido a las solicitudes de reembolso, por correo. Las directrices de Mojang también exigen que los compradores tengan acceso al historial de sus pagos y compras; la página «Pedidos» encuentra cada pedido de un jugador por su nick.",
          "En algunos países, los consumidores tienen derecho a desistir de una compra online, con reglas especiales para el contenido digital entregado al instante. Lo que se aplica depende de dónde estés tú y tus compradores, así que consulta la normativa local de consumo.",
        ],
      },
      {
        type: "note",
        text: "«Reembolsar pedido» en la página del pedido devuelve al comprador el importe completo, y quickshop te devuelve su comisión. No se puede deshacer, y los objetos ya entregados se quedan en el juego a menos que los quites.",
      },
    ],
  },
  {
    section: "Guía del vendedor",
    slug: "fraud",
    title: "Fraude, Radar y 3D Secure",
    summary: "Mantén las tarjetas robadas lejos de la tienda.",
    blocks: [
      {
        type: "p",
        text: "Los artículos digitales entregados en unos segundos atraen a las tarjetas robadas. Una disputa por fraude te cuesta el pago, los objetos y una tarifa, así que conviene frenar el fraude pronto.",
      },
      { type: "heading", text: "Qué hace Stripe" },
      {
        type: "list",
        items: [
          "Radar, el sistema de Stripe para detectar fraude, revisa los pagos con tarjeta y bloquea los más arriesgados. Los pagos de quickshop se hacen directamente en tu cuenta, así que se aplican tus propios ajustes y reglas de Radar.",
          "3D Secure pide al comprador que confirme el pago en su banco, normalmente en la aplicación bancaria. El pago lo usa cuando lo exige el banco o la normativa, como la autenticación reforzada de clientes (SCA) europea, y cuando Radar lo pide.",
          "Cuando un pago confirmado con 3D Secure acaba después en una disputa por fraude, la pérdida suele pasar al banco de la tarjeta. Stripe no lo garantiza para ningún pago concreto.",
          "Con Radar for Fraud Teams, un complemento de pago de Stripe, puedes escribir tus propias reglas, por ejemplo exigir 3D Secure por encima de un importe o bloquear países a los que nunca vendes.",
        ],
      },
      { type: "heading", text: "Señales de una tarjeta robada" },
      {
        type: "list",
        items: [
          "Varios pedidos seguidos para un mismo jugador, cada uno con otra tarjeta u otro correo.",
          "Un jugador completamente nuevo que compra enseguida los paquetes más caros.",
          "Muchos pagos pequeños, que pueden indicar que alguien está probando tarjetas.",
          "Un correo que no tiene nada que ver con el jugador, o una dirección desechable.",
        ],
      },
      { type: "heading", text: "Qué hacer" },
      {
        type: "list",
        items: [
          "Reembolsa el pago que consideres fraude antes de que acabe en disputa y quita los objetos. Un reembolso cuesta menos que una disputa.",
          "Revisa en el panel de Stripe los pagos marcados por Radar.",
          "Veta a los jugadores que insistan. Un pedido en disputa que aún no se había entregado queda retenido hasta que Stripe cierre la disputa.",
        ],
      },
    ],
  },
  {
    section: "Guía del vendedor",
    slug: "minecraft-rules",
    title: "Qué pueden vender los servidores de Minecraft",
    summary: "Las directrices de Mojang en palabras sencillas.",
    blocks: [
      {
        type: "p",
        text: "Si vendes cualquier cosa en un servidor de Minecraft, te aplican las Minecraft Usage Guidelines de Mojang, y es Mojang quien decide si una forma de ganar dinero cumple con ellas. Es un resumen breve. Lee las directrices completas en minecraft.net/usage-guidelines, porque cambian de vez en cuando.",
      },
      { type: "heading", text: "Puedes vender" },
      {
        type: "list",
        items: [
          "Acceso al servidor, al mismo precio para todos y con el mismo acceso para cualquiera que pague.",
          "Cosméticos, como sombreros, mascotas, partículas, colores de chat o insignias de nick. No capas ni nada que se parezca a una capa de Minecraft.",
          "Extras que afectan a la jugabilidad, siempre que no estropeen el juego a otros jugadores ni den ventaja en la competición.",
          "Moneda del juego, si no se puede retirar, transferir a otros servidores ni cambiar por dinero real, y no se parece a los Minecoins.",
          "Donaciones, siempre que el donante no reciba nada que solo él pueda usar. Las recompensas para todo el servidor al alcanzar el objetivo de una colecta están bien.",
        ],
      },
      { type: "heading", text: "No puedes" },
      {
        type: "list",
        items: [
          "Vender ventajas sobre otros jugadores, el llamado pay-to-win: por ejemplo armas, armaduras o kits de PvP más potentes, o un progreso que los demás no logran sin pagar.",
          "Vender capas ni nada que pretenda parecerse a ellas.",
          "Vender nada que no sea adecuado para todas las edades. Las directrices citan el juego de azar como no apropiado, así que piénsalo bien antes de vender premios aleatorios de pago, como las llaves de cofre.",
          "Condicionar el acceso al servidor a tener otro producto o servicio.",
          "Hacer que la tienda parezca oficial o vinculada a Mojang o a Microsoft.",
        ],
      },
      { type: "heading", text: "Lo que debes mostrar" },
      {
        type: "list",
        items: [
          "Un aviso del tipo «NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT» en la tienda, en la web y en los anuncios. La tienda de quickshop lo muestra en el pie; añádelo también en tus propias páginas.",
          "Quién gestiona el servidor y vende los objetos, y cómo contactar contigo por las compras. Un enlace a un chat o a un foro no basta, así que indica un correo.",
          "Todos los contenidos y precios, antes de que el jugador entre al servidor o se registre.",
          "El historial de pagos y compras para todo el que te haya pagado. Lo cubren los correos de confirmación y tu página «Pedidos».",
          "Que eres responsable de los datos y de la privacidad de tus jugadores.",
        ],
      },
    ],
  },
  {
    section: "Guía del vendedor",
    slug: "taxes",
    title: "Impuestos y papel del vendedor",
    summary: "El vendedor eres tú. Qué significa, a grandes rasgos.",
    blocks: [
      {
        type: "p",
        text: "quickshop te da la tienda, el pago y la entrega, pero el vendedor eres tú. Los pagos se hacen en tu propia cuenta de Stripe, los compradores compran a ti y los impuestos sobre tus ventas corren de tu cuenta. quickshop no añade impuestos a tus pagos y no declara ni liquida nada por ti.",
      },
      { type: "heading", text: "Vender como particular" },
      {
        type: "p",
        text: "Muchos propietarios de servidores empiezan sin empresa, y Stripe permite registrarse como particular. Sin embargo, en muchos países vender de forma regular para ganar dinero es una actividad económica, aunque sea pequeña. Eso puede significar registrarse, llevar registros, pagar impuesto sobre la renta por las ganancias o cobrar IVA o un impuesto sobre las ventas. En algunos países hay importes por debajo de los cuales parte de estas obligaciones no se aplica, y con artículos digitales las reglas pueden depender de dónde viva el comprador.",
      },
      {
        type: "list",
        items: [
          "Si vender de forma regular te convierte en empresario donde vives y si tienes que registrarte.",
          "Cómo tributan tus ganancias y qué registros debes llevar. Te ayudan los informes de Stripe y tu página «Pedidos».",
          "Si debes cobrar IVA, GST o un impuesto sobre las ventas, a partir de qué importe y a qué compradores.",
          "Si los compradores deben recibir una factura o un recibo con una forma determinada. «FACTURAS PARA COMPRADORES» en la página «Monedero» hace que Stripe emita las facturas por ti.",
          "Si tienes menos de 18 años, habla antes con un padre, una madre o un tutor. Que puedas tener una cuenta de Stripe o llevar un negocio depende de las condiciones de Stripe y de la ley local.",
        ],
      },
      {
        type: "note",
        text: "Es información general, no asesoramiento jurídico ni fiscal, y las normas varían según el país. Antes de empezar a vender, consulta a tu hacienda local o a un contable y conserva su respuesta por escrito.",
      },
    ],
  },

  {
    section: "Cuenta",
    slug: "plans",
    title: "Planes: Free, Pro y Network",
    summary: "Empieza gratis y sube de plan cuando crezcas.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Precio mensual", "Gratis, para siempre", planPrices("PRO"), planPrices("NETWORK")],
          ["Comisión de la plataforma por venta", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Tarifas de procesamiento de Stripe", "Se pagan a Stripe", "Se pagan a Stripe", "Se pagan a Stripe"],
          ["Tus tiendas", ...planCount("shops", "Sin límite")],
          ["Servidores por tienda", ...planCount("serversPerShop", "Sin límite")],
          ["Productos visibles por tienda", ...planCount("activeProductsPerShop", "Sin límite")],
          ["Miembros del equipo por tienda", ...planSeats("Solo el propietario", "{n}, con roles")],
          ["Gráficos de ventas", `${ANALYTICS_DAYS.BASIC} días`, `${ANALYTICS_DAYS.PRO} días`, `${ANALYTICS_DAYS.NETWORK} días`],
          ["Productos, pago, entrega por el plugin, cupones y códigos promocionales", "Sí", "Sí", "Sí"],
          ["Variantes, packs y stock", ...planHas("advancedProducts", "Sí", "No")],
          ["Ofertas y publicaciones programadas", ...planHas("scheduledPromotions", "Sí", "No")],
          ["Códigos promocionales avanzados", ...planHas("advancedCoupons", "Sí", "No")],
          ["Temas premium", ...planHas("premiumThemes", "Sí", "No")],
          ...(DOMAINS ? [["Dominio propio", DOMAINS_ON_BASIC ? "Sí" : "No", "Sí", "Sí"]] : []),
          ["Widgets de la tienda y apariencia avanzada", ...planHas("advancedAppearance", "Sí", "No")],
          ["Ocultar «Powered by quickshop»", ...planHas("branding", "Sí", "No")],
          ["Informes avanzados, exportaciones CSV y copia de la tienda", ...planHas("exports", "Sí", "No")],
          ["CSS propio", ...planHas("customCss", "Sí", "No")],
          ["Roles del equipo", ...planHas("advancedRoles", "Sí", "No")],
          ["API REST de solo lectura", ...planHas("apiAccess", "Sí", "No")],
          ["Vista general de todas las tiendas y servidores", ...planHas("networkManagement", "Sí", "No")],
          ["Soporte prioritario", ...planHas("prioritySupport", "Sí", "No")],
        ],
      },
      {
        type: "p",
        text: "Sin límite significa sin límite del plan, con un uso razonable. Los productos visibles son los que no están ocultos, un servidor es una dirección interna de tus modos de servidor y los miembros del equipo incluyen las invitaciones pendientes. Las tarifas de procesamiento de Stripe no forman parte de ningún plan: Stripe las descuenta de tu propio saldo de Stripe.",
      },
      { type: "heading", text: "Qué incluye cada plan" },
      {
        type: "p",
        text: `Con Free abres ${FREE_LIMITS.shops} tienda con ${FREE_LIMITS.serversPerShop} servidor y hasta ${FREE_LIMITS.activeProductsPerShop} productos visibles. Vendes rangos, kits y llaves que entrega el plugin, ofreces códigos de descuento con un porcentaje, un límite de usos y una fecha de fin, usas los temas estándar, una barra de anuncios y un widget de comunidad, y ves gráficos de ventas de ${ANALYTICS_DAYS.BASIC} días. Todos los planes tienen la página «Servidores» y, en cada pedido, una cronología de entrega, desde el pago hasta el servidor que lo ejecutó. Solo tú gestionas la tienda.`,
      },
      {
        type: "p",
        text: `Pro es para servidores en crecimiento: hasta ${PRO_LIMITS.shops} tiendas, ${PRO_LIMITS.serversPerShop} servidores y ${PRO_LIMITS.activeProductsPerShop} productos visibles por tienda, ${PRO_LIMITS.teamMembers} miembros del equipo por tienda, gráficos de ventas de ${ANALYTICS_DAYS.PRO} días y una comisión de la plataforma del ${PRO_FEE}. Añade:`,
      },
      {
        type: "list",
        items: [
          "Variantes y packs: vende VIP de 30, 90 y 365 días como opciones de un mismo producto, agrupa productos en packs y deja de vender al llegar al stock que fijes.",
          "Ofertas y publicaciones programadas: una oferta o un producto nuevo empieza y termina a las horas que elijas.",
          "Códigos promocionales avanzados: un importe fijo de descuento, una fecha de inicio, un carrito mínimo, códigos solo para algunos productos o categorías y un límite por jugador.",
          DOMAINS
            ? "Temas premium, un dominio propio, widgets de la tienda para un objetivo de ventas y compras recientes, y ajustes de apariencia avanzados."
            : "Temas premium, widgets de la tienda para un objetivo de ventas y compras recientes, y ajustes de apariencia avanzados.",
          "Informes avanzados, exportaciones CSV de tus pedidos y ventas, y una copia de toda la tienda.",
          "Control de la marca, como ocultar «Powered by quickshop» en tu tienda.",
        ],
      },
      {
        type: "p",
        text: `Network es para redes con muchos servidores y equipo: sin comisión de la plataforma (${NETWORK_FEE}), sin límite de plan en tiendas, servidores o productos, ${NETWORK_LIMITS.teamMembers} miembros del equipo por tienda y gráficos de ventas de ${ANALYTICS_DAYS.NETWORK} días. Incluye todo lo de Pro y añade:`,
      },
      {
        type: "list",
        items: [
          "Roles del equipo, para que el personal de soporte gestione pedidos y entregas sin tocar productos ni pagos.",
          "Una API REST de solo lectura para tus propias herramientas y paneles.",
          "CSS propio encima de cualquier tema.",
          "Una vista general de todas tus tiendas y servidores.",
          "Soporte prioritario.",
        ],
      },
      {
        type: "p",
        text: "Un administrador también puede conceder Pro o Network a una cuenta, con fecha de fin o sin ella. La página «Cuenta» muestra entonces el plan como concedido y hasta cuándo; recibes el más alto entre el plan que pagas y el concedido, y cuando termina la concesión vuelve a aplicarse el plan que pagas.",
      },
      {
        type: "p",
        text: "El plan de pago se paga en PLN, EUR o USD. El pago sugiere la moneda según el idioma del navegador y puedes cambiarla; la suscripción y sus facturas se quedan en esa moneda. Las tarifas de procesamiento de Stripe se aplican en todos los planes, y una comisión individual acordada contigo sustituye a la del plan.",
      },
      {
        type: "p",
        text: "El pago, los pagos que recibes de Stripe, el plugin, los modos de servidor, los cupones, el MOTD y la página Look funcionan igual en todos los planes. Ningún plan elimina pedidos; el historial de gráficos solo limita lo que muestran los gráficos.",
      },
      { type: "heading", text: "Cambiar de plan" },
      {
        type: "p",
        text: "Abre «Cuenta» y después «Ver planes» o «Gestionar plan». Desde Free, elegir Pro o Network abre un pago de Stripe que pide una dirección de facturación; el nombre de la empresa y el número fiscal son opcionales. El plan cambia cuando se confirma el pago y se renueva cada mes hasta que lo canceles.",
      },
      {
        type: "p",
        text: "En un plan de pago, «Cambiar a Pro» o «Cambiar a Network» abre una página de Stripe que, antes de confirmar, muestra el importe prorrateado según lo que queda del periodo de facturación. La suscripción conserva su moneda; para pagar en otra, cancela el plan y empieza uno nuevo cuando termine el anterior.",
      },
      { type: "p", text: "«Cambiar a Free» abre la página de facturación de Stripe, donde cancelas el plan. El plan sigue activo hasta el final del periodo pagado, y la página «Cuenta» muestra hasta cuándo." },
      { type: "p", text: "Cada pago recibe una factura, visible en «Facturas» de la página «Cuenta» con su PDF. Consulta [Facturas y comprobantes](#invoices)." },
      {
        type: "p",
        text: `Pasar a un plan inferior no borra nada. Las tiendas, servidores, productos y miembros del equipo que superen los nuevos límites siguen funcionando; solo no puedes añadir más mientras estés por encima de un límite. Al volver a Free, las ventas nuevas llevan una comisión del ${FEE}, los gráficos de ventas más largos se bloquean${DOMAINS && !DOMAINS_ON_BASIC ? ", los dominios propios dejan de abrir la tienda pero siguen guardados" : ""}, las tiendas con un tema premium pasan al aspecto por defecto y el CSS propio deja de aplicarse. Las ofertas programadas que ya creaste siguen en marcha.`,
      },
      { type: "note", text: "quickshop y quickpay comparten cuenta, así que un solo plan cubre ambos." },
    ],
  },
  {
    section: "Cuenta",
    slug: "api",
    title: "API REST",
    summary: "Consulta tus pedidos, productos y ventas desde tus propias herramientas.",
    blocks: [
      { type: "p", text: "El plan Network incluye una API REST de solo lectura para las tiendas de las que eres propietario. Úsala para alimentar un bot de Discord, una hoja de cálculo o tu propio panel. Nunca cambia nada en tus tiendas." },
      { type: "heading", text: "Claves de API" },
      { type: "p", text: `Abre «Cuenta» en el panel y busca «API de Network». Elige «Todas tus tiendas» o una sola tienda y haz clic en «Nueva clave de API». La clave empieza por qsa_ y se muestra completa una sola vez, así que cópiala enseguida. Puedes tener hasta ${MAX_API_KEYS} claves de API, ver cuándo se usó cada una por última vez y revocar cualquiera de ellas.` },
      { type: "note", text: "Las claves de API y las claves del plugin son distintas. Una clave del plugin nunca funciona en la API REST y una clave de API nunca funciona en el plugin. Trata las claves de API como contraseñas." },
      { type: "p", text: "Solo el propietario de una tienda puede crear una clave para ella. Las tiendas que solo ayudas a gestionar como miembro del equipo no forman parte de la API. La clave comprueba tu plan en cada solicitud: si tu plan ya no incluye acceso a la API, las solicitudes se rechazan con 403 y el código plan_feature hasta que vuelvas a Network. Revocar una clave funciona con cualquier plan." },
      { type: "heading", text: "Hacer solicitudes" },
      { type: "p", text: "Envía la clave en la cabecera Authorization como token Bearer. Todas las respuestas son JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "Qué devuelve"],
        rows: [
          ["GET /api/v1/shops", "Las tiendas que la clave puede leer, de la más antigua a la más reciente: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Pedidos, del más reciente al más antiguo. limit (de 1 a ${ORDER_PAGE_MAX}, ${ORDER_PAGE_DEFAULT} por defecto), cursor (el next_cursor de la página anterior) y since (una fecha ISO 8601 o segundos Unix; pedidos creados en ese momento o después).`],
          ["GET /api/v1/shops/{id}/products", `Todos los productos, ocultos incluidos, en un orden estable. limit (de 1 a ${ORDER_PAGE_MAX}, ${ORDER_PAGE_DEFAULT} por defecto) y cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Ingresos y número de pedidos por día UTC en los últimos days días, hoy incluido, sin los pedidos reembolsados. days de 1 a ${PLANS.NETWORK.analyticsDays}, 30 por defecto.`],
        ],
      },
      { type: "p", text: "Los pedidos y los productos llegan por páginas como { \"data\": [...], \"next_cursor\": \"...\" }. Devuelve next_cursor como cursor para pedir la página siguiente; cuando es null, no hay más. Las tiendas llegan como { \"data\": [...] } y las ventas como un solo objeto { \"data\": {...} }. Las horas están en segundos Unix, los días de ventas son fechas YYYY-MM-DD y los importes son números simples." },
      {
        type: "list",
        items: [
          "Un pedido tiene id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed y created_at. Los correos electrónicos de los compradores nunca forman parte de la API.",
          "Un producto tiene id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at y updated_at.",
          "Las ventas tienen currency, days, revenue, orders y series, con una entrada { day, revenue, orders } por día.",
        ],
      },
      { type: "heading", text: "Errores y límites" },
      { type: "p", text: "Un error es JSON con error: true y un message, y la mayoría de los errores también llevan un code." },
      {
        type: "table",
        columns: ["Estado", "Significado"],
        rows: [
          ["400", "Un parámetro no es válido (código bad_request), por ejemplo un valor de cursor, since o days. El mensaje dice cuál."],
          ["401", "La clave falta, es incorrecta, está revocada o no es una clave de API (código unauthorized)."],
          ["403", "Tu plan no incluye acceso a la API (código plan_feature)."],
          ["404", "No hay ninguna tienda con ese id para esta clave (código not_found): no es tuya o la clave es de otra tienda."],
          ["429", `Demasiadas solicitudes. Cada clave puede hacer ${API_REQUESTS_PER_MINUTE} solicitudes por minuto; espera los segundos que indica Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Cuenta",
    slug: "account",
    title: "Tu cuenta",
    summary: "Inicio de sesión, claves, exportación de datos y eliminación de la cuenta.",
    blocks: [
      {
        type: "p",
        text: "Inicias sesión con Discord; no hay contraseña. La página «Cuenta» contiene tu plan, las facturas del plan, los documentos de comisiones y las facturas rectificativas en «Facturas», las claves de API en «Claves de API», «Solicita tus datos» y «Eliminar cuenta».",
      },
      { type: "heading", text: "Facturas" },
      {
        type: "p",
        text: "«Facturas» lista tus documentos más recientes, hasta 24 facturas y 24 facturas rectificativas: las facturas del plan con número, fecha, total y estado («Pagada», «Pendiente», «Anulada» o «Impagada»), los documentos mensuales en «COMISIONES DE PLATAFORMA» y, debajo, las facturas rectificativas, cada uno con su PDF. «Datos de facturación» abre la página de facturación de Stripe, donde cambias tu nombre y apellidos o razón social, la dirección, el número fiscal o el correo en los documentos siguientes; el nombre de la empresa y el número fiscal son opcionales. El botón aparece cuando ya tienes un perfil de facturación, es decir, después del primer pago del plan o del primer documento de comisiones.",
      },
      { type: "heading", text: "Descarga tus datos" },
      {
        type: "p",
        text: "«Enviarme mis datos» envía al correo de tu Discord un archivo con todo lo que quickshop y quickpay tienen guardado sobre tu cuenta: tiendas, productos, pedidos, servidores, páginas, ventas y compras. Puedes pedirlo dos veces por hora.",
      },
      { type: "heading", text: "Eliminar la cuenta" },
      {
        type: "p",
        text: "quickshop y quickpay comparten cuenta, así que eliminarla cierra ambas y no se puede deshacer. La página siguiente enumera todo lo que hay que liquidar antes y te pide escribir una frase para confirmar.",
      },
      {
        type: "list",
        items: [
          "Primero elimina tus tiendas. Eso borra para siempre sus pedidos, así que descarga antes tus datos.",
          "Cancela el plan Pro o Network y espera a que termine la suscripción.",
          "Los asuntos de quickpay, como los pagos de los servidores de Discord, las suscripciones de páginas, las disputas abiertas y las solicitudes de pago pendientes, se liquidan en quickpay.",
        ],
      },
      {
        type: "p",
        text: "Se eliminan al instante: el inicio de sesión con Discord, todas las sesiones, las claves de API del plugin, tus membresías en tiendas de otras personas, las invitaciones enviadas a ti, y tu nombre, correo, avatar y nombre de usuario de Discord. Sin tu nombre ni tu correo se conservan los registros de ventas de quickpay, que exigen la normativa contable y las reglas de contracargos. La propia cuenta de Stripe no se elimina: la gestionas en Stripe. Si vuelves a iniciar sesión más adelante, se crea una cuenta nueva y vacía.",
      },
    ],
  },
  {
    section: "Cuenta",
    slug: "legal",
    title: "Términos, privacidad y cookies",
    summary: "Los documentos y las opciones que te afectan a ti y a tus compradores.",
    blocks: [
      {
        type: "p",
        text: "Los Términos, las Condiciones para vendedores, el Acuerdo de encargo del tratamiento de datos personales, la Política de privacidad y la Política de cookies se publican en polaco y en inglés. Crear una tienda, conectar Stripe y comprar un plan piden aceptar las versiones vigentes cuando han cambiado.",
      },
      { type: "p", text: "El vendedor eres tú: tus compradores compran a ti, y quickshop gestiona el pago en tu cuenta de Stripe. La tienda se lo dice a los compradores junto al botón de pago." },
      {
        type: "p",
        text: "quickshop usa cookies imprescindibles para que funcione el inicio de sesión. El recuento de visitas con Vercel Analytics solo se activa después de hacer clic en «Aceptar analítica»; «Rechazar analítica» lo mantiene desactivado. Puedes cambiar tu elección en cualquier momento con el botón «Cookie settings» de la página de la Política de cookies.",
      },
      {
        type: "note",
        text: "quickshop no es un producto oficial de Minecraft ni está aprobado por Mojang ni por Microsoft ni vinculado a ellos. Asegúrate de que lo que vendes cumple el EULA de Minecraft y las directrices de Mojang sobre el uso comercial.",
      },
    ],
  },

  {
    section: "Ayuda",
    slug: "troubleshooting",
    title: "Solución de problemas",
    summary: "Problemas habituales y qué hacer con ellos.",
    blocks: [
      { type: "heading", text: "Un pedido se queda en «En espera»" },
      {
        type: "list",
        items: [
          "¿El servidor está en marcha y los «Ajustes» de la tienda muestran «Plugin conectado»? Si no, revisa shopId y apiKey y escribe /quickshop test, y en Velocity /quickshopv test.",
          "Abre la página «Servidores» de la tienda: muestra cada servidor cuyo plugin consulta, cuándo se conectó cada uno por última vez y los pedidos que lo esperan. La propia página del pedido muestra su historial de entrega (enviado, entregado, reintentado o marcado a mano), el último error que informó un plugin más nuevo y, cuando corresponde, «Reintentar entrega».",
          "En una red: ¿el SERVER del pedido coincide exactamente con el serverInternalIp de algún backend, con las mismas mayúsculas y minúsculas y el mismo puerto? Un backend solo recibe los pedidos de su dirección, así que una discrepancia deja el pedido en «En espera» sin ninguna línea en el registro. Cambiar la dirección de un modo traslada sus pedidos pendientes, así que pon también serverInternalIp con la nueva dirección.",
          "¿deliverToOfflinePlayers está en false y el comprador está desconectado? El pedido se entregará cuando entre al servidor.",
          "¿El pedido está «Retenido»? Un pago en disputa espera a Stripe.",
          "Mira el registro del servidor. El plugin anota una vez que omite un pedido con un nick no válido o demasiado grande para la API (ejecuta tú mismo sus comandos y después «Marcar como entregado»). Los pedidos retenidos para compradores desconectados solo van al registro con debug: true.",
          "¿La página del pedido dice «ENTREGAR A MANO»? El pedido abarca varios servidores y se registró antes de que los pedidos empezaran a dividirse. Ejecuta sus comandos en los servidores correctos y después «Marcar como entregado».",
        ],
      },
      { type: "heading", text: "Mensajes que ven los jugadores" },
      { type: "p", text: "Los jugadores ven los mensajes en el idioma de la tienda. A continuación están en su versión en español." },
      {
        type: "table",
        columns: ["Mensaje", "Por qué", "Qué hacer"],
        rows: [
          ["Esta tienda todavía no está abierta", "La tienda aún no tiene un tema.", "Instala un tema en ella."],
          ["Esta tienda todavía no puede aceptar pagos", "Stripe no está conectado o no está listo.", "Completa Stripe en la página «Monedero»."],
          ["El importe mínimo del pedido es ...", "El total, tras los códigos promocionales, es menor que el mínimo de Stripe para la moneda.", "Añade artículos. Los artículos gratuitos funcionan con un código del 100 % o un cupón."],
          [
            "Este pedido es menor que el pago mínimo que esta tienda puede aceptar",
            "Convertido a la moneda de tus pagos, el total es menor que el mínimo de esa moneda.",
            "Añade artículos o fija los precios de la tienda en la moneda de tus pagos.",
          ],
          ["Esta tienda está cerrada", "Un cupón de una tienda cuyo propietario ha eliminado su cuenta o la está eliminando.", "Nada que hacer; la tienda ya no entrega artículos."],
          ["Ya no está disponible y se quitó de tu carrito", "El producto se ocultó o se eliminó después de cargar la página.", "Nada; el resto se puede comprar igualmente."],
          ["Escribe tu nombre en el juego: de 3 a 16 letras, números o guiones bajos", "El nick no es un nombre de Java Edition.", "Usa el nick exacto de Minecraft."],
          ["Ese código no es válido / Ese código ya se ha agotado", "El código es incorrecto o no le quedan usos.", "Compruébalo en la página «Códigos de descuento»."],
          ["Ya tienes un pago abierto con este código", "Hay un uso retenido para un pago sin terminar.", "Termínalo o espera unos 30 minutos."],
          ["Ese código de cupón no es válido / Este cupón ya se ha canjeado", "El código es incorrecto o ya se usó.", "Compruébalo en la página «Vales»."],
          ["No se pudo iniciar el pago", "Stripe rechazó el pago.", "Inténtalo de nuevo o revisa tu cuenta de Stripe."],
          ["Too many requests (siempre en inglés)", "Demasiados intentos en un minuto.", "Espera un minuto."],
        ],
      },
      { type: "heading", text: "Mensajes que ves tú" },
      {
        type: "table",
        columns: ["Mensaje", "Qué hacer"],
        rows: [
          [
            "«Couldn't connect. Check your shopId and apiKey.» (en el juego)",
            "Copia otra vez ambos desde «Ajustes». Una clave eliminada o una clave de tienda usada para otra tienda tampoco funcionará. Si ambos son correctos, quickshop respondió con un error: inténtalo de nuevo un poco más tarde.",
          ],
          ["«quickshop is rate limiting this shop right now. Try again in ...» (en el juego)", "Más de 20 pruebas por minuto para esta tienda. Espera el tiempo indicado."],
          ["«Ningún plugin se ha conectado todavía»", "Ningún plugin se ha conectado aún a quickshop para esta tienda. Revisa la configuración, recarga y prueba."],
          ["«... includes up to ... stores. ... raises the limit.»", "El límite de tiendas de tu plan. Tus tiendas siguen funcionando; elimina una que ya no necesites o pasa a un plan superior en «Cuenta»."],
          ["«No se pudo cargar el tipo de cambio de hoy, así que no se cambió nada»", "Guardar una moneda nueva necesita el tipo de cambio. Inténtalo de nuevo en unos minutos."],
          ["«... have an open Stripe dispute / are not delivered yet / are still open»", "La tienda aún no se puede eliminar. Consulta [Ajustes de la tienda](#shop-settings)."],
          ["«Este tema viene con los planes Pro y Network»", "Los temas premium requieren Pro o Network en la cuenta del propietario de la tienda."],
          ["«Solo el propietario de la tienda puede cambiar el tema»", "Pide al propietario que lo instale."],
          ["«You can keep at most 10 credentials»", "Elimina una clave que no uses en la página «Cuenta»."],
        ],
      },
      { type: "p", text: "¿No carga nada? La página de estado muestra si funcionan quickshop, su API y los dominios propios: https://status.kotelek.dev" },
      { type: "p", text: "¿Sigue sin funcionar? Pregunta en el Discord de quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
