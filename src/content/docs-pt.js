// Brazilian Portuguese documentation. Same articles, slugs, order and block structure as docs.js;
// tests/docs-languages.test.mjs keeps the two in step. Dashboard labels and store messages
// are quoted as the Portuguese versions show them.
import { ANALYTICS_DAYS, PLATFORM_FEE_PERCENT } from "@/lib/config";
import { CURRENCIES, formatMoney, minimumOrder } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { MOTD_LIMITS } from "@/lib/motd";
import { COMMAND_PRESETS, COMMAND_VARIABLES } from "@/lib/product-commands";
import { PRODUCT_LIMITS, productPriceLimits } from "@/lib/product-input";
import { MAX_CODE_LENGTH, MAX_USAGE_LIMIT } from "@/lib/promo-code-form";
import { MAX_NETWORK_ADDRESS, MAX_SHOP_NAME } from "@/lib/shop-settings";
import { PLAN_CURRENCIES, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";
import { API_REQUESTS_PER_MINUTE, MAX_API_KEYS } from "@/lib/api-limits";
import { ORDER_PAGE_DEFAULT, ORDER_PAGE_MAX } from "@/lib/order-cursor";
import { MAX_PALETTES } from "@/lib/theme-contract";
import { customDomainPlans, customDomainsEnabled, proxyHost } from "@/lib/custom-domain-server";
import { domainConnectConfig } from "@/lib/domain-connect";
import { MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";

export const CURRENCY_NAMES_PT = Object.freeze({
  PLN: "zloty polonês",
  EUR: "euro",
  USD: "dólar americano",
  GBP: "libra esterlina",
  CAD: "dólar canadense",
  AUD: "dólar australiano",
  CHF: "franco suíço",
  SEK: "coroa sueca",
  NOK: "coroa norueguesa",
  DKK: "coroa dinamarquesa",
  CZK: "coroa tcheca",
  BRL: "real brasileiro",
  JPY: "iene japonês",
});

export const LANGUAGE_NAMES_PT = Object.freeze({
  en: "inglês",
  pl: "polonês",
  de: "alemão",
  fr: "francês",
  es: "espanhol",
  it: "italiano",
  pt: "português (Brasil)",
  nl: "holandês",
  sv: "sueco",
  nb: "norueguês",
  da: "dinamarquês",
  fi: "finlandês",
  cs: "tcheco",
  sk: "eslovaco",
  hu: "húngaro",
  ro: "romeno",
  tr: "turco",
  uk: "ucraniano",
  ja: "japonês",
});

export const VARIABLE_DESCRIPTIONS_PT = Object.freeze({
  player: "Nome do comprador no Minecraft",
  product: "Nome deste produto",
  price: "Preço de uma unidade na sua loja, antes dos cupons de desconto",
  currency: "Código da moeda da sua loja",
  shop: "Nome da sua loja",
  order_id: "ID do pedido, útil nos logs e para ajudar compradores",
});

const PLANS = planCatalog();
const FEE = formatPercent(PLATFORM_FEE_PERCENT);
const PRO_FEE = formatPercent(PLANS.PRO.feePercent);
const NETWORK_FEE = formatPercent(PLANS.NETWORK.feePercent);
const planPrices = (id) => PLAN_CURRENCIES.map((code) => formatPlanAmount(PLANS[id].prices[code], code)).join(" / ");
const planFee = (id) => (PLANS[id].feePercent === 0 ? "Nenhuma" : formatPercent(PLANS[id].feePercent));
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
const currencyName = (currency) => CURRENCY_NAMES_PT[currency.code] ?? currency.label;
const CURRENCY_LIST = CURRENCIES.map((currency) => `${currency.code} (${currencyName(currency)})`).join(", ");
const LANGUAGE_LIST = LOCALES.map((locale) => LANGUAGE_NAMES_PT[locale.code] ?? locale.english).join(", ");
const MAX_USES = MAX_USAGE_LIMIT.toLocaleString("pt-BR");
const PROXY_HOST = proxyHost();
const DOMAINS = customDomainsEnabled();
const DOMAINS_ON_BASIC = customDomainPlans().includes("BASIC");
const DOMAIN_CONNECT = DOMAINS && Boolean(domainConnectConfig());
const CURRENCY_ROWS = CURRENCIES.map((currency) => {
  const { min, max } = productPriceLimits(currency.code);
  return [`${currency.code} (${currencyName(currency)})`, formatMoney(minimumOrder(currency.code), currency.code), `${min.toLocaleString("pt-BR")} a ${max.toLocaleString("pt-BR")}`];
});

const CUSTOM_DOMAIN = {
  section: "Vendas",
  slug: "custom-domain",
  title: "Domínio próprio",
  summary: "Abra sua loja no seu próprio domínio, por exemplo shop.example.com.",
  blocks: [
    {
      type: "p",
      text: "Sua loja pode funcionar em um domínio que você já tem, por exemplo shop.example.com, em vez do link do quickshop. Pagamento, plugin e entrega funcionam do mesmo jeito: depois de pagar no Stripe, os compradores voltam para o seu domínio, e o link do quickshop continua funcionando.",
    },
    { type: "heading", text: "Configuração" },
    {
      type: "steps",
      items: [
        "Abra “Configurações” da loja, encontre “Domínio próprio”, digite o domínio e clique em “Adicionar domínio”. O painel mostra onde você gerencia o DNS desse domínio, por exemplo no Cloudflare.",
        DOMAIN_CONNECT
          ? "Se o painel oferecer “Conectar com Cloudflare”, clique, entre no Cloudflare se for preciso e aprove a alteração. O Cloudflare adiciona os dois registros com “DNS only” e leva você de volta a “Configurações”, onde o DNS é verificado sozinho. Caso contrário, ou se preferir, clique em “Adicionar registros manualmente”."
          : "Entre onde você gerencia o DNS desse domínio (no registrador, no Cloudflare, na OVH e assim por diante).",
        `${DOMAIN_CONNECT ? "Para adicionar os registros à mão, crie" : "Crie"} cada um exatamente como na tabela do painel: tipo, nome, valor e, no Cloudflare, “Proxy status” em “DNS only”.`,
        "Espere alguns minutos e clique em “Verificar DNS”. Quando os dois testes passarem, o domínio fica com o status “Live”.",
        "Abra o domínio. A primeira visita pode levar alguns segundos, porque é nela que o certificado HTTPS é emitido.",
      ],
    },
    { type: "heading", text: "Registros" },
    {
      type: "table",
      columns: ["Seu domínio", "Registro", "Valor", "Proxy"],
      rows: [
        ["Subdomínio, por exemplo shop.example.com", "CNAME com o nome shop", PROXY_HOST, "DNS only"],
        ["Domínio raiz, por exemplo example.com", "Registro A com o nome @", "O endereço IP mostrado no painel", "DNS only"],
        ["Qualquer um", "TXT com o nome _quickshop.shop (ou _quickshop para o domínio raiz)", "quickshop-verify= e o código mostrado no painel", "Sem proxy"],
      ],
    },
    {
      type: "p",
      text: "O registro TXT prova que o domínio é seu e o vincula a esta loja, para que ninguém mais possa conectá-lo. Não o remova. Os nomes são relativos ao seu domínio, como a maioria dos provedores de DNS pede: shop, @ ou _quickshop.shop. Se o seu provedor exigir o nome completo, por exemplo _quickshop.shop.example.com, use o nome em cinza mostrado no painel abaixo de cada registro.",
    },
    {
      type: "note",
      text: "No Cloudflare, o registro CNAME ou A precisa estar em “DNS only” (nuvem cinza), nunca em “Proxied” (nuvem laranja). A nuvem laranja esconde o endereço do quickshop, então “Verificar DNS” não passa e o domínio não recebe certificado HTTPS. O painel escreve “DNS only” em cada registro que tem a chave de proxy.",
    },
    {
      type: "note",
      text: `O subdomínio é o mais simples. Na maioria dos provedores, o domínio raiz não pode ter um registro CNAME, então usa um registro A. ALIAS, ANAME ou CNAME flattening no domínio raiz, apontando para ${PROXY_HOST}, também funcionam. Uma loja pode usar o seu domínio (example.com) ou um subdomínio dele (shop.example.com), não um mais profundo como a.shop.example.com.`,
    },
    { type: "heading", text: "Quanto tempo leva" },
    {
      type: "p",
      text: "A maioria dos provedores publica novos registros em poucos minutos, alguns em poucas horas, e em casos raros leva até 48 horas. “Verificar DNS” confere os registros de novo a cada clique, então, se um teste ainda não passa, clique mais tarde. Um registro alterado pode ficar em cache pelo tempo do TTL antigo, por isso um TTL de 300 segundos ajuda durante a configuração.",
    },
    { type: "heading", text: "Planos e equipe" },
    {
      type: "p",
      text: DOMAINS_ON_BASIC
        ? "O domínio próprio funciona em todos os planos."
        : "O domínio próprio está nos planos Pro e Network. Se o dono da loja voltar para o Free, o domínio deixa de abrir a loja, mas continua salvo e volta a funcionar assim que o dono tiver Pro ou Network.",
    },
    { type: "p", text: "Só o dono da loja pode adicionar, conectar, verificar ou remover o domínio. O login, o painel e os documentos legais sempre abrem no próprio quickshop." },
    { type: "heading", text: "Remover o domínio" },
    { type: "p", text: "Clique em “Remover” em “Configurações”. A loja para de funcionar nesse domínio na hora; depois remova os registros no seu provedor de DNS." },
    { type: "heading", text: "Solução de problemas" },
    {
      type: "table",
      columns: ["O que você vê", "Solução"],
      rows: [
        ["“Not pointing to quickshop yet: No CNAME record / No A record”", "O registro não existe ou ainda não foi publicado. Confira o nome e espere alguns minutos."],
        ["“Com proxy da Cloudflare”", "O registro está em “Proxied” (nuvem laranja). No Cloudflare, edite-o e coloque “Proxy status” em “DNS only” (nuvem cinza)."],
        ["“Aponta para outro lugar”", "O registro CNAME ou A tem outro valor. Troque pelo valor do painel."],
        ["“Há outro registro no caminho”", "Um registro A extra ou um registro AAAA (IPv6) aponta para outro lugar, então parte dos visitantes não chega à loja. Remova o registro indicado na mensagem."],
        ["“TXT de propriedade ainda não encontrado”", "Crie o registro TXT com o nome e o valor do painel e espere alguns minutos."],
        ["“O TXT de propriedade tem outro valor”", "Copie o valor do painel de novo, sem aspas nem espaços."],
        [
          "“Este domínio está conectado a outra loja do quickshop”",
          "Alguém o adicionou antes. Se o domínio é seu, adicione o registro TXT mostrado, apague qualquer outro registro TXT quickshop-verify= com o mesmo nome, espere alguns minutos e adicione o domínio de novo: ele passa para a sua loja.",
        ],
        ["“Domínios raiz ainda não estão disponíveis”", "Use um subdomínio, por exemplo shop.example.com."],
        [
          "Aviso de certificado ou de privacidade no navegador",
          "Espere um minuto e atualize a página; o certificado é emitido na primeira visita. Se o aviso continuar, clique em “Verificar DNS”: o domínio precisa estar “Live”.",
        ],
        ["Uma página comum “Não encontrado” no domínio", "O domínio não está “Live”: ainda não foi verificado, a loja ainda não está aberta ou o dono não tem Pro nem Network."],
      ],
    },
  ],
};

export const DOCS_PT = [
  {
    section: "Primeiros passos",
    slug: "introduction",
    title: "Introdução",
    summary: "O que é o quickshop e como funciona a venda.",
    blocks: [
      {
        type: "p",
        text: "O quickshop permite vender itens no seu servidor de jogo - ranks, chaves, kits e o que mais você quiser - e os entrega automaticamente assim que o jogador paga. Hoje são compatíveis servidores Minecraft Java Edition com Spigot e Paper a partir da 1.8.8, Folia a partir da 1.20.1 e redes BungeeCord, Waterfall e Velocity. Outros jogos virão depois. Detalhes em [Plataformas compatíveis](#platforms).",
      },
      {
        type: "p",
        text: "O sistema tem três partes. No painel você cria lojas, produtos e pagamentos. Na página da loja, os jogadores compram. O plugin quickshop, no seu servidor, recebe os pedidos pagos e executa os comandos deles no console.",
      },
      {
        type: "p",
        text: "O dinheiro fica com você. Os pagamentos são criados na sua própria conta Stripe, o quickshop nunca guarda o seu saldo, e o Stripe repassa o valor para a sua conta bancária no cronograma habitual dele. Comece de graça e passe para o Pro ou o Network quando uma taxa menor ou mais lojas fizerem diferença.",
      },
      {
        type: "note",
        text: "Você precisa de uma conta Discord para entrar, de uma conta Stripe que possa receber pagamentos no seu país e de um servidor Minecraft onde possa instalar plugins. O painel também está em português; aqui os nomes dos botões aparecem entre aspas.",
      },
      {
        type: "p",
        text: "Está começando? Leia na ordem [Crie uma loja](#create-a-shop), [Conecte o Stripe](#connect-stripe) e [Checklist antes de abrir](#go-live). [Solução de problemas](#troubleshooting) reúne as mensagens mais comuns e diz o que fazer com cada uma.",
      },
    ],
  },
  {
    section: "Primeiros passos",
    slug: "create-a-shop",
    title: "Crie uma loja",
    summary: "Abra sua primeira loja em um minuto.",
    blocks: [
      { type: "p", text: "Entre pelo Discord, abra o painel e clique em “Nova loja”. O assistente pergunta cinco coisas e mostra ao lado uma prévia ao vivo da loja:" },
      {
        type: "table",
        columns: ["Etapa", "O que escolher"],
        rows: [
          ["“Name”", `O nome mostrado no cabeçalho da loja, com até ${MAX_SHOP_NAME} caracteres.`],
          ["“Jogo”", "Minecraft. Outros jogos virão depois."],
          ["“Moeda”", "A moeda em que os jogadores pagam. É nela que você define os preços dos produtos e é nela que o Stripe cobra. Veja [Moedas e idiomas](#currencies-languages)."],
          [
            "“Idioma”",
            "O idioma da loja, do carrinho, das mensagens e do pagamento no Stripe. De início é o idioma do seu navegador, e escolher uma moeda como PLN ou JPY sugere o idioma correspondente, até você escolher um por conta própria.",
          ],
          ["“Resumo”", "Confira tudo e clique em “Criar loja”. “Editar” volta a qualquer etapa."],
        ],
      },
      { type: "p", text: "Você pode mudar o nome, a moeda e o idioma depois, em “Configurações” da loja." },
      { type: "heading", text: "Depois de criar" },
      {
        type: "p",
        text: "Você cai na página da loja. Nela aparecem o ganho total, um gráfico de vendas, a receita das últimas 24 horas, de 7 e de 30 dias e a grade “Gerenciar”: “Produtos”, “Modos de servidor”, “Cupons”, “Vouchers”, “Pedidos”, “Equipe”, “MOTD” e “Configurações”. “Editar” abre as configurações e “Ver” abre a página da loja em uma nova aba.",
      },
      {
        type: "note",
        text: "Uma loja nova ainda não está aberta. A página dela responde “not found” e o pagamento é recusado até você instalar um tema. O aviso “Escolha um tema” leva até lá. Veja [Checklist antes de abrir](#go-live).",
      },
      { type: "heading", text: "Quantas lojas" },
      {
        type: "p",
        text: `O Free inclui ${SHOP_LIMIT} loja sua, o Pro até ${PRO_LIMITS.shops} e o Network não tem limite de plano, dentro do uso justo. Lojas que outras pessoas compartilharam com você não entram na conta. Em geral se cria uma loja por servidor ou rede. As lojas que você já tem continuam funcionando depois de mudar para um plano menor; você só não pode abrir outra.`,
      },
      {
        type: "p",
        text: "Se o quickshop pedir que você aceite os documentos atuais, leia os documentos listados, marque a caixa e continue. Navegar, exportar seus dados e excluir sua conta nunca exigem isso.",
      },
    ],
  },
  {
    section: "Primeiros passos",
    slug: "connect-stripe",
    title: "Conecte o Stripe",
    summary: "Configure os pagamentos antes de começar a vender.",
    blocks: [
      {
        type: "p",
        text: "Abra “Carteira” no menu do painel e clique em “Conectar a Stripe”. O Stripe pede, nas páginas dele, os dados da empresa e da conta bancária e depois leva você de volta. Sem isso você não vende nada, porque os pagamentos vão direto para a sua conta.",
      },
      {
        type: "table",
        columns: ["Status", "O que significa"],
        rows: [
          ["“Não conectado”", "Você ainda não tem uma conta Stripe. Clique em “Conectar a Stripe”."],
          ["“Configuração incompleta”", "O Stripe ainda precisa de dados. Clique em “Terminar a configuração da Stripe”; a página mostra quantos itens o Stripe está esperando."],
          [
            "“Em análise”",
            "Os dados foram enviados e o Stripe os está analisando. Costuma levar até um dia e você não precisa fazer nada. Uma conta em modo de teste pode ficar aqui até você passá-la para o modo de produção.",
          ],
          ["“Conectada”", "Você já pode vender. A página mostra o seu país e a moeda dos repasses."],
        ],
      },
      {
        type: "p",
        text: "A lista abaixo do status acompanha “Dados da empresa enviados”, “Pagamentos com cartão ativados” e “Repasses para o seu banco ativados”. “Painel da Stripe” abre a sua conta Stripe, onde você vê pagamentos, reembolsos, disputas e repasses. Depois de conectar, a chave “FATURAS PARA COMPRADORES” logo abaixo liga as faturas do Stripe para as suas vendas (veja [Faturas e comprovantes](#invoices)).",
      },
      {
        type: "note",
        text: "O quickshop nunca vê dados de cartão nem chaves de API do Stripe. Uma conta Stripe atende todas as suas lojas. Lojas que você só ajuda a administrar como membro da equipe recebem os pagamentos na conta Stripe do dono delas, não na sua.",
      },
    ],
  },
  {
    section: "Primeiros passos",
    slug: "go-live",
    title: "Checklist antes de abrir",
    summary: "Tudo o que a loja precisa antes de os jogadores começarem a comprar.",
    blocks: [
      {
        type: "steps",
        items: [
          "A página “Carteira” mostra o Stripe como “Conectada”.",
          "A loja tem um tema. Abra “Temas”, escolha um tema e instale-o na loja - é isso que abre a loja.",
          "Há pelo menos um produto com comandos e com “Mostrar na loja” ligado.",
          "O plugin está instalado, o ID da loja e a chave de API estão na configuração dele e /quickshop test responde “Connected to the API successfully.”",
          "“Configurações” da loja mostra “Plugin conectado” na seção “CONECTANDO SEU SERVIDOR”.",
          "Faça uma entrega de teste: gere um voucher, resgate-o na página da loja com o seu nome no jogo e veja os comandos serem executados. Não custa nada e aparece em “Pedidos” como um pedido gratuito.",
        ],
      },
      {
        type: "p",
        text: "Depois compartilhe o link do botão “Ver” na página da loja: https://quickshop.kotelek.dev/shop/<ID da sua loja>. As prévias de link no Discord e em outros lugares mostram o logo e o nome da sua loja.",
      },
    ],
  },

  {
    section: "Sua loja",
    slug: "shop-settings",
    title: "Configurações da loja",
    summary: "Todas as opções da página “Configurações”.",
    blocks: [
      {
        type: "p",
        text: "Abra a loja e clique em “Configurações” (ou “Editar”). As alterações se acumulam em uma barra na parte de baixo da tela: “Salvar alterações” (ou Ctrl+S / Cmd+S) as salva, “Descartar” as descarta, e ao sair da página com alterações não salvas o painel pergunta se você quer mesmo sair.",
      },
      {
        type: "table",
        columns: ["Opção", "O que faz", "Limites"],
        rows: [
          ["“Nome da loja”", "Aparece no cabeçalho da loja e nas prévias de link.", `Até ${MAX_SHOP_NAME} caracteres.`],
          ["“Logo”", "Aparece no cabeçalho da loja e nas prévias de link.", "PNG, JPG, WEBP ou GIF, até 2 MB."],
          ["“Moeda”", "A moeda em que os jogadores pagam. Salvar uma nova converte os preços de todos os produtos, detalhes abaixo.", `Uma das ${CURRENCIES.length} moedas compatíveis.`],
          [
            "“Idioma da loja”",
            "Neste idioma os jogadores veem a loja, o carrinho e o pagamento no Stripe. Nomes e descrições de produtos ficam como você os escreveu.",
            `Um dos ${LOCALES.length} idiomas compatíveis.`,
          ],
          [
            "“Endereço da rede”",
            "O endereço público em que os jogadores entram, por exemplo play.example.net. A loja então mostra o número de jogadores online e o botão “Copiar IP”. Deixe em branco para esconder os dois.",
            `Até ${MAX_NETWORK_ADDRESS} caracteres.`,
          ],
        ],
      },
      { type: "heading", text: "Mudar a moeda" },
      {
        type: "p",
        text: "Salvar uma nova moeda pede confirmação e depois converte os preços de todos os produtos e os preços originais (riscados) pela cotação de hoje, arredondando para o centavo (para o iene inteiro no JPY). Os jogadores veem os novos preços na hora. Os pedidos antigos mantêm a moeda deles. Cupons percentuais não precisam de alteração. Também são convertidos os preços de opções, os preços promocionais fixos, os cupons de valor fixo, os carrinhos mínimos e a meta mensal.",
      },
      {
        type: "note",
        text: "Se não for possível obter a cotação de hoje, nada é salvo e o painel mostra “Today's exchange rate could not be loaded, so nothing was changed.” Tente de novo em alguns minutos.",
      },
      { type: "heading", text: "Tema" },
      {
        type: "p",
        text: "O painel “TEMA” mostra o tema instalado. Se o tema tiver mais de uma paleta de cores, o dono pode alternar as paletas aqui, e a loja passa a usar as novas cores na hora. “Trocar de tema” abre a loja de temas e “Personalizar a aparência” abre a página Look da loja. Veja [Temas](#themes) e [Look](#look).",
      },
      { type: "heading", text: "Conectar o servidor" },
      {
        type: "p",
        text: "Esta seção guia a configuração do plugin: “Criar uma chave para esta loja”, “Copiar ID”, colar os dois valores na configuração do plugin e o comando /quickshop test. O status logo abaixo muda quando o plugin se conecta ao quickshop. Veja [Instalação do plugin](#install-plugin).",
      },
      { type: "heading", text: "Excluir a loja" },
      {
        type: "p",
        text: "Só o dono vê a “ZONA DE PERIGO”. “Excluir loja” apaga a loja de forma permanente, junto com produtos, modos de servidor, cupons de desconto, vouchers, pedidos e imagens enviadas. Se quiser guardar o histórico de pedidos, use antes “Solicitar seus dados” na página “Conta”. A exclusão é recusada quando:",
      },
      {
        type: "list",
        items: [
          "um pedido tem uma disputa aberta no Stripe - espere o Stripe encerrá-la;",
          "um pedido dos últimos 120 dias, pago ou gratuito, não foi entregue nem reembolsado - entregue-o antes, marque-o como entregue ou reembolse;",
          "um pagamento do Stripe desta loja ainda está aberto ou aguarda um pagamento com compensação demorada, como transferência bancária - espere ele ser pago ou expirar (os pagamentos expiram em cerca de 30 minutos).",
        ],
      },
    ],
  },
  {
    section: "Sua loja",
    slug: "currencies-languages",
    title: "Moedas e idiomas",
    summary: "Em que os jogadores pagam e em que idioma leem.",
    blocks: [
      { type: "heading", text: "Moedas" },
      {
        type: "p",
        text: `Uma loja tem uma só moeda: ${CURRENCY_LIST}. Os jogadores sempre pagam nela - não existe seletor de moeda na loja. Se ela for diferente da moeda dos seus repasses, o Stripe faz a conversão.`,
      },
      {
        type: "p",
        text: "Todo pedido pago, depois dos cupons de desconto, precisa chegar ao mínimo do Stripe para a moeda. O carrinho mostra o mínimo enquanto o total estiver abaixo dele, e o pagamento responde “O valor mínimo do pedido é ...” com o valor. Um pedido gratuito (cupom de 100% ou voucher) não tem mínimo. O preço de um produto fica dentro das faixas da tabela.",
      },
      {
        type: "table",
        columns: ["Moeda", "Menor pedido pago", "Preço de um produto"],
        rows: CURRENCY_ROWS,
      },
      {
        type: "list",
        items: [
          "O JPY não tem frações: os preços são em ienes inteiros.",
          "Se os seus repasses do Stripe forem em outra moeda, o Stripe converte o total e ele também precisa atingir o mínimo dessa moeda (por exemplo 2.00 PLN ou 15.00 CZK). Um total pequeno demais recebe “Este pedido está abaixo do menor pagamento que esta loja pode aceitar. Adicione mais itens.” Definir os preços na moeda dos repasses evita isso.",
        ],
      },
      { type: "heading", text: "Idiomas" },
      { type: "p", text: `A loja fala o idioma definido em “Configurações”: ${LANGUAGE_LIST}. Os jogadores não podem mudá-lo.` },
      {
        type: "p",
        text: "São traduzidos: botões, carrinho, mensagens e erros e a página de pagamento do Stripe (para o ucraniano, o próprio Stripe escolhe o idioma). Não são traduzidos: tudo o que você mesmo escreve (nome da loja, produtos, modos de servidor, MOTD), os e-mails de confirmação e as prévias de link. Os documentos legais existem em inglês e em polonês; os outros idiomas apontam para a versão em inglês.",
      },
    ],
  },
  {
    section: "Sua loja",
    slug: "team",
    title: "Convide pessoas para a loja",
    summary: "Deixe a sua equipe administrar a loja sem compartilhar o seu login.",
    blocks: [
      {
        type: "p",
        text: `Abra a loja e clique em “Equipe” (no menu da loja ou na grade “Gerenciar”) para convidar alguém para ajudar. Você convida por endereço de e-mail ou pelo nome de usuário do Discord - o com @ que a pessoa usa para entrar, não o nome de exibição. As vagas na equipe vêm do plano do dono da loja: nenhuma no Free, até ${PRO_LIMITS.teamMembers} pessoas por loja no Pro e ${NETWORK_LIMITS.teamMembers} no Network, contando os convites pendentes. Quem já está na equipe continua nela depois de uma mudança para um plano menor.`,
      },
      {
        type: "steps",
        items: [
          "Abra a loja e depois “Equipe”.",
          "Digite o e-mail ou o nome de usuário do Discord e clique em “Convidar”.",
          "A pessoa convidada recebe um e-mail com um link. Se não houver um endereço para o envio, o link vai para a sua área de transferência e você o envia por conta própria. “Convites pendentes” mostra cada link com um botão de copiar.",
          "A pessoa entra pelo Discord e aceita o convite. A loja passa a aparecer no painel dela marcada como “Compartilhada com você”.",
        ],
      },
      {
        type: "p",
        text: "O convite só funciona para a pessoa a quem ele se destina: o convite por e-mail, para a conta do Discord com esse e-mail; o convite por nome, para a conta com esse nome de usuário do Discord. Vale por 7 dias, até ser usado ou cancelado. Você pode enviar até 20 convites por hora.",
      },
      {
        type: "p",
        text: "No Pro, todos da equipe administram a loja inteira: produtos, modos de servidor, cupons de desconto, vouchers, MOTD, pedidos e reembolsos. No Network, você dá a cada pessoa uma função que define o que ela pode fazer, por exemplo uma equipe de suporte que cuida de pedidos e entregas, mas não de produtos. Uma chave de API criada por um membro da equipe também funciona para esta loja, então ele pode pôr o plugin para rodar no próprio servidor.",
      },
      {
        type: "note",
        text: "Só você, o dono, pode excluir a loja, mudar o tema, a paleta ou o Look dela, marcar pedidos como entregues manualmente e convidar ou remover pessoas - o seu plano, as suas outras lojas e os seus repasses do Stripe continuam sendo seus. Quando você remove alguém em “Equipe”, o acesso dessa pessoa, inclusive as chaves de API dela para esta loja, acaba na hora. Um membro da equipe também pode sair da loja por conta própria.",
      },
      { type: "heading", text: "Quando um convite é recusado" },
      {
        type: "table",
        columns: ["Mensagem", "O que fazer"],
        rows: [
          ["“This invitation was sent to ...”", "A pessoa está conectada em outra conta do Discord. Ela precisa entrar com a conta convidada."],
          ["“Sign out and sign in with Discord again ...”", "O quickshop não conseguiu ler o nome de usuário atual dela no Discord. Entrar de novo o atualiza."],
          ["“Mais de uma conta corresponde a este nome de usuário do Discord”", "Convide a pessoa pelo endereço de e-mail."],
          ["“Este convite não é mais válido”", "O convite expirou, já foi usado ou foi cancelado. Envie um novo."],
        ],
      },
    ],
  },
  {
    section: "Sua loja",
    slug: "motd",
    title: "Mensagem do dia (MOTD)",
    summary: "Novidades e links no topo da loja.",
    blocks: [
      {
        type: "p",
        text: "Abra a loja e clique em “MOTD”. Ligue “Mostrar na minha loja”, preencha os campos de que precisa e salve (Ctrl+S / Cmd+S). A prévia mostra a mensagem no computador e no celular. Nada é exibido quando a chave está desligada ou todos os campos estão vazios.",
      },
      {
        type: "table",
        columns: ["Campo", "O que é", "Limite"],
        rows: [
          ["“Realce”", "Uma linha curta no banner, com um tom: “Info”, “Sucesso”, “Aviso” ou “Perigo”.", `${MOTD_LIMITS.highlight} caracteres`],
          ["“Título”", "Um título de uma linha.", `${MOTD_LIMITS.title} caracteres`],
          [
            "“MENSAGEM”",
            "O texto principal. Aceita **negrito**, *itálico*, [rótulo](https://example.com) e quebras de linha; o resto aparece como texto simples.",
            `${MOTD_LIMITS.body} caracteres`,
          ],
          ["“AVISO”", "Uma nota menor, por exemplo o horário de uma manutenção. Aceita negrito, itálico e links.", `${MOTD_LIMITS.notice} caracteres`],
          ["“Links”", "Botões, por exemplo Discord ou Regras.", `Até ${MOTD_LIMITS.links}, rótulos de até ${MOTD_LIMITS.linkLabel} caracteres`],
        ],
      },
      { type: "note", text: "Só links https:// são aceitos, sem nome de usuário e senha no endereço. Onde o MOTD aparece na página depende do tema." },
    ],
  },

  {
    section: "Vendas",
    slug: "add-products",
    title: "Adicione produtos",
    summary: "Crie os itens que os jogadores podem comprar.",
    blocks: [
      { type: "p", text: `Na loja, abra “Produtos” e clique em “Adicionar um produto”. Um produto precisa de nome, preço e, em geral, dos comandos que o entregam. O Free mostra até ${FREE_LIMITS.activeProductsPerShop} produtos em uma loja e o Pro até ${PRO_LIMITS.activeProductsPerShop}; o Network não tem limite de plano. Produtos ocultos não contam.` },
      {
        type: "table",
        columns: ["Campo", "O que faz", "Limites"],
        rows: [
          ["“Name”", "É o que o jogador vê, por exemplo “Rank VIP”.", `Obrigatório, até ${PRODUCT_LIMITS.name} caracteres.`],
          ["“Descrição”", "Aparece abaixo do nome na loja. As quebras de linha são mantidas.", `Opcional, até ${PRODUCT_LIMITS.description} caracteres.`],
          ["“Imagem do produto”", "Aparece ao lado do produto na página da loja.", "Opcional. PNG, JPG, WEBP ou GIF, até 2 MB."],
          [
            "“Modo de servidor”",
            "Aparece quando a loja tem modos de servidor. Os pedidos vão para o servidor desse modo. O padrão é “Nenhum modo específico, aparece em Todos”.",
            "Veja [Modos de servidor e redes](#server-modes).",
          ],
          ["“Comandos”", "Os comandos de console que entregam a compra. Veja [Comandos e variáveis](#commands).", `Até ${PRODUCT_LIMITS.commands} comandos, ${PRODUCT_LIMITS.action} caracteres no total.`],
          [
            "“Preço”",
            "O preço de uma unidade na moeda da loja. Separe os centavos com ponto, por exemplo 9.99; o JPY aceita ienes inteiros. O formulário avisa quando uma unidade custa menos que o menor pedido pago.",
            "Da menor unidade até cerca de 100.000 dólares americanos na sua moeda, veja [Moedas e idiomas](#currencies-languages).",
          ],
          ["“Preço original”", "Aparece riscado ao lado do preço, em uma promoção.", "Opcional, precisa ser maior que o preço."],
          [
            "“Limite por pedido”",
            "O máximo de unidades deste produto em um pedido. Digite 1 para ranks de que o jogador só precisa uma vez.",
            `Opcional, de 1 a ${PRODUCT_LIMITS.maxPerOrder}. Em branco permite 64.`,
          ],
          ["“Mostrar na loja”", "Desligado, esconde o produto: os jogadores não podem vê-lo nem comprá-lo, mas os vouchers dele continuam funcionando.", "Ligado por padrão."],
        ],
      },
      { type: "p", text: "Dá para vender um produto sem comandos, mas a entrega dele não faz nada no servidor - use isso só para coisas que você entrega por conta própria." },
      { type: "heading", text: "Gerenciar produtos" },
      {
        type: "list",
        items: [
          "A página “Produtos” mostra cada produto com preço, preço promocional, primeiro comando e as marcas “Oculto” e “Max” (limite por pedido). A busca encontra produtos pelo nome ou pelo comando.",
          "“Editar” abre o formulário. “Duplicar”, no topo do formulário, abre uma cópia com os campos preenchidos e o sufixo “ (cópia)” no nome; a cópia só é criada quando você salva.",
          "Uma mudança de preço vai para a loja na hora. Um jogador que já tem o item no carrinho paga o novo preço na página do Stripe.",
          "Esconder ou excluir um produto o tira de venda na hora. Um jogador que o tenha no carrinho vê “Não está mais disponível e foi removido do seu carrinho” e pode pagar o resto.",
          "Excluir um produto também exclui os vouchers dele. Os pedidos já feitos permanecem, e os que ainda não foram entregues continuam sendo entregues com os comandos com que foram comprados.",
        ],
      },
    ],
  },
  {
    section: "Vendas",
    slug: "import",
    title: "Importar do Tebex ou do CraftingStore",
    summary: "Traga categorias e pacotes em poucos minutos.",
    blocks: [
      {
        type: "p",
        text: "Está vindo do Tebex ou do CraftingStore? Abra “Produtos” na loja e clique em “Importar”. O quickshop lê o seu catálogo com a sua chave, mostra o que encontrou e copia os pacotes escolhidos para a loja como produtos ocultos.",
      },
      {
        type: "steps",
        items: [
          "Escolha Tebex ou CraftingStore e cole a chave. No Tebex, é o “Public token” no painel do criador, em “Developers”, “API keys”. No CraftingStore, é o token de um dos seus servidores, em “Servers” no painel dele.",
          "Clique em “Carregar pacotes”. A lista mostra nome, preço, descrição e imagem de cada pacote, agrupados por categoria, junto com o que o quickshop não consegue copiar.",
          "Marque os pacotes que quiser e clique em “Importar”. Pacotes com o mesmo nome de um produto que já está na loja começam desmarcados.",
          "A página seguinte mostra o que cada produto ainda precisa. Abra cada um, adicione os comandos, confira o preço e ligue “Mostrar na loja”.",
        ],
      },
      { type: "heading", text: "O que é copiado" },
      {
        type: "table",
        columns: ["Na loja antiga", "No quickshop"],
        rows: [
          ["Nome do pacote", `Nome do produto, até ${PRODUCT_LIMITS.name} caracteres.`],
          ["Preço", "O mesmo número. Ele não é convertido quando a loja antiga usava outra moeda, então confira."],
          ["Descrição", `Texto simples, sem formatação (quebras de linha e listas são mantidas), até ${PRODUCT_LIMITS.description} caracteres.`],
          ["Imagem", "Copiada para o quickshop quando o Tebex ou o CraftingStore a hospeda e ela é PNG, JPG, WEBP ou GIF de até 2 MB."],
          [
            "Categoria",
            "Um modo de servidor com o mesmo nome (até 40 caracteres) e sem endereço interno, então qualquer servidor pode entregá-lo. Uma subcategoria vira o modo “Categoria / Subcategoria”, e um modo existente com o mesmo nome é reutilizado. Uma loja pode ter até 30 modos; os produtos além desse limite entram sem modo. Desligue esta opção para importar sem modos.",
          ],
          ["Quantidade desativada (Tebex)", "Limite por pedido igual a 1."],
        ],
      },
      { type: "heading", text: "O que você preenche à mão" },
      {
        type: "list",
        items: [
          "Comandos. Nem o Tebex nem o CraftingStore expõem os comandos dos pacotes para outros aplicativos, então cada produto chega sem eles. Veja [Comandos e variáveis](#commands); o nome do comprador é {player}.",
          "Assinaturas. O quickshop vende compras únicas, então pacotes do Tebex disponíveis só como assinatura não são importados; pacotes vendidos das duas formas chegam como compras únicas.",
          "Pacotes gratuitos, pacotes sem preço e preços fora da faixa da sua loja não são importados. Distribua itens gratuitos com um voucher ou com um cupom de desconto de 100%.",
          "Opções, variáveis, limites por jogador, promoções e descontos não são copiados.",
          "Imagens hospedadas em outro lugar não são copiadas. Envie-as no formulário do produto.",
          "Pacotes de categorias dinâmicas do Tebex, que o Tebex não mostra a outros aplicativos.",
        ],
      },
      {
        type: "note",
        text: `A chave serve apenas para esta importação. O quickshop não a salva nem a registra em log e não altera nada na sua loja antiga. Os produtos importados ficam ocultos até você ligar “Mostrar na loja”, então os jogadores nunca veem um produto sem comandos. Até ${MAX_IMPORT_PACKAGES} pacotes por importação.`,
      },
    ],
  },
  {
    section: "Vendas",
    slug: "commands",
    title: "Comandos e variáveis",
    summary: "O que é executado no servidor quando um pedido é entregue.",
    blocks: [
      {
        type: "p",
        text: `Um produto tem até ${PRODUCT_LIMITS.commands} comandos de console. Eles são executados de cima para baixo no console do servidor, uma vez por unidade comprada: um carrinho com 3 chaves de caixa executa o comando da chave 3 vezes. Omita a barra no início - o editor a destaca e se oferece para removê-la.`,
      },
      { type: "code", text: "lp user {player} parent add vip\nbroadcast &a{player} &7just bought &a{product}&7. Thank you!" },
      { type: "heading", text: "Variáveis" },
      { type: "p", text: "Digite { em um comando ou abra “Variáveis” para inserir uma variável. Abaixo de cada comando, o editor mostra como ele será executado com valores de exemplo." },
      {
        type: "table",
        columns: ["Variável", "É trocada por", "Exemplo"],
        rows: COMMAND_VARIABLES.map((variable) => [`{${variable.name}}`, VARIABLE_DESCRIPTIONS_PT[variable.name] ?? variable.description, variable.example]),
      },
      {
        type: "p",
        text: "{player} é preenchida pelo plugin no seu servidor; {{player}} e %player% também funcionam. As demais são preenchidas pelo quickshop ao registrar o pedido, então funcionam com qualquer versão do plugin. {price} tem duas casas decimais (nenhuma para o JPY). Qualquer outra coisa entre chaves é enviada exatamente como você digitou, e o editor avisa sobre isso.",
      },
      { type: "heading", text: "Modelos" },
      {
        type: "p",
        text: "Os modelos (“Predefinições”) inserem um comando pronto com a parte que você costuma mudar já selecionada, então basta começar a digitar. Eles exigem, no seu servidor, o plugin indicado ao lado. Os nomes são os mesmos do painel.",
      },
      {
        type: "table",
        columns: ["Modelo", "Plugin", "Comando"],
        rows: COMMAND_PRESETS.map((preset) => [preset.label, preset.plugin, preset.command]),
      },
      { type: "heading", text: "Atalhos do editor" },
      {
        type: "list",
        items: [
          "Enter adiciona um novo comando abaixo e divide a linha no cursor. Backspace em um comando vazio o remove.",
          "Alt+seta para cima e Alt+seta para baixo movem o comando; os botões com setas fazem o mesmo.",
          "Colar várias linhas cria um comando por linha.",
          "Ctrl+Enter ou Cmd+Enter salva o produto.",
          "Tabulações e outros caracteres de controle são rejeitados.",
        ],
      },
      { type: "note", text: "Os comandos são copiados para cada pedido no momento em que ele é feito. Editar o produto depois não altera os pedidos que já esperam a entrega." },
    ],
  },
  {
    section: "Vendas",
    slug: "promo-codes",
    title: "Cupons de desconto",
    summary: "Dê descontos com códigos.",
    blocks: [
      { type: "p", text: "Abra “Cupons” na loja. Preencha “Cupom”, “Desconto %” e, se quiser, “Máx. de usos”, e depois crie o cupom. Ele passa a valer na loja na hora." },
      {
        type: "table",
        columns: ["Campo", "Regras"],
        rows: [
          ["“Cupom”", `Até ${MAX_CODE_LENGTH} caracteres, sem espaços, único na loja. É salvo em maiúsculas; os jogadores podem digitá-lo com qualquer combinação de maiúsculas e minúsculas.`],
          ["“Desconto %”", "Um número inteiro de 1 a 100."],
          ["“Máx. de usos”", `Em branco significa sem limite; caso contrário, de 1 a ${MAX_USES}. Um uso é contado quando o pagamento com o cupom começa e volta se esse pagamento expirar sem ser pago.`],
        ],
      },
      {
        type: "p",
        text: "Cada cupom tem o status “Ativo” ou “Esgotado” e uma barra de uso. “Editar” muda o desconto e o limite de usos; excluir o cupom o desativa na hora. Um cupom pode ter data de término; se não tiver, exclua-o quando a promoção acabar.",
      },
      { type: "heading", text: "No pagamento" },
      {
        type: "list",
        items: [
          "Os jogadores digitam o cupom no campo “Cupom de desconto (opcional)” do carrinho. O desconto aparece na página de pagamento do Stripe.",
          "A porcentagem é descontada de cada produto do carrinho, arredondada por unidade. No Pro e no Network, um cupom também pode descontar um valor fixo ou valer só para alguns produtos ou categorias.",
          "Um cupom de 100% torna o pedido gratuito: ele ignora o Stripe, não tem mínimo e vai direto para a entrega.",
          "Nos demais casos, o total depois do desconto ainda precisa atingir o menor pedido pago da sua moeda.",
        ],
      },
      { type: "heading", text: "Cupons com limite de usos" },
      {
        type: "p",
        text: "Quando um jogador inicia o pagamento com um cupom, um uso fica reservado para ele por cerca de 30 minutos, então o cupom nunca é usado mais vezes do que o limite permite. Um pagamento abandonado devolve o uso quando o Stripe o expira. Com um cupom com limite, um comprador, reconhecido pelo endereço de rede, pode iniciar um pagamento com esse cupom a cada meia hora (dois nos cupons com 20 usos ou mais), pago ou não; a tentativa seguinte vê “Você já tem um pagamento aberto com este código. Conclua-o ou tente mais tarde.” Os pagamentos com cupom com limite oferecem apenas métodos confirmados na hora, sem transferências nem boletos que levam alguns dias para compensar.",
      },
      { type: "note", text: "Por isso um cupom de 1 uso pode parecer usado por até meia hora, quando alguém fica na página do Stripe e não paga." },
    ],
  },
  {
    section: "Vendas",
    slug: "vouchers",
    title: "Vouchers",
    summary: "Códigos de uso único que dão um produto de graça.",
    blocks: [
      { type: "p", text: "Um voucher é um código de uso único que dá uma unidade de um produto de graça. É útil em sorteios, em eventos e para ajudar jogadores." },
      {
        type: "steps",
        items: [
          "Abra “Vouchers” na loja. A loja precisa ter pelo menos um produto.",
          "Escolha “Produto” e “Quantos”, até 50 de uma vez, e clique em “Gerar”.",
          "Copie o código, ou todos os códigos novos de uma vez, e distribua. Os códigos têm este formato: VCH-1A2B3C4D5E6F.",
        ],
      },
      {
        type: "p",
        text: "Os jogadores os resgatam na página da sua loja: “Resgatar um voucher”, depois o código e o nome no jogo. Não é preciso pagar. O quickshop registra um pedido gratuito e o plugin o entrega como qualquer outro, executando os comandos do produto uma vez.",
      },
      {
        type: "list",
        items: [
          "Cada código funciona uma vez. A lista mostra “Pronto” ou “Resgatado” e por quem; filtre por “Todos”, “Não resgatado” ou “Resgatado”.",
          "Os vouchers funcionam também para produtos ocultos, então os prêmios podem ficar fora da loja.",
          "Excluir um voucher o desativa na hora. Excluir um produto exclui os vouchers dele.",
          "A loja precisa estar aberta (precisa de um tema) para que os vouchers possam ser resgatados.",
        ],
      },
    ],
  },
  {
    section: "Vendas",
    slug: "storefront",
    title: "A página da sua loja",
    summary: "O que os jogadores veem e fazem na loja.",
    blocks: [
      {
        type: "p",
        text: `Sua loja funciona no endereço /shop/<ID da sua loja>${DOMAINS ? " e também pode funcionar no seu próprio domínio (veja [Domínio próprio](#custom-domain))" : ""}. O layout depende do tema. As seções são o slogan, o endereço do servidor com o número de jogadores, o MOTD, os produtos (com navegação por modos de servidor, se você os usar) e os maiores compradores.`,
      },
      { type: "heading", text: "Comprar" },
      {
        type: "steps",
        items: [
          "O jogador adiciona produtos ao carrinho. O botão + para no limite por pedido do produto.",
          "No carrinho, digita o nome no jogo e, se tiver, o cupom de desconto, e depois clica em “Finalizar compra”.",
          "Paga na página de pagamento do Stripe, no idioma e na moeda da sua loja, pelos [métodos de pagamento](#payment-methods) que o Stripe oferecer.",
          "Ao voltar para a loja, vê “Pedido concluído. Seus itens serão entregues no jogo após a confirmação do pagamento.” O pedido é registrado quando o Stripe confirma o pagamento, mesmo que o jogador feche a aba, e o quickshop envia ao comprador um e-mail de confirmação com o link do comprovante do Stripe (e da fatura, quando “FATURAS PARA COMPRADORES” está ligado).",
          "O plugin entrega a compra no seu servidor, em geral em alguns segundos. Veja [Como funciona a entrega](#delivery).",
        ],
      },
      {
        type: "list",
        items: [
          "O nome precisa ter de 3 a 16 letras, números ou sublinhados - como os nomes do Java Edition. A loja verifica isso antes do pagamento ou do resgate do voucher, no idioma da loja; nomes do Bedrock com espaços ou com ponto no início são recusados.",
          "Enquanto o total do carrinho estiver abaixo do menor pedido pago da sua moeda, a janela de pagamento avisa.",
          "Um pedido pode ter até 20 produtos diferentes e até 64 unidades de cada um.",
          "O carrinho fica salvo no navegador do jogador, então atualizar a página não o esvazia.",
          "Quando você usa modos de servidor, um carrinho pode ter produtos de modos com endereços de servidor diferentes. O pedido é então dividido em uma parte por servidor, e o plugin de cada servidor entrega só a sua parte, então defina serverInternalIp em cada backend.",
          "Pagamentos que levam alguns dias para confirmar, como débito direto, são entregues quando o Stripe os confirma.",
        ],
      },
      { type: "heading", text: "Maiores compradores" },
      {
        type: "p",
        text: "A seção “Maiores compradores” mostra os cinco jogadores que mais gastaram na loja, com as skins e os totais na moeda da loja. Pedidos reembolsados e pedidos pagos em uma moeda que a loja não usa mais não entram na conta. Se a seção aparece ou não depende do tema.",
      },
      { type: "heading", text: "Letras miúdas" },
      {
        type: "p",
        text: "O rodapé de toda loja traz a frase “quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.” (em inglês, no texto exigido pela Mojang) e links para os termos, a política de privacidade e a política de cookies. Ao lado do botão de pagamento, o jogador fica sabendo que está comprando de você, o dono da loja, e que o quickshop processa o pagamento.",
      },
    ],
  },
  ...(DOMAINS ? [CUSTOM_DOMAIN] : []),
  {
    section: "Vendas",
    slug: "themes",
    title: "Temas",
    summary: "Mude a aparência da sua loja.",
    blocks: [
      {
        type: "p",
        text: "Abra “Temas” no menu do painel para navegar pela loja de temas. Busque por nome, autor, descrição ou tag, filtre por “Todos”, “Gratuitos”, “Premium”, “Em uso” ou por uma tag e ordene por “Recomendados”, “Nome de A a Z” ou “Versão mais recente”.",
      },
      {
        type: "p",
        text: "Abra um tema para ver capturas de tela, uma prévia ao vivo e a comparação lado a lado (“Comparar lado a lado”). Em “INSTALAR EM UMA LOJA”, escolha a loja e, se o tema tiver, a paleta de cores, e depois confirme. A loja muda na hora; produtos, pedidos e configurações permanecem como estão.",
      },
      {
        type: "list",
        items: [
          "Instalar o primeiro tema abre a nova loja para os jogadores.",
          "Só o dono da loja pode instalar um tema ou mudar a paleta. Os membros da equipe podem ver a prévia, mas não instalar.",
          `Uma paleta é outro conjunto de cores para o mesmo layout. Um tema tem uma paleta padrão e até ${MAX_PALETTES} adicionais. Você alterna as paletas quando quiser em “Configurações” da loja.`,
          "Um tema marcado como “Aposentado” continua funcionando onde já está instalado, mas depois de trocar por outro não é possível voltar a ele.",
        ],
      },
      { type: "heading", text: "Temas premium" },
      {
        type: "p",
        text: "Os temas marcados como “Premium” na loja de temas, hoje Forge, Nebula, Obsidian, Prism e Realm, estão nos planos Pro e Network da conta do dono da loja, pagos ou concedidos.",
      },
      {
        type: "list",
        items: [
          "Contas Free podem abri-los, ver a prévia ao vivo e compará-los, mas não podem instalá-los.",
          "Nenhum plano permite usar um tema premium como ponto de partida em “Crie o seu próprio”, e um rascunho iniciado a partir de um deles não pode ser enviado.",
          "O Look funciona nos temas premium como em qualquer outro.",
          "Quando o plano pago do dono termina, as lojas dele mantêm o tema premium, mas mostram a aparência padrão até o dono ter Pro ou Network de novo.",
          "O mesmo acontece quando um Pro ou Network concedido termina.",
        ],
      },
      { type: "note", text: "Uma loja cujo tema foi removido pelo autor também continua funcionando com a aparência padrão. Você pode instalar outro tema quando quiser." },
    ],
  },
  {
    section: "Vendas",
    slug: "look",
    title: "Aparência (Look)",
    summary: "Deixe a loja com a sua cara em qualquer tema.",
    blocks: [
      {
        type: "p",
        text: "Abra “Aparência” no menu da loja ou “Personalizar a aparência” em “Configurações” da loja. O Look muda só esta loja, por cima do tema, sem que você precise criar um tema próprio, e funciona com qualquer tema, inclusive os premium, em qualquer plano. Só o dono da loja pode alterá-lo; os membros da equipe o veem apenas para leitura.",
      },
      {
        type: "list",
        items: [
          "“Cores”: as paletas do tema e as suas próprias cores de destaque e de realce. No destaque dá para ver quão legível ele fica sobre o fundo da página.",
          "“Tipografia”: as fontes do texto e dos títulos.",
          "“Cabeçalho”: o estilo do cabeçalho, o cabeçalho fixo e o estilo da seção de boas-vindas.",
          "“Produtos”: o layout, o número de colunas, o estilo dos cartões, o cartão do produto e a etiqueta de preço.",
          "“Navegação e botões”: a navegação por categorias, o estilo e o formato dos botões.",
          "“Seções”: a ordem das seções da loja.",
          "“Rodapé e movimento”: o estilo do rodapé e as animações de entrada.",
        ],
      },
      {
        type: "p",
        text: "A prévia ao lado das configurações é a sua loja de verdade, com os seus produtos, no computador ou no celular. As alterações aparecem ali na hora, e os jogadores só as veem depois de você clicar em “Salvar” (Ctrl+S). “Padrão do tema”, ao lado de uma configuração, restaura o valor do tema; “Redefinir tudo” limpa todas as alterações. Ao sair com alterações não salvas, o painel pergunta se você quer mesmo sair.",
      },
      { type: "note", text: "O seu Look permanece quando você muda de paleta e quando o tema é atualizado. Ele vale para o tema que a loja usa no momento, então, depois de trocar de tema, confira o Look de novo." },
    ],
  },
  {
    section: "Vendas",
    slug: "theme-editor",
    title: "Crie o seu próprio tema",
    summary: "Monte um tema e envie-o para a loja de temas.",
    blocks: [
      {
        type: "p",
        text: "Clique em “Crie o seu próprio” na loja de temas. Só você vê os rascunhos e eles nunca alteram uma loja em funcionamento; você pode ter até 20. Comece com “Em branco” ou com um tema gratuito. Temas premium não podem ser ponto de partida em nenhum plano, e um rascunho iniciado a partir de um deles não pode ser enviado.",
      },
      {
        type: "p",
        text: "O editor agrupa todas as opções: “Detalhes” (nome, slug, descrição, versão, tags), “Cores”, “Paletas”, “Tipografia”, “Layout” (cabeçalho, seção de boas-vindas, layout e colunas dos produtos, ordem das seções), “Componentes” (botões, campos, cartões, cantos arredondados, movimento), “Responsivo” e “CSS próprio”. A prévia ao lado usa produtos de exemplo nas larguras de computador, tablet e celular. As alterações são salvas sozinhas, Ctrl+S / Cmd+S salva na hora, e “Voltar à base” volta ao tema com que o rascunho começou.",
      },
      { type: "heading", text: "Regras do CSS próprio" },
      {
        type: "list",
        items: [
          "Todo seletor começa com .qs-store e usa as classes da própria loja. Sem id, sem * e sem !important.",
          "Não é permitido: url(), @import, @font-face, position fixed ou sticky, content entre aspas e qualquer outra coisa que carregue arquivos.",
          "@media é a única regra @, com no máximo 4 consultas em uma regra. Regras @ não podem ser aninhadas.",
          "Até 64 KB de CSS. Os erros aparecem abaixo do editor junto com o que corrigir.",
        ],
      },
      { type: "heading", text: "Como chegar à loja de temas" },
      {
        type: "p",
        text: "Um rascunho não pode ser instalado diretamente em uma loja. Conecte o GitHub (“Conectar o GitHub”) e depois use “Enviar para revisão”: o quickshop abre um pull request no repositório público quickshop-themes, no seu nome do GitHub. O tema passa por “Enviado”, “Em análise”, “Aprovado” e “Publicado”; uma recusa vem com uma nota e libera o rascunho para edição. Depois de publicado, é um tema gratuito da loja que qualquer pessoa, inclusive você, pode instalar. “Atualizar status” em “Meus envios” verifica o pull request; fechá-lo no GitHub cancela o envio.",
      },
      {
        type: "p",
        text: "Para retirar um tema, exclua-o dos rascunhos ou use “Solicitar exclusão” em “Meus envios”. Um tema publicado some da loja de temas na hora e é removido depois da confirmação de um administrador; as lojas que o usam passam para a aparência padrão.",
      },
    ],
  },

  {
    section: "Plugin",
    slug: "platforms",
    title: "Plataformas compatíveis",
    summary: "Em quais servidores, proxies e versões o plugin funciona.",
    blocks: [
      {
        type: "p",
        text: "Um único arquivo JAR do plugin atende todas as plataformas compatíveis. Ele é compilado para Java 8, então carrega tanto em servidores antigos quanto em novos; só a parte do Velocity exige Java 17. Só o Minecraft Java Edition é compatível.",
      },
      {
        type: "table",
        columns: ["Plataforma", "Versões", "Onde instalar"],
        rows: [
          ["Spigot e Paper e os forks deles", "Minecraft 1.8.8 e mais recentes", "Em cada servidor que entrega pedidos."],
          ["Folia", "1.20.1 e mais recentes", "Em cada servidor que entrega pedidos. O plugin detecta o Folia sozinho e usa os schedulers dele."],
          ["Velocity", "Compilado para a API do Velocity 3.4, Java 17", "Opcional, no proxy, para produtos cujos comandos são comandos do proxy. Os servidores de backend ainda precisam do plugin."],
          ["BungeeCord e Waterfall", "Sem plugin no proxy", "Não no proxy. Instale em cada servidor de backend."],
        ],
      },
      {
        type: "p",
        text: "A loja aceita apenas nomes do Java Edition: de 3 a 16 letras, números ou sublinhados. Nomes com espaços ou com ponto no início, comuns entre jogadores do Bedrock, são recusados.",
      },
      { type: "heading", text: "Redes BungeeCord e Waterfall" },
      {
        type: "steps",
        items: [
          "Deixe o proxy como está. Não existe versão do plugin para BungeeCord nem para Waterfall.",
          "Coloque o mesmo arquivo JAR na pasta plugins de cada servidor de backend que for entregar pedidos, com o mesmo shopId e a mesma chave de API em todos.",
          "Na loja, adicione um modo de servidor para cada backend com o endereço interno dele e defina em cada backend o serverInternalIp com esse endereço.",
          "Atribua um modo a cada produto, para que cada pedido seja executado no backend certo. Veja [Modos de servidor e redes](#server-modes).",
        ],
      },
      {
        type: "note",
        text: "Os comandos sempre são executados no console do servidor de backend. Uma recompensa para todos os servidores da rede exige um comando que funcione a partir do backend, por exemplo um comando do LuckPerms quando o LuckPerms compartilha dados entre os seus backends.",
      },
      { type: "heading", text: "Redes Velocity" },
      {
        type: "p",
        text: "Instale o plugin em cada backend, como acima. Você também pode colocar o mesmo arquivo JAR no proxy Velocity para produtos cujos comandos são comandos do proxy e dar ao proxy um modo próprio. Veja [Instalação do plugin](#install-plugin).",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "install-plugin",
    title: "Instalação do plugin",
    summary: "Conecte o seu servidor ao quickshop.",
    blocks: [
      {
        type: "p",
        text: "O plugin roda no seu servidor, consulta o quickshop com regularidade em busca de pedidos pagos e executa os comandos deles. Um único arquivo JAR funciona no Spigot, no Paper e nos forks deles a partir do Minecraft 1.8.8, no Folia a partir da 1.20.1 e no proxy Velocity (compilado para a API do Velocity 3.4, Java 17). No BungeeCord e no Waterfall, instale-o nos servidores de backend, não no proxy (veja [Plataformas compatíveis](#platforms)). Você o baixa pelo botão “Baixar” na página da loja ou nas versões do plugin no GitHub.",
      },
      {
        type: "steps",
        items: [
          "Coloque o arquivo JAR na pasta plugins do servidor e inicie o servidor uma vez para ele criar plugins/quickshop/config.yml.",
          "Crie uma chave de API: “Criar uma chave para esta loja” na página “Configurações” da loja (vale só para esta loja) ou “Nova chave” na página “Conta” (vale para toda loja que você tem ou ajuda a administrar). Copie-a na hora - ela é mostrada uma única vez.",
          "Copie o ID da loja com o botão “Copiar ID” na mesma página “Configurações”.",
          "Cole os dois no config.yml como shopId e apiKey.",
          "Digite /quickshop reload ou reinicie o servidor.",
          "Digite /quickshop test. A resposta “Connected to the API successfully.” significa que está pronto.",
        ],
      },
      { type: "code", text: "shopId: 'shop_...'\napiKey: '<chave copiada>'" },
      {
        type: "p",
        text: "/quickshop test exige a permissão quickshop.test, que os operadores têm por padrão, e também funciona pelo console. “Couldn't connect. Check your shopId and apiKey.” significa que o quickshop recusou esse par: a chave está errada ou foi excluída, o ID da loja tem um erro de digitação ou a chave pertence a outra loja. A mesma mensagem aparece quando o quickshop responde com um erro, então, se os dois estiverem corretos, tente de novo um pouco depois. Mais de 20 testes por minuto para uma loja geram “quickshop is rate limiting this shop right now.” com o tempo que falta esperar.",
      },
      {
        type: "p",
        text: "“Configurações” e a página “Conta” mostram quando o plugin se conectou ao quickshop pela última vez: “Plugin connected, last seen ...”, “Last contact ...” (há mais de um dia, então o servidor provavelmente está desligado) ou “Nenhum plugin se conectou ainda”. Uma chave marcada como “Nunca usada” nunca chegou ao quickshop.",
      },
      {
        type: "note",
        text: "Mantenha a chave de API em segredo. O quickshop guarda apenas a impressão digital dela, por isso a chave completa só aparece uma vez. Se você a perder, exclua-a na página “Conta” e crie uma nova.",
      },
      { type: "heading", text: "No proxy Velocity" },
      {
        type: "p",
        text: "O mesmo arquivo JAR também funciona no proxy, para produtos cujos comandos são comandos do proxy, por exemplo lpv user {player} parent add vip para o LuckPerms no Velocity. Os servidores de backend continuam entregando os pedidos deles com o JAR na própria pasta plugins.",
      },
      {
        type: "steps",
        items: [
          "Coloque o arquivo JAR na pasta plugins do proxy e inicie o proxy uma vez para ele criar plugins/quickshop/config.yml.",
          "Preencha shopId e apiKey do mesmo jeito. O proxy pode usar a mesma chave dos backends.",
          "Digite /quickshopv reload e depois /quickshopv test.",
        ],
      },
      { type: "p", text: "O proxy executa cada comando no próprio console. Quando os backends também entregam pedidos, dê ao proxy um modo de servidor próprio, veja [Modos de servidor e redes](#server-modes)." },
      {
        type: "note",
        text: "No Folia não é preciso configurar nada a mais: o plugin detecta o Folia sozinho e usa os schedulers de região dele. O Folia executa cada comando de console na região global, então um comando de produto que altera algo em um jogador precisa tratar o Folia por conta própria.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "plugin-config",
    title: "Configuração do plugin",
    summary: "Cada opção do config.yml e cada comando.",
    blocks: [
      {
        type: "p",
        text: "A configuração fica em plugins/quickshop/config.yml. Chaves ausentes ou digitadas errado voltam ao valor padrão na inicialização e após /quickshop reload, que também aplica na hora o novo intervalo de consulta. No Velocity, o plugin nunca sobrescreve o config.yml, então os seus comentários permanecem: uma chave ausente ou inválida é registrada no log na inicialização e após /quickshopv reload, e o plugin usa o valor padrão.",
      },
      {
        type: "table",
        columns: ["Chave", "O que faz", "Padrão"],
        rows: [
          ["shopId", "A loja para a qual este servidor entrega pedidos. Copie-o de “Configurações” da loja.", "vazio"],
          ["apiKey", "A chave de API desta loja. Enquanto um dos dois estiver vazio, o plugin não consulta nada.", "vazio"],
          [
            "serverInternalIp",
            "Só em redes: o endereço interno do modo deste servidor, exatamente como no modo, por exemplo 10.0.0.5:25565, ou proxy no proxy Velocity que entrega pedidos. Em um servidor único, deixe em branco.",
            "vazio",
          ],
          ["checkIntervalSeconds", "Com que frequência consultar pedidos novos, em segundos.", "5, mínimo 3"],
          [
            "deliverToOfflinePlayers",
            "true entrega também quando o comprador está offline; false segura o pedido até o comprador estar online: no Spigot, no Paper e no Folia, neste servidor; no Velocity, em qualquer servidor da rede. Veja [Como funciona a entrega](#delivery).",
            "true",
          ],
          ["broadcastBoughtMessage", "true anuncia a compra para todos, no Velocity para todos os jogadores da rede; false avisa só o comprador e, se ele estiver offline, ninguém.", "true"],
          ["boughtMessage", "As linhas enviadas em uma compra. %player% é o comprador e %item% é o produto. Uma lista vazia não envia nada.", "mensagem de 4 linhas"],
          ["debug", "Mais detalhes no log do servidor.", "false"],
          ["update-check.enabled", "Procura uma versão mais nova do plugin no GitHub. O resultado vai só para o console.", "true"],
          ["update-check.interval-hours", "Horas entre as verificações; 0 verifica só na inicialização.", "24, na faixa de 1 a 720"],
          ["update-check.download", "Além disso, baixa e verifica um arquivo JAR mais novo em plugins/quickshop/updates/. Você o troca à mão.", "false"],
        ],
      },
      { type: "heading", text: "Comandos" },
      {
        type: "table",
        columns: ["Comando", "O que faz", "Permissão"],
        rows: [
          ["/quickshop help", "Lista os comandos. /qs é um alias mais curto de /quickshop.", "nenhuma"],
          ["/quickshop test", "Verifica se shopId e apiKey formam um par válido.", "quickshop.test (operadores)"],
          ["/quickshop reload", "Carrega o config.yml de novo.", "quickshop.reload (operadores)"],
          ["/quickshopv help, test, reload", "Os mesmos comandos no proxy Velocity, para nunca encobrirem /quickshop nos backends. /qsv é um alias mais curto.", "as mesmas permissões"],
        ],
      },
      {
        type: "p",
        text: "quickshop.admin dá as duas permissões. O Velocity não tem operadores, então conceda-as lá com um plugin de permissões, por exemplo o LuckPerms; o console do proxy sempre pode executar esses comandos. O plugin sempre se conecta a https://quickshop.kotelek.dev; não há endereço para configurar. A antiga chave apiBaseUrl é ignorada, e no Spigot, no Paper e no Folia ela ainda é removida da configuração.",
      },
      { type: "heading", text: "Atualizações" },
      {
        type: "p",
        text: "Com update-check.enabled ligado, o plugin pergunta ao GitHub qual é a versão mais recente do plugin quickshop, ignorando as versões de teste, e só escreve no console quando há uma mais nova. Nada muda sozinho.",
      },
      {
        type: "p",
        text: "Com update-check.download: true, o plugin também baixa o novo arquivo JAR para plugins/quickshop/updates/ e o verifica: SHA-256 com a soma de verificação que o GitHub publica para a versão (ignorado quando a versão não a tem), o tamanho e se é mesmo um arquivo de plugin. Ele nunca substitui o JAR em uso. Para atualizar, pare o servidor, troque o arquivo JAR na pasta plugins e inicie o servidor de novo.",
      },
    ],
  },
  {
    section: "Plugin",
    slug: "delivery",
    title: "Como funciona a entrega",
    summary: "O que acontece depois de uma compra.",
    blocks: [
      {
        type: "p",
        text: "Quando o Stripe confirma o pagamento, o quickshop registra o pedido junto com os comandos dele. A cada poucos segundos (checkIntervalSeconds) o plugin consulta os pedidos não entregues, assume cada um deles (o quickshop o marca como entregue na hora, então nenhum outro servidor o pega) e depois executa os comandos dele no console. Um pedido pago costuma chegar ao jogo em alguns segundos.",
      },
      {
        type: "list",
        items: [
          "Servidor desligado no momento da compra: o pedido espera no quickshop e é entregue na próxima vez que o plugin consultar.",
          "Comprador offline: por padrão o pedido é entregue mesmo assim. Veja abaixo “Quando o comprador está offline”.",
          "Cada comando de cada produto é executado uma vez por unidade comprada, em sequência, no máximo 50 comandos por tick do servidor. Um comando que falha vai para o log, e os demais são executados do mesmo jeito.",
          "Depois da compra, o plugin envia boughtMessage a todos ou só ao comprador.",
          "No proxy Velocity, os pedidos são executados um depois do outro no console do proxy, e um comando que leva mais de 30 segundos é registrado no log antes de o próximo começar.",
          "Um pedido cujo nome não é um nome válido do Minecraft nunca é executado e fica sem entregar; ele vai para o log uma vez.",
          "Pedidos reembolsados nunca são entregues. Um pedido com disputa aberta fica retido até o Stripe encerrar a disputa.",
        ],
      },
      { type: "heading", text: "Quando o comprador está offline" },
      {
        type: "list",
        items: [
          "deliverToOfflinePlayers: true, a configuração padrão, executa os comandos mesmo quando o comprador não está online. Um comando que exige o jogador no jogo, por exemplo give, não funciona se ele estiver offline, então use comandos que funcionem para jogadores offline, por exemplo comandos do LuckPerms.",
          "Com false, o plugin verifica isso antes de assumir: o pedido de um comprador offline fica no quickshop como “Aguardando” e é verificado nas consultas seguintes, sendo entregue quando o plugin o encontrar com o comprador online.",
          "No Spigot, no Paper e no Folia, online significa neste servidor; em uma rede, o comprador precisa estar no backend que entrega o pedido. No proxy Velocity, significa em qualquer servidor da rede.",
          "Esta configuração é por servidor, no config.yml dele, e vale para todo pedido que esse servidor entrega. Não dá para defini-la para um produto isolado.",
          "Se o comprador sair entre assumir o pedido e executar os comandos, o pedido espera no diário de entregas do plugin, embora o painel já mostre “Entregue”, e é executado quando ele voltar. Quando 256 desses pedidos lotam o diário, os mais antigos são entregues mesmo assim, com um aviso no console.",
        ],
      },
      { type: "heading", text: "Assumido uma só vez" },
      {
        type: "p",
        text: "Cada pedido assumido tem um token, que o plugin grava em plugins/quickshop/delivery-journal.json antes de consultar. Se a resposta da tomada se perder no caminho, o plugin assume o pedido de novo com o mesmo token. Se o servidor cair no meio de um pedido, o plugin continua a partir do último comando registrado, e o comando em execução na hora da queda não é executado de novo: ele aparece no log do servidor, para você conferir e executar por conta própria. Um pedido cujo diário se perder depois de assumido fica marcado como entregue, mas não é executado, por isso mantenha plugins/quickshop em um disco que sobreviva a uma reinicialização. Outro servidor, ou uma tomada sem token, recebe a resposta de que o pedido já foi entregue. Não edite o diário com o servidor em funcionamento.",
      },
      {
        type: "note",
        text: "O plugin lê os pedidos em páginas de no máximo 50 unidades e 512 KiB. Um pedido grande demais para uma página é listado sem comandos e nunca é assumido: execute os comandos dele por conta própria e depois use “Marcar como entregue” no pedido. Os pedidos depois dele são entregues normalmente.",
      },
      { type: "p", text: "A página do pedido no painel mostra “Entregue” com o horário ou “Não entregue”, o servidor para o qual o pedido é direcionado e os comandos exatos que ele contém." },
    ],
  },
  {
    section: "Plugin",
    slug: "server-modes",
    title: "Modos de servidor e redes",
    summary: "Direcione pedidos em uma rede BungeeCord, Waterfall ou Velocity.",
    blocks: [
      {
        type: "p",
        text: "Tem uma rede com vários servidores de backend - SkyBlock, BedWars e assim por diante - atrás de um BungeeCord, Waterfall ou Velocity? Abra “Modos de servidor” na loja e adicione um modo para cada um: logo, “Nome do modo” e “Endereço interno” desse servidor de backend.",
      },
      {
        type: "steps",
        items: [
          "Adicione um modo por servidor de backend, cada um com o endereço interno dele, por exemplo 10.0.0.5:25565.",
          "Instale o plugin em cada servidor de backend, com o mesmo shopId.",
          "Na configuração de cada servidor, defina serverInternalIp com o endereço desse servidor. Ele precisa ser idêntico ao do modo - o mesmo texto, as mesmas maiúsculas e minúsculas, a mesma porta.",
          "Atribua um “Modo de servidor” a cada produto.",
        ],
      },
      {
        type: "p",
        text: "Cada pedido é direcionado ao endereço do modo dos seus produtos, e um backend só executa os pedidos direcionados a ele. Na loja, os jogadores escolhem um modo e veem os produtos dele; modos sem produtos não são exibidos. Um carrinho pode ter produtos de vários modos; o pedido é então dividido em uma parte por servidor.",
      },
      {
        type: "p",
        text: "Se um modo mudar no meio de um pagamento, o pedido pago pode conter produtos para vários servidores. O quickshop então o divide: cada servidor recebe só os comandos dos seus produtos, como uma entrega separada, e o pedido fica com o status “Entregue” quando todas as partes foram entregues. A página do pedido lista as partes em “ENTREGAS”. Isso funciona com qualquer versão do plugin.",
      },
      { type: "heading", text: "Entrega no proxy Velocity" },
      {
        type: "p",
        text: "No Velocity, o plugin também pode rodar no próprio proxy, para produtos cujos comandos são comandos do proxy, por exemplo lpv user {player} parent add vip. Adicione um modo para o proxy com um endereço interno, por exemplo proxy, defina serverInternalIp: 'proxy' no config.yml do proxy e atribua o modo a cada produto. Sem isso, o proxy pode assumir um pedido destinado a um backend, e um comando como give não existe no console do proxy.",
      },
      {
        type: "p",
        text: "O proxy executa só os pedidos do seu modo e os pedidos sem modo, e considera o comprador online quando ele está em qualquer servidor da rede. Os backends mantêm os modos deles como acima.",
      },
      { type: "heading", text: "Regras que vale conhecer" },
      {
        type: "list",
        items: [
          "Um produto sem modo (“Nenhum modo específico, aparece em Todos”) não tem endereço. Os pedidos dele vão para o backend que os assumir primeiro. Em uma rede, atribua um modo a cada produto, a menos que qualquer servidor possa entregá-lo.",
          "Um backend com serverInternalIp vazio executa todos os pedidos, inclusive os direcionados a outros servidores. Em uma rede, defina-o em cada backend.",
          "Um modo sem endereço interno funciona como se não houvesse modo: qualquer servidor entrega os pedidos dele. Use isso para agrupar produtos na loja sem direcionar pedidos.",
          "Mudar o endereço de um modo move os pedidos que estão esperando nele para o novo endereço, e o painel diz quantos eram. Os pedidos que o plugin já assumiu ficam onde foram executados. Defina também serverInternalIp no servidor com o novo endereço. Se outro modo ainda usar o endereço antigo, só os pedidos feitos apenas com produtos desse modo são movidos.",
          "Excluir um modo move os produtos dele para “Todos”, sem modo.",
          "Até 30 modos por loja, nomes de até 40 caracteres, endereços de até 100.",
        ],
      },
      { type: "note", text: "Um servidor único não precisa de nada disso - deixe “Modos de servidor” e serverInternalIp em branco, e todo pedido será entregue nesse único servidor." },
    ],
  },
  {
    section: "Plugin",
    slug: "player-count",
    title: "Contador de jogadores ao vivo",
    summary: "Mostre quantos jogadores estão online.",
    blocks: [
      {
        type: "p",
        text: "Em “Configurações” da loja, defina “Endereço da rede” - o endereço público em que os jogadores entram (em uma rede, o seu proxy, por exemplo play.seuservidor.com.br). A página da loja passa a mostrar quantos jogadores estão online e um botão “Copiar IP”. Deixe em branco para esconder os dois.",
      },
      {
        type: "p",
        text: "O número vem de um serviço público de status de servidores Minecraft, fica em cache por cerca de um minuto e se atualiza sozinho enquanto a página está aberta. Quando o servidor não pode ser alcançado, o número some e só o endereço aparece.",
      },
      { type: "note", text: "É o endereço público, não o endereço interno de um modo de servidor." },
    ],
  },
  {
    section: "Plugin",
    slug: "api-keys",
    title: "Chaves de API",
    summary: "O que uma chave pode fazer e qual é a API por trás do plugin.",
    blocks: [
      {
        type: "table",
        columns: ["Chave", "Onde", "Vale para"],
        rows: [
          ["Chave da loja", "“Configurações” da loja, “Criar uma chave para esta loja”", "Só esta loja."],
          ["Chave da conta", "“Conta”, “Chaves de API”, “Nova chave”", "Toda loja que você tem ou ajuda a administrar, agora e no futuro."],
        ],
      },
      {
        type: "list",
        items: [
          "Você pode ter até 10 chaves e criar até 10 por hora. Uma chave tem 64 caracteres; o quickshop guarda apenas a impressão digital dela e os 8 primeiros caracteres, por isso ela só aparece completa uma vez.",
          "A página “Conta” lista cada chave com o escopo (“Todas as suas lojas” ou “Somente” e o nome da loja) e a data do último uso. Uma chave excluída ali para de funcionar na hora.",
          "Uma chave só pode listar pedidos não entregues, assumi-los, informar um comando que falhou e testar a conexão. Ela não altera produtos, não faz reembolsos e não vê repasses.",
          "O acesso é verificado a cada requisição: a chave deixa de funcionar para uma loja que você abandonar. As chaves são excluídas junto com a conta, e as chaves da loja, junto com a loja.",
        ],
      },
      { type: "heading", text: "Para as suas próprias ferramentas" },
      { type: "p", text: "O plugin usa quatro endpoints, e você também pode chamá-los. Envie a chave no cabeçalho x-api-key." },
      {
        type: "table",
        columns: ["Endpoint", "O que faz"],
        rows: [
          ["GET /api/plugin/test?shop_id=...", "Verifica a chave e o ID da loja. Responde com o nome da loja."],
          [
            "GET /api/plugin/orders/undelivered?shop_id=...",
            "Pedidos não entregues, não reembolsados e sem disputa, dos mais antigos: id, product, nickname, server e actions (comandos). Opcionais: limit (de 1 a 50), ip (só pedidos para esse endereço ou sem endereço, mais a parte desse servidor nos pedidos de vários servidores) e cursor (next_cursor da página anterior).",
          ],
          [
            "POST /api/plugin/orders/complete",
            "Assume um pedido: JSON { shop_id, order_id, claim_token }. Responde claimed: true, 409 already_delivered, refunded, disputed ou oversized, 404 Order not found ou 503 The order is busy, try again.",
          ],
        ],
      },
      {
        type: "p",
        text: "Um pedido cujos produtos vão para vários servidores é listado como uma entrada por servidor, com o ID <order id>~<part>; você assume cada uma como um pedido comum. Assumir apenas o ID do pedido é recusado com o código 409.",
      },
      {
        type: "p",
        text: "Erros: 400 para shop_id, order_id ou claim_token ausente ou inválido, 401 Missing API key ou Invalid API key, 404 No shop with that id for this key e 429 com o cabeçalho Retry-After (em segundos) quando a loja consulta com frequência demais: 20 testes, 180 listas de pedidos e 300 tomadas por minuto, somados para todos os servidores da loja. O último uso e o último contato só mudam nas requisições que passam pela verificação da chave e do limite.",
      },
      { type: "heading", text: "Relatórios de plugins mais novos" },
      { type: "p", text: "As versões mais novas do plugin podem contar um pouco mais ao quickshop. Tudo isso é opcional: as versões do plugin anteriores à 1.10.0 não enviam nada disso e funcionam sem mudanças. A consulta de pedidos pode incluir estes parâmetros, que o quickshop guarda no máximo uma vez por minuto por servidor e mostra na página “Servidores” da loja. Um valor que ele não consegue ler é descartado, e a consulta responde normalmente." },
      {
        type: "table",
        columns: ["Parâmetro", "Valor"],
        rows: [
          ["players", `Jogadores online, um número inteiro de até ${(100000).toLocaleString("pt-BR")}.`],
          ["max_players", `Vagas de jogadores, um número inteiro de até ${(100000).toLocaleString("pt-BR")}. Quando players for maior, players é descartado.`],
          ["platform", "O software do servidor, por exemplo Paper 1.21.4: até 40 letras, dígitos, espaços e . _ ( ) + / -"],
          ["version", "A versão do plugin: até 32 letras, dígitos e . _ + -"],
        ],
      },
      { type: "p", text: "POST /api/plugin/orders/fail informa que a execução de um pedido falhou: JSON { shop_id, order_id, claim_token, error }, em que order_id pode ser uma entrada <order id>~<part>. Com o token de um pedido ou de uma parte já assumidos, o pedido volta a ficar como não entregue, com o erro, e não é executado de novo até o vendedor tentar a entrega outra vez ou marcá-lo como entregue. Sem token, um pedido ainda não assumido continua pendente, então o plugin tenta de novo numa consulta seguinte. O vendedor vê o erro na página do pedido como “ÚLTIMO ERRO” e no histórico dele. O mesmo erro informado de novo é registrado uma só vez. A resposta é recorded: true ou false, 409 already_delivered, refunded ou disputed, ou 404 Order not found, e são permitidos 120 relatórios por minuto por loja." },
    ],
  },

  {
    section: "Pedidos e dinheiro",
    slug: "orders",
    title: "Pedidos",
    summary: "Acompanhe cada venda do pagamento à entrega.",
    blocks: [
      {
        type: "p",
        text: "Abra “Pedidos” na loja para ver os pedidos dela, dos mais novos aos mais antigos, ou “Últimos pedidos” na página inicial do painel para todas as suas lojas. Carregam-se 100 por vez; “Carregar pedidos mais antigos” no fim da lista busca mais 100. Busque por produto, jogador ou ID do pedido e filtre por estado, dentro dos pedidos carregados. Os blocos contam os pedidos da lista, e “Receita mantida nesta lista” soma os não reembolsados, separadamente para cada moeda.",
      },
      {
        type: "table",
        columns: ["Estado", "Significado"],
        rows: [
          ["“Aguardando”", "Pago, esperando o plugin entregar."],
          ["“Entregue”", "O plugin assumiu o pedido e executa os comandos dele no jogo."],
          ["“Falhou”", "Um comando falhou no servidor. Corrija a causa e depois use “Tentar entrega de novo” ou marque o pedido como entregue."],
          ["“Retido”", "Retido porque o pagamento está em disputa. O plugin não o entrega até o Stripe encerrar a disputa."],
          ["“Reembolsado”", "O dinheiro voltou ao comprador. Não entra nas somas e nunca será entregue."],
        ],
      },
      {
        type: "p",
        text: "A página do pedido mostra o nome no jogo, o e-mail do comprador no Stripe, o total, o horário do pedido e da entrega, o servidor para o qual o pedido é direcionado, o ID do pedido e os comandos de entrega. Pedidos gratuitos de um cupom de 100% ou de um voucher têm total 0 e não têm e-mail.",
      },
      { type: "heading", text: "Marcar como entregue" },
      {
        type: "p",
        text: "O dono da loja pode resolver à mão um pedido que está esperando: quando ele mesmo entregou os itens ou o plugin não consegue entregá-lo (grande demais para o plugin ou um pedido de vários servidores de antes da divisão dos pedidos). “Marcar como entregue” pede confirmação e depois registra o pedido como “Entregue manualmente”, com a data e a pessoa. O plugin nunca o executa depois disso, mesmo que já o tivesse na fila, e o pedido deixa de bloquear a exclusão da loja. Isso não pode ser desfeito, e pedidos reembolsados e pedidos com disputa aberta não podem ser marcados assim.",
      },
      { type: "note", text: "Um pedido que ficou preso em “Aguardando” tem uma seção própria em [Solução de problemas](#troubleshooting)." },
    ],
  },
  {
    section: "Pedidos e dinheiro",
    slug: "refunds-disputes",
    title: "Reembolsos e disputas",
    summary: "Devolva dinheiro e lide com contestações.",
    blocks: [
      {
        type: "p",
        text: "Na página do pedido, “Reembolsar pedido” devolve ao comprador o valor inteiro a partir da sua conta Stripe, e o quickshop devolve a você a taxa dele sobre esse valor. Isso não pode ser desfeito. Um pedido não entregue nunca mais será entregue; os itens já entregues no jogo não são retirados automaticamente, então remova-os por conta própria, se precisar.",
      },
      {
        type: "list",
        items: [
          "Um reembolso total feito no painel do Stripe também marca o pedido aqui como reembolsado, mas não devolve a taxa da plataforma; reembolse pelo quickshop para recuperar a taxa. Um reembolso parcial feito no Stripe deixa o pedido como está.",
          "Depois de um reembolso total, o comprador recebe um e-mail avisando que o dinheiro está voltando. Quando o pagamento tem fatura, cada reembolso recebe uma nota de crédito, inclusive o parcial e o feito no painel do Stripe, e o e-mail aponta para ela.",
          "Pedidos gratuitos não têm pagamento, então não há o que reembolsar.",
          "Se o Stripe recusar, nada é reembolsado, e a mensagem informa o motivo, por exemplo uma disputa de pagamento ou um saldo do Stripe baixo demais.",
          "Os membros da equipe podem reembolsar pedidos das lojas que ajudam a administrar.",
        ],
      },
      { type: "heading", text: "Disputas" },
      {
        type: "p",
        text: "Quando um comprador contesta o pagamento no banco dele, o pedido fica com o status “Em disputa” e, se ainda não tiver sido entregue, é retido para que nada seja entregue enquanto o dinheiro está em disputa. Responda no painel do Stripe antes do prazo do Stripe. Ganhar ou encerrar como consulta libera o pedido retido e o entrega; perder faz o pedido contar como reembolsado. Um pedido já entregue continua entregue nos dois casos.",
      },
      { type: "note", text: "Você é o vendedor de tudo o que a sua loja vende, então reembolsos e contestações ficam por sua conta, na sua própria conta Stripe." },
    ],
  },
  {
    section: "Pedidos e dinheiro",
    slug: "fees-and-payouts",
    title: "Taxas e repasses",
    summary: "Quanto você paga e como recebe o dinheiro.",
    blocks: [
      {
        type: "p",
        text: `Abrir uma loja é de graça. O quickshop cobra de cada venda uma taxa da plataforma que depende do plano do dono da loja: ${FEE} no Free, ${PRO_FEE} no Pro e ${PLANS.NETWORK.feePercent === 0 ? "nenhuma" : NETWORK_FEE} no Network. O Stripe soma a taxa de processamento dele, cobrada do seu saldo no Stripe. A página “Carteira” mostra a taxa que vale para você, inclusive uma taxa individual, se uma tiver sido combinada com você.`,
      },
      {
        type: "p",
        text: "O Stripe cobra a taxa da plataforma no momento da venda, então depois não há nada a pagar. Reembolsar um pedido pelo quickshop devolve a taxa a você. Pedidos gratuitos não têm taxas. Uma vez por mês você recebe um documento com as taxas pagas no mês anterior; veja [Faturas e comprovantes](#invoices).",
      },
      {
        type: "p",
        text: "O Stripe repassa o saldo automaticamente para a sua conta bancária no cronograma habitual dele. Não há pedido de saque nem espera pelo quickshop. “Carteira” mostra o seu ganho em cada moeda depois dos reembolsos e os seus últimos 30 dias.",
      },
      { type: "note", text: "Você é o vendedor de tudo o que a sua loja vende, então impostos, reembolsos e contestações ficam por sua conta e no seu painel do Stripe." },
    ],
  },
  {
    section: "Pedidos e dinheiro",
    slug: "invoices",
    title: "Faturas e comprovantes",
    summary: "Que documentos você e os seus compradores recebem.",
    blocks: [
      {
        type: "p",
        text: "Três tipos de pagamento geram documentos: o que os jogadores pagam às suas lojas, em que o vendedor é você, e o que você paga pelo plano e pelas taxas cobradas das suas vendas, em que o vendedor é o quickshop.",
      },
      { type: "heading", text: "Comprovantes para compradores" },
      {
        type: "list",
        items: [
          "Cada pedido pago recebe do quickshop um e-mail de confirmação no endereço que o comprador informou no Stripe: itens, total, ID do pedido e um link para o comprovante do Stripe, que mostra o nome da sua empresa e os dados públicos da sua conta Stripe.",
          "O Stripe também pode enviar o comprovante dele. No painel do Stripe, ligue “Successful payments” e “Refunds” em “Settings”, “Customer emails” e defina a marca e os dados públicos da empresa; é isso que os compradores veem.",
          "Pedidos gratuitos não têm pagamento, então não têm comprovante.",
        ],
      },
      { type: "heading", text: "Faturas para compradores" },
      { type: "p", text: "Desligado por padrão. Ligue “FATURAS PARA COMPRADORES” na página “Carteira”, e o Stripe emite, a partir da sua conta Stripe, uma fatura paga para cada pagamento." },
      {
        type: "list",
        items: [
          "O pagamento passa a pedir um endereço de cobrança e permite comprar como empresa, com razão social e número de IVA, que vão para a fatura.",
          "A fatura usa as suas configurações de fatura no Stripe: numeração e prefixo, rodapé, marca e o seu número fiscal. Defina-as no painel do Stripe, em “Settings”, “Billing”, “Invoices”, antes de ligar isso.",
          "O e-mail de confirmação aponta para o PDF da fatura. O Stripe também envia a fatura por conta própria quando “Successful payments” está ligado.",
          "O Stripe cobra uma taxa por cada fatura emitida assim, do seu saldo no Stripe.",
          "Essa configuração pertence à sua conta Stripe, então vale também para as vendas no quickpay, e funciona para pagamentos iniciados um minuto depois da mudança.",
          "Quando está desligado, o comprador que precisa de uma fatura pede a você, e você a emite no seu programa de contabilidade ou no painel do Stripe. O pedido mostra o e-mail dele.",
        ],
      },
      { type: "heading", text: "Reembolsos e notas de crédito" },
      {
        type: "p",
        text: "Um reembolso total envia ao comprador um e-mail avisando que o dinheiro está voltando, com o comprovante do Stripe. Quando o pagamento tem fatura, o quickshop emite na sua conta Stripe uma nota de crédito para cada reembolso, inclusive os feitos no painel do Stripe, e o e-mail do reembolso aponta para ela. Reembolsos parciais recebem uma nota de crédito pelo valor reembolsado, sem e-mail. Uma nota de crédito que não pôde ser emitida vai para o log e pode ser emitida a partir da fatura no painel do Stripe.",
      },
      { type: "heading", text: "Faturas do seu plano" },
      {
        type: "list",
        items: [
          "Cada pagamento do Pro ou do Network recebe uma fatura na moeda escolhida no pagamento: PLN, EUR ou USD. “Conta”, “Faturas” as lista com o PDF e o link para a página da fatura do Stripe, e ainda uma nota de crédito para cada valor reembolsado, inclusive o parcial.",
          "A troca entre Pro e Network é calculada proporcionalmente pelo Stripe, e a fatura mostra isso.",
          "O pagamento pede nome completo e endereço de cobrança. A razão social e o número fiscal são opcionais: como pessoa física você os deixa em branco, e os documentos mostram só o seu nome e endereço. “Dados de cobrança” abre a página de cobrança do Stripe, onde você os altera para os documentos seguintes.",
        ],
      },
      { type: "heading", text: "Documentos das taxas da plataforma" },
      {
        type: "list",
        items: [
          "No segundo dia de cada mês, todo vendedor que pagou taxas no mês anterior recebe um documento que as lista separadamente para cada aplicativo, quickshop e quickpay, e para cada moeda.",
          "As taxas já foram cobradas de cada venda, então o documento é emitido como pago. Não há nada a pagar.",
          "Um documento do Stripe cobre uma moeda, então, se você vende em várias moedas, recebe um documento por moeda.",
          "Eles aparecem em “Faturas” na página “Conta”, abaixo das faturas do plano, com o PDF.",
        ],
      },
      {
        type: "p",
        text: "As faturas do plano, os documentos das taxas e as notas de crédito deles trazem o nome e o endereço do emissor e a informação de que o emissor é isento de IVA com base no art. 113 ust. 1 da lei polonesa do IVA (ustawa o VAT), então não mostram IVA e ele não é cobrado.",
      },
      {
        type: "note",
        text: "Você é o vendedor nas suas lojas, então o IVA e outros impostos sobre as suas vendas ficam por sua conta, e o quickshop não soma imposto aos seus pagamentos. A taxa da plataforma aparece em cada pagamento no painel do Stripe como taxa do aplicativo (application fee).",
      },
    ],
  },
  {
    section: "Pedidos e dinheiro",
    slug: "analytics",
    title: "Vendas e estatísticas",
    summary: "Como ler os gráficos de vendas.",
    blocks: [
      {
        type: "p",
        text: "A página da loja mostra um gráfico de vendas dos últimos 7, 30, 90 ou 365 dias, com a receita, o número de pedidos (inclusive os gratuitos) e a variação dos dois em relação ao mesmo número de dias antes. Pedidos reembolsados são ignorados em todo lugar.",
      },
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Gráficos de vendas", `${ANALYTICS_DAYS.BASIC} dias`, `${ANALYTICS_DAYS.PRO} dias`, `${ANALYTICS_DAYS.NETWORK} dias`],
          ["Períodos", "7d e 30d", "7d, 30d e 90d", "7d, 30d, 90d e 365d"],
          ["Comparação com o período anterior", "7d", "7d e 30d", "7d, 30d e 90d"],
        ],
      },
      {
        type: "p",
        text: "Os blocos abaixo do gráfico - últimas 24 horas, 7 dias, 30 dias e ganho total - não dependem do plano. A página inicial do painel soma as lojas de que você é dono, sem as que foram compartilhadas com você: número de lojas, produtos vendidos (pedidos que não foram reembolsados), ganho e os seus últimos 30 dias. O histórico limita só os gráficos; nenhum plano exclui pedidos.",
      },
    ],
  },
  {
    section: "Pedidos e dinheiro",
    slug: "payment-methods",
    title: "Métodos de pagamento",
    summary: "Que métodos de pagamento os compradores veem e como adicionar mais.",
    blocks: [
      {
        type: "p",
        text: "O pagamento acontece na sua própria conta Stripe, e o Stripe escolhe os métodos que mostra a cada comprador: os ligados na sua conta que combinam com o país do comprador, a moeda da loja e o valor. Cartões, Apple Pay e Google Pay funcionam quase em todo lugar. Métodos locais, como BLIK, Przelewy24, iDEAL, Bancontact e EPS, aparecem onde fazem sentido.",
      },
      {
        type: "p",
        text: "A página “Carteira” lista os métodos ativos na sua conta e os que estão ligados, mas ainda esperam o Stripe. “Ativar mais na Stripe” abre o painel do Stripe em “Settings”, “Payment methods”. Alguns métodos exigem dados adicionais seus antes de o Stripe os ativar.",
      },
      {
        type: "table",
        columns: ["Método", "Moeda da loja", "Bom saber"],
        rows: [
          ["Cartões, Apple Pay, Google Pay, Link", "Qualquer", "Apple Pay e Google Pay aparecem em dispositivos e navegadores em que o comprador os configurou."],
          ["BLIK", "PLN", "Compradores na Polônia confirmam o pagamento com um código do aplicativo do banco."],
          ["Przelewy24", "PLN ou EUR", "Transferências bancárias online rápidas na Polônia."],
          ["iDEAL", "EUR", "Pagamentos bancários online nos Países Baixos."],
          ["Bancontact", "EUR", "Pagamentos com cartão e por aplicativo na Bélgica."],
          ["EPS", "EUR", "Pagamentos bancários online na Áustria."],
          [
            "Débito direto SEPA e outros débitos diretos",
            "Depende do método",
            "O pagamento leva alguns dias para compensar. O pedido só é registrado e entregue nesse momento. O pagamento esconde esses métodos quando foi usado um cupom de desconto com limite de usos.",
          ],
        ],
      },
      { type: "heading", text: "Indisponíveis" },
      {
        type: "list",
        items: [
          "PayPal. Pelo Stripe, o PayPal só está disponível para marketplaces que recebem os pagamentos por conta própria. O Stripe não o oferece a plataformas como o quickshop, em que cada vendedor recebe os pagamentos diretamente na própria conta.",
          "paysafecard. O Stripe não é compatível com o paysafecard. Isso exigiria um contrato separado com o paysafecard e um caminho de pagamento fora do Stripe, que o quickshop não tem.",
        ],
      },
      { type: "heading", text: "Reembolsos" },
      {
        type: "p",
        text: "O reembolso volta para o método com que o comprador pagou. Em métodos que não são cartão, o Stripe precisa de saldo disponível suficiente na sua conta, senão o reembolso falha, em vez de esperar. BLIK, Przelewy24, iDEAL, Bancontact e EPS confirmam o pagamento na hora, então a entrega é tão rápida quanto com cartão.",
      },
    ],
  },
  {
    section: "Guia do vendedor",
    slug: "healthy-stripe-account",
    title: "Cuide da sua conta Stripe",
    summary: "Pequenos ajustes que mantêm os repasses fluindo e as disputas raras.",
    blocks: [
      {
        type: "p",
        text: "O Stripe observa com atenção as contas que vendem itens digitais. A maioria dos problemas começa com um comprador que não reconhece o pagamento ou não consegue falar com você. Estes ajustes levam alguns minutos no painel do Stripe e evitam a maior parte deles.",
      },
      {
        type: "list",
        items: [
          "Descrição na fatura do cartão. Em “Settings”, “Business details”, defina um nome que os seus jogadores conheçam, por exemplo o nome do servidor. Os compradores o veem no extrato do banco, e um nome que ninguém reconhece é um motivo comum de disputas.",
          "E-mail de contato e site. Adicione aos dados públicos um e-mail de contato, um número de telefone, se tiver, e o link da loja. O Stripe os mostra nos comprovantes. As diretrizes da Mojang também exigem que os compradores possam falar com você por outro meio que não um chat ou um link de fórum.",
          "Produtos claros. Escreva exatamente o que o pacote dá, em que servidor e por quanto tempo. “VIP de 30 dias no Survival: /hat e nome dourado” é melhor que “VIP”.",
          "Regras de reembolso. Coloque-as na loja e nas regras do servidor e siga-as. Veja [Menores de idade e reembolsos](#minors-and-refunds).",
          "Registro das entregas. Cada pedido guarda o nome do jogador, o e-mail do comprador, o horário da entrega e os comandos executados. Guarde também os logs do servidor. São as suas provas quando um pagamento vira disputa.",
          "Responda ao Stripe. Quando o Stripe pedir documentos ou dados, responda rápido. A página “Carteira” mostra quando o Stripe está esperando algo.",
          "Mantenha as disputas raras. As bandeiras de cartão colocam empresas com muitas disputas em programas de monitoramento. Reembolse um engano honesto antes que o comprador vá ao banco.",
        ],
      },
      { type: "note", text: "A conta Stripe é sua e os termos do Stripe se aplicam diretamente a ela. O quickshop não pode remover uma restrição que o Stripe aplique à conta." },
    ],
  },
  {
    section: "Guia do vendedor",
    slug: "disputes",
    title: "Disputas e chargebacks",
    summary: "O que acontece quando um comprador vai ao banco e como responder.",
    blocks: [
      {
        type: "p",
        text: "Uma disputa, ou chargeback, começa quando um comprador pede ao banco que desfaça um pagamento com cartão. O Stripe retira na hora do seu saldo o valor da disputa e a eventual taxa de disputa e depois avisa você. Aí você aceita a disputa ou envia as provas antes do prazo, em geral de 7 a 21 dias, dependendo da bandeira do cartão. Quem decide é o banco do comprador.",
      },
      {
        type: "p",
        text: "Os compradores em geral podem abrir uma disputa até cerca de 120 dias depois do pagamento. O quickshop marca o pedido como “Em disputa” e, se ainda não tiver sido entregue, o retém até o Stripe encerrar a disputa.",
      },
      { type: "heading", text: "Como responder a uma disputa" },
      {
        type: "steps",
        items: [
          "Abra a disputa no painel do Stripe e anote o motivo e o prazo.",
          "Abra o pedido no quickshop. Anote o nome do jogador, o e-mail do comprador, o horário do pedido e da entrega e os comandos executados.",
          "Adicione provas de que o jogador recebeu a compra: logs do servidor com os comandos, o jogador entrando no servidor depois da compra e usando o que comprou.",
          "Adicione as suas regras de reembolso e as mensagens trocadas com o comprador.",
          "Escreva um resumo curto e objetivo e envie. O Stripe só aceita uma resposta, então inclua tudo de uma vez.",
        ],
      },
      {
        type: "table",
        columns: ["Motivo", "O que ajuda"],
        rows: [
          [
            "Fraude (Fraudulent)",
            "Prova de que quem comprou foi o jogador dono do cartão: o mesmo jogador entrou no servidor antes e depois da compra, usou os itens ou já tinha comprado antes sem problemas. Se o pagamento foi confirmado com 3D Secure, o Stripe inclui isso por você.",
          ],
          ["Produto não recebido (Product not received)", "O horário da entrega e os comandos da página do pedido e os logs do servidor que mostram que os itens chegaram."],
          ["Produto inaceitável (Product unacceptable)", "A descrição do produto no momento da compra e o que o jogador recebeu."],
          ["Pagamento não reconhecido (Unrecognized)", "A sua descrição na fatura, o e-mail de confirmação e os dados do pedido. Muitas vezes o comprador só não reconheceu o nome."],
          ["Duplicado (Duplicate)", "Prova de que cada pagamento foi um pedido separado, ou o reembolso do duplicado."],
          ["Crédito não processado (Credit not processed)", "As suas regras de reembolso e o motivo de este pedido não se qualificar, ou a prova do reembolso."],
        ],
      },
      { type: "heading", text: "Consultas" },
      {
        type: "p",
        text: "Algumas disputas começam com uma consulta, ou seja, um pedido de informações antes do chargeback. Responda sempre. Uma consulta ignorada costuma virar um chargeback que não dá para ganhar.",
      },
      { type: "heading", text: "Quando aceitar" },
      {
        type: "p",
        text: "Se o comprador tem razão ou o valor não vale o seu tempo, aceite a disputa. Uma disputa perdida conta aqui como reembolso, e o pedido retido nunca será entregue depois disso. Um reembolso feito antes de o comprador abrir a disputa evita totalmente a taxa de disputa.",
      },
    ],
  },
  {
    section: "Guia do vendedor",
    slug: "minors-and-refunds",
    title: "Menores de idade e reembolsos",
    summary: "Muitos jogadores têm menos de 18 anos. Prepare-se para isso.",
    blocks: [
      {
        type: "p",
        text: "Muitos jogadores de Minecraft são crianças ou adolescentes, e alguns pagam com o cartão dos pais sem perguntar. Quando os pais veem a cobrança, costumam ligar para o banco, e você recebe uma disputa por fraude difícil de ganhar. Regras claras e um reembolso rápido custam menos que uma disputa perdida.",
      },
      {
        type: "list",
        items: [
          "Escreva as regras de reembolso e mostre-as na loja e nas regras do servidor. Diga quando você reembolsa, por exemplo por um pagamento sem o consentimento do dono do cartão, por um pedido que nunca chegou ou por uma duplicidade.",
          "Diga que jogadores com menos de 18 anos precisam da permissão de um dos pais ou de um responsável antes de comprar.",
          "Quando um dos pais avisar que houve uma compra que ele não autorizou, reembolse o pedido e depois remova os itens no jogo. Um reembolso rápido costuma encerrar a disputa.",
          "Responda rápido aos pedidos de reembolso, por e-mail. As diretrizes da Mojang também exigem que os compradores tenham acesso ao histórico dos pagamentos e das compras deles; a página “Pedidos” encontra todos os pedidos de um jogador pelo nome.",
          "Em alguns países, os consumidores têm direito de desistir de uma compra online, com regras especiais para conteúdo digital entregue na hora. O que vale depende de onde você e os seus compradores estão, então confira a legislação de defesa do consumidor local.",
        ],
      },
      {
        type: "note",
        text: "“Reembolsar pedido” na página do pedido devolve ao comprador o valor inteiro, e o quickshop devolve a você a taxa dele. Isso não pode ser desfeito, e os itens já entregues ficam no jogo, a menos que você os remova.",
      },
    ],
  },
  {
    section: "Guia do vendedor",
    slug: "fraud",
    title: "Fraude, Radar e 3D Secure",
    summary: "Mantenha cartões roubados longe da sua loja.",
    blocks: [
      {
        type: "p",
        text: "Itens digitais entregues em segundos atraem cartões roubados. Uma disputa por fraude custa a você o pagamento, os itens e uma taxa, então vale a pena barrar a fraude cedo.",
      },
      { type: "heading", text: "O que o Stripe faz" },
      {
        type: "list",
        items: [
          "O Radar, o sistema do Stripe de detecção de fraudes, examina os pagamentos com cartão e bloqueia os mais arriscados. Os pagamentos do quickshop acontecem direto na sua conta, então valem as suas próprias configurações e regras do Radar.",
          "O 3D Secure pede ao comprador que confirme o pagamento no banco, em geral no aplicativo do banco. O pagamento o usa quando o banco ou a lei exigem, como a autenticação forte de cliente europeia (SCA), e quando o Radar pede.",
          "Quando um pagamento confirmado com 3D Secure depois entra em disputa por fraude, o prejuízo costuma passar para o banco emissor do cartão. O Stripe não garante isso para nenhum pagamento em particular.",
          "Com o Radar for Fraud Teams, um complemento pago do Stripe, você pode escrever regras próprias, por exemplo exigir 3D Secure acima de certo valor ou bloquear países para os quais você nunca vende.",
        ],
      },
      { type: "heading", text: "Sinais de cartão roubado" },
      {
        type: "list",
        items: [
          "Vários pedidos seguidos para um mesmo jogador, cada um com um cartão ou e-mail diferente.",
          "Um jogador totalmente novo que logo compra os pacotes mais caros.",
          "Muitos pagamentos pequenos, o que pode indicar que alguém está testando cartões.",
          "Um e-mail sem nenhuma relação com o jogador ou um endereço descartável.",
        ],
      },
      { type: "heading", text: "O que fazer" },
      {
        type: "list",
        items: [
          "Reembolse um pagamento que você considera fraude antes que ele vire disputa e remova os itens. Um reembolso custa menos que uma disputa.",
          "Revise no painel do Stripe os pagamentos sinalizados pelo Radar.",
          "Bana os jogadores que continuarem tentando. Um pedido em disputa que ainda não foi entregue fica retido até o Stripe encerrar a disputa.",
        ],
      },
    ],
  },
  {
    section: "Guia do vendedor",
    slug: "minecraft-rules",
    title: "O que servidores de Minecraft podem vender",
    summary: "As diretrizes da Mojang em palavras simples.",
    blocks: [
      {
        type: "p",
        text: "Se você vende qualquer coisa em um servidor de Minecraft, valem para você as Minecraft Usage Guidelines da Mojang, e é a Mojang quem decide se uma forma de ganhar dinheiro está de acordo com elas. Este é um resumo curto. Leia as diretrizes completas em minecraft.net/usage-guidelines, porque elas mudam de tempos em tempos.",
      },
      { type: "heading", text: "Você pode vender" },
      {
        type: "list",
        items: [
          "Acesso ao servidor, pelo mesmo preço para todos e com o mesmo acesso para quem pagar.",
          "Cosméticos, como chapéus, pets, partículas, cores de chat ou etiquetas de nome. Capas não, nem nada que pareça uma capa do Minecraft.",
          "Extras que afetam a jogabilidade, desde que não estraguem o jogo para os outros jogadores nem deem vantagem na competição.",
          "Moeda do jogo, se ela não puder ser sacada, transferida para outros servidores nem trocada por dinheiro de verdade e não se parecer com Minecoins.",
          "Doações, desde que o doador não receba nada que só ele possa usar. Recompensas para o servidor inteiro quando uma meta é atingida não têm problema.",
        ],
      },
      { type: "heading", text: "Você não pode" },
      {
        type: "list",
        items: [
          "Vender vantagem sobre outros jogadores, o chamado pay-to-win: por exemplo armas, armaduras ou kits de PvP mais fortes, ou progresso que os outros não alcançam sem pagar.",
          "Vender capas nem nada feito para se parecer com elas.",
          "Vender algo que não seja adequado a todas as faixas etárias. As diretrizes citam jogos de azar como inadequados, então pense bem antes de vender recompensas aleatórias pagas, como chaves de caixa.",
          "Condicionar o acesso ao servidor à posse de outro produto ou serviço.",
          "Fazer a loja parecer oficial ou ligada à Mojang ou à Microsoft.",
        ],
      },
      { type: "heading", text: "O que você precisa mostrar" },
      {
        type: "list",
        items: [
          "Um aviso como “NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT” na loja, no site e nos anúncios. A loja quickshop o mostra no rodapé; coloque-o também nas suas próprias páginas.",
          "Quem administra o servidor e vende os itens e como falar com você sobre as compras. Um link de chat ou de fórum não basta, então informe um e-mail.",
          "Todo o conteúdo e os preços, antes de o jogador entrar no servidor ou se cadastrar.",
          "O histórico de pagamentos e compras de quem pagou você. Os e-mails de confirmação e a sua página “Pedidos” cuidam disso.",
          "Que você é responsável pelos dados e pela privacidade dos seus jogadores.",
        ],
      },
    ],
  },
  {
    section: "Guia do vendedor",
    slug: "taxes",
    title: "Impostos e o papel do vendedor",
    summary: "O vendedor é você. O que isso significa, em linhas gerais.",
    blocks: [
      {
        type: "p",
        text: "O quickshop dá a você uma loja, o pagamento e a entrega, mas o vendedor é você. Os pagamentos acontecem na sua própria conta Stripe, os compradores compram de você, e os impostos sobre as suas vendas ficam por sua conta. O quickshop não soma imposto aos seus pagamentos e não declara nem recolhe nada por você.",
      },
      { type: "heading", text: "Vender como pessoa física" },
      {
        type: "p",
        text: "Muitos donos de servidor começam sem empresa, e o Stripe permite se cadastrar como pessoa física. Em muitos países, porém, vender com regularidade para ter lucro é uma atividade econômica, mesmo quando é pequena. Isso pode significar se registrar, manter registros, pagar imposto de renda sobre os ganhos ou cobrar IVA ou imposto sobre vendas. Em alguns países há valores abaixo dos quais parte dessas obrigações não se aplica, e, para itens digitais, as regras podem depender de onde o comprador mora.",
      },
      {
        type: "list",
        items: [
          "Se vender com regularidade faz de você um empresário onde você mora e se você precisa se registrar.",
          "Como os seus ganhos são tributados e que registros você precisa manter. Os relatórios do Stripe e a sua página “Pedidos” ajudam nisso.",
          "Se você precisa cobrar IVA, GST ou imposto sobre vendas, a partir de que valor e de quais compradores.",
          "Se os compradores precisam receber uma fatura ou um recibo em um formato específico. “FATURAS PARA COMPRADORES” na página “Carteira” faz o Stripe emitir as faturas por você.",
          "Se você tem menos de 18 anos, converse primeiro com um dos seus pais ou com um responsável. Poder ter uma conta Stripe ou exercer uma atividade depende dos termos do Stripe e da lei local.",
        ],
      },
      {
        type: "note",
        text: "Estas são informações gerais, não aconselhamento jurídico nem tributário, e as regras variam de país para país. Antes de começar a vender, pergunte à receita local ou a um contador e guarde a resposta por escrito.",
      },
    ],
  },

  {
    section: "Conta",
    slug: "plans",
    title: "Planos: Free, Pro e Network",
    summary: "Comece de graça e suba de plano quando crescer.",
    blocks: [
      {
        type: "table",
        columns: ["", "Free", "Pro", "Network"],
        rows: [
          ["Preço por mês", "Grátis, para sempre", planPrices("PRO"), planPrices("NETWORK")],
          ["Taxa da plataforma sobre as vendas", planFee("BASIC"), planFee("PRO"), planFee("NETWORK")],
          ["Taxas de processamento do Stripe", "Pagas ao Stripe", "Pagas ao Stripe", "Pagas ao Stripe"],
          ["Suas lojas", ...planCount("shops", "Sem limite")],
          ["Servidores por loja", ...planCount("serversPerShop", "Sem limite")],
          ["Produtos visíveis por loja", ...planCount("activeProductsPerShop", "Sem limite")],
          ["Membros da equipe por loja", ...planSeats("Só o dono", "{n}, com funções")],
          ["Gráficos de vendas", `${ANALYTICS_DAYS.BASIC} dias`, `${ANALYTICS_DAYS.PRO} dias`, `${ANALYTICS_DAYS.NETWORK} dias`],
          ["Produtos, pagamento, entrega pelo plugin, vouchers e cupons de desconto", "Sim", "Sim", "Sim"],
          ["Variantes, pacotes e estoque", ...planHas("advancedProducts", "Sim", "Não")],
          ["Promoções e publicações agendadas", ...planHas("scheduledPromotions", "Sim", "Não")],
          ["Cupons de desconto avançados", ...planHas("advancedCoupons", "Sim", "Não")],
          ["Temas premium", ...planHas("premiumThemes", "Sim", "Não")],
          ...(DOMAINS ? [["Domínio próprio", DOMAINS_ON_BASIC ? "Sim" : "Não", "Sim", "Sim"]] : []),
          ["Widgets da loja e aparência avançada", ...planHas("advancedAppearance", "Sim", "Não")],
          ["Ocultar “Powered by quickshop”", ...planHas("branding", "Sim", "Não")],
          ["Relatórios avançados, exportações CSV e backup da loja", ...planHas("exports", "Sim", "Não")],
          ["CSS próprio", ...planHas("customCss", "Sim", "Não")],
          ["Funções da equipe", ...planHas("advancedRoles", "Sim", "Não")],
          ["API REST somente leitura", ...planHas("apiAccess", "Sim", "Não")],
          ["Visão geral de todas as lojas e servidores", ...planHas("networkManagement", "Sim", "Não")],
          ["Suporte prioritário", ...planHas("prioritySupport", "Sim", "Não")],
        ],
      },
      {
        type: "p",
        text: "Sem limite quer dizer sem limite do plano, dentro do uso justo. Produtos visíveis são os que não estão ocultos, um servidor é um endereço interno nos seus modos de servidor, e os membros da equipe incluem os convites pendentes. As taxas de processamento do Stripe não fazem parte de nenhum plano: o Stripe as desconta do seu próprio saldo no Stripe.",
      },
      { type: "heading", text: "O que cada plano inclui" },
      {
        type: "p",
        text: `Com o Free você abre ${FREE_LIMITS.shops} loja com ${FREE_LIMITS.serversPerShop} servidor e até ${FREE_LIMITS.activeProductsPerShop} produtos visíveis. Você vende ranks, kits e chaves que o plugin entrega, oferece cupons de desconto com porcentagem, limite de usos e data de fim, usa os temas padrão, uma barra de avisos e um widget da comunidade, e vê gráficos de vendas de ${ANALYTICS_DAYS.BASIC} dias. Todo plano tem a página “Servidores” e, em cada pedido, uma linha do tempo da entrega, do pagamento até o servidor que a executou. Só você administra a loja.`,
      },
      {
        type: "p",
        text: `O Pro é para servidores em crescimento: até ${PRO_LIMITS.shops} lojas, ${PRO_LIMITS.serversPerShop} servidores e ${PRO_LIMITS.activeProductsPerShop} produtos visíveis por loja, ${PRO_LIMITS.teamMembers} membros da equipe por loja, gráficos de vendas de ${ANALYTICS_DAYS.PRO} dias e taxa da plataforma de ${PRO_FEE}. Ele adiciona:`,
      },
      {
        type: "list",
        items: [
          "Variantes e pacotes: venda VIP de 30, 90 e 365 dias como opções de um só produto, junte produtos em pacotes e pare de vender no estoque que você definir.",
          "Promoções e publicações agendadas: uma promoção ou um produto novo começa e termina nos horários que você escolher.",
          "Cupons de desconto avançados: um valor fixo de desconto, uma data de início, um carrinho mínimo, cupons só para alguns produtos ou categorias e um limite por jogador.",
          DOMAINS
            ? "Temas premium, um domínio próprio, widgets da loja para uma meta de vendas e compras recentes, e ajustes avançados de aparência."
            : "Temas premium, widgets da loja para uma meta de vendas e compras recentes, e ajustes avançados de aparência.",
          "Relatórios avançados, exportações CSV dos seus pedidos e vendas, e um backup da loja inteira.",
          "Controles de marca, como ocultar “Powered by quickshop” na sua loja.",
        ],
      },
      {
        type: "p",
        text: `O Network é para redes com muitos servidores e equipe: sem taxa da plataforma (${NETWORK_FEE}), sem limite de plano para lojas, servidores ou produtos, ${NETWORK_LIMITS.teamMembers} membros da equipe por loja e gráficos de vendas de ${ANALYTICS_DAYS.NETWORK} dias. Ele inclui tudo do Pro e adiciona:`,
      },
      {
        type: "list",
        items: [
          "Funções da equipe, para que o suporte cuide de pedidos e entregas sem mexer em produtos ou repasses.",
          "Uma API REST somente leitura para as suas próprias ferramentas e painéis.",
          "CSS próprio por cima de qualquer tema.",
          "Uma visão geral de todas as suas lojas e servidores.",
          "Suporte prioritário.",
        ],
      },
      {
        type: "p",
        text: "Um administrador também pode conceder Pro ou Network a uma conta, com data de término ou sem ela. A página “Conta” mostra então o plano como concedido e até quando; você recebe o maior entre o plano pelo qual paga e o concedido, e, quando a concessão termina, volta a valer o plano pelo qual você paga.",
      },
      {
        type: "p",
        text: "Você paga o plano pago em PLN, EUR ou USD. O pagamento sugere a moeda pelo idioma do navegador, e você pode trocá-la; a assinatura e as faturas dela ficam nessa moeda. As taxas de processamento do Stripe valem em todos os planos, e uma taxa individual combinada com você substitui a taxa do plano.",
      },
      {
        type: "p",
        text: "Pagamento, repasses, plugin, modos de servidor, vouchers, MOTD e a página Look funcionam do mesmo jeito em todos os planos. Nenhum plano exclui pedidos; o histórico dos gráficos só limita o que os gráficos mostram.",
      },
      { type: "heading", text: "Mudar de plano" },
      {
        type: "p",
        text: "Abra “Conta” e depois “Ver planos” ou “Gerenciar plano”. Partindo do Free, escolher Pro ou Network abre um pagamento do Stripe que pede o endereço de cobrança; razão social e número fiscal são opcionais. O plano muda quando o pagamento é confirmado e se renova todo mês até você cancelar.",
      },
      {
        type: "p",
        text: "Em um plano pago, “Mudar para Pro” ou “Mudar para Network” abre uma página do Stripe que, antes da confirmação, mostra o valor proporcional ao restante do período de cobrança. A assinatura mantém a moeda dela; para pagar em outra, cancele o plano e comece um novo quando o antigo terminar.",
      },
      { type: "p", text: "“Mudar para Free” abre a página de cobrança do Stripe, onde você cancela o plano. O plano funciona até o fim do período pago, e a página “Conta” mostra até quando." },
      { type: "p", text: "Cada pagamento recebe uma fatura, que aparece em “Faturas” na página “Conta”, com PDF. Veja [Faturas e comprovantes](#invoices)." },
      {
        type: "p",
        text: `Mudar para um plano menor não apaga nada. Lojas, servidores, produtos e membros da equipe acima dos novos limites continuam funcionando; você só não pode adicionar mais enquanto estiver acima de um limite. Ao voltar para o Free, as novas vendas têm taxa de ${FEE}, os gráficos de vendas mais longos ficam bloqueados${DOMAINS && !DOMAINS_ON_BASIC ? ", os domínios próprios deixam de abrir a loja, mas continuam salvos" : ""}, as lojas com tema premium passam para a aparência padrão e o CSS próprio deixa de ser aplicado. As promoções agendadas que você já configurou continuam valendo.`,
      },
      { type: "note", text: "O quickshop e o quickpay compartilham a conta, então um plano vale para os dois." },
    ],
  },
  {
    section: "Conta",
    slug: "api",
    title: "API REST",
    summary: "Leia seus pedidos, produtos e vendas nas suas próprias ferramentas.",
    blocks: [
      { type: "p", text: "O plano Network inclui uma API REST somente leitura para as lojas que você tem. Use-a para alimentar um bot do Discord, uma planilha ou o seu próprio painel. Ela nunca altera nada nas suas lojas." },
      { type: "heading", text: "Chaves de API" },
      { type: "p", text: `Abra “Conta” no painel e encontre “API do Network”. Escolha “Todas as suas lojas” ou uma loja e clique em “Nova chave de API”. A chave começa com qsa_ e só aparece completa uma vez, então copie-a na hora. Você pode ter até ${MAX_API_KEYS} chaves de API, ver quando cada uma foi usada pela última vez e revogar qualquer uma delas.` },
      { type: "note", text: "As chaves de API e as chaves do plugin são separadas. Uma chave do plugin nunca funciona na API REST e uma chave de API nunca funciona no plugin. Trate as chaves de API como senhas." },
      { type: "p", text: "Só o dono de uma loja pode criar uma chave para ela. As lojas que você só ajuda a administrar como membro da equipe não fazem parte da API. A chave verifica o seu plano a cada requisição: se o plano deixar de incluir acesso à API, as requisições são recusadas com 403 e o código plan_feature até você voltar ao Network. Revogar uma chave funciona em qualquer plano." },
      { type: "heading", text: "Fazendo requisições" },
      { type: "p", text: "Envie a chave no cabeçalho Authorization como token Bearer. Toda resposta é JSON." },
      { type: "code", text: "curl -H \"Authorization: Bearer qsa_your_key\" https://quickshop.kotelek.dev/api/v1/shops" },
      {
        type: "table",
        columns: ["Endpoint", "O que retorna"],
        rows: [
          ["GET /api/v1/shops", "As lojas que a chave pode ler, das mais antigas: id, name, currency, created_at."],
          ["GET /api/v1/shops/{id}/orders", `Pedidos, dos mais recentes. limit (de 1 a ${ORDER_PAGE_MAX}, padrão ${ORDER_PAGE_DEFAULT}), cursor (o next_cursor da página anterior) e since (uma data ISO 8601 ou segundos unix; pedidos criados nesse momento ou depois).`],
          ["GET /api/v1/shops/{id}/products", `Todos os produtos, inclusive os ocultos, em ordem estável. limit (de 1 a ${ORDER_PAGE_MAX}, padrão ${ORDER_PAGE_DEFAULT}) e cursor.`],
          ["GET /api/v1/shops/{id}/sales", `Receita e número de pedidos por dia UTC nos últimos days dias, hoje incluído, sem os pedidos reembolsados. days de 1 a ${PLANS.NETWORK.analyticsDays}, padrão 30.`],
        ],
      },
      { type: "p", text: "Pedidos e produtos vêm em páginas no formato { \"data\": [...], \"next_cursor\": \"...\" }. Envie next_cursor de volta como cursor para obter a próxima página; quando ele for null, não há mais páginas. As lojas vêm como { \"data\": [...] } e as vendas como um único objeto { \"data\": {...} }. Os horários são segundos unix, os dias das vendas são datas YYYY-MM-DD e os valores são números simples." },
      {
        type: "list",
        items: [
          "Um pedido tem id, product_id, product, items, nickname, price, discount, currency, delivered, delivered_at, refunded_at, disputed e created_at. Os endereços de e-mail dos compradores nunca fazem parte da API.",
          "Um produto tem id, name, description, icon, price, compare_at_price, currency, hidden, stock, max_per_order, category_id, category, created_at e updated_at.",
          "As vendas têm currency, days, revenue, orders e series, com uma entrada { day, revenue, orders } por dia.",
        ],
      },
      { type: "heading", text: "Erros e limites" },
      { type: "p", text: "Um erro é um JSON com error: true e uma mensagem (message), e a maioria dos erros também traz um código (code)." },
      {
        type: "table",
        columns: ["Status", "Significado"],
        rows: [
          ["400", "Um parâmetro não é válido (código bad_request), por exemplo um valor de cursor, since ou days. A mensagem diz qual."],
          ["401", "A chave está ausente, errada, revogada ou não é uma chave de API (código unauthorized)."],
          ["403", "O seu plano não inclui acesso à API (código plan_feature)."],
          ["404", "Nenhuma loja com esse id para esta chave (código not_found): ela não é sua, ou a chave é de outra loja."],
          ["429", `Requisições demais. Cada chave pode fazer ${API_REQUESTS_PER_MINUTE} requisições por minuto; espere os segundos indicados em Retry-After.`],
        ],
      },
    ],
  },
  {
    section: "Conta",
    slug: "account",
    title: "Sua conta",
    summary: "Login, chaves, exportação de dados e exclusão da conta.",
    blocks: [
      {
        type: "p",
        text: "Você entra pelo Discord; não há senha. A página “Conta” traz o seu plano, as faturas do plano, os documentos das taxas e as notas de crédito em “Faturas”, as chaves de API em “Chaves de API”, “Solicitar seus dados” e “Excluir conta”.",
      },
      { type: "heading", text: "Faturas" },
      {
        type: "p",
        text: "“Faturas” lista os seus documentos mais recentes, até 24 faturas e 24 notas de crédito: as faturas do plano com número, data, total e status (“Paga”, “A pagar”, “Anulada” ou “Não paga”), os documentos mensais em “TAXAS DA PLATAFORMA” e, abaixo, as notas de crédito, cada um com PDF. “Dados de cobrança” abre a página de cobrança do Stripe, onde você altera nome ou razão social, endereço, número fiscal ou e-mail nos documentos seguintes; razão social e número fiscal são opcionais. O botão aparece quando você já tem um perfil de cobrança, ou seja, depois do primeiro pagamento do plano ou do primeiro documento de taxas.",
      },
      { type: "heading", text: "Baixe os seus dados" },
      {
        type: "p",
        text: "“Enviar meus dados por e-mail” envia ao seu e-mail do Discord um arquivo com tudo o que está registrado sobre a sua conta no quickshop e no quickpay - lojas, produtos, pedidos, servidores, páginas, vendas e compras. Você pode pedir isso duas vezes por hora.",
      },
      { type: "heading", text: "Excluir a conta" },
      {
        type: "p",
        text: "O quickshop e o quickpay compartilham a conta, então a exclusão encerra as duas e não pode ser desfeita. A página seguinte lista tudo o que precisa ser resolvido antes e pede que você digite uma frase para confirmar.",
      },
      {
        type: "list",
        items: [
          "Primeiro exclua as suas lojas. Isso apaga os pedidos delas de forma permanente, então baixe os seus dados antes.",
          "Cancele o plano Pro ou Network e espere a assinatura terminar.",
          "As pendências do quickpay, como repasses de servidores do Discord, assinaturas de páginas, disputas abertas e pedidos de saque em andamento, você resolve no quickpay.",
        ],
      },
      {
        type: "p",
        text: "São removidos na hora: o login pelo Discord, todas as sessões, as chaves de API do plugin, as suas participações em lojas de outras pessoas, os convites enviados a você e o seu nome, e-mail, avatar e nome de usuário do Discord. Sem o seu nome e e-mail permanecem: os registros de vendas do quickpay, exigidos pela legislação contábil e pelas regras de chargeback. A conta Stripe em si não é excluída - você a administra no Stripe. Entrar de novo depois cria uma conta nova e vazia.",
      },
    ],
  },
  {
    section: "Conta",
    slug: "legal",
    title: "Termos, privacidade e cookies",
    summary: "Documentos e escolhas que valem para você e para os seus compradores.",
    blocks: [
      {
        type: "p",
        text: "Os Termos de Uso, os Termos para Vendedores, o Acordo de Tratamento de Dados Pessoais, a Política de Privacidade e a Política de Cookies são publicados em polonês e em inglês. Criar uma loja, conectar o Stripe e comprar um plano pedem que você aceite as versões atuais quando elas mudaram.",
      },
      { type: "p", text: "O vendedor é você: os seus compradores compram de você, e o quickshop processa o pagamento na sua conta Stripe. A loja informa isso aos compradores ao lado do botão de pagamento." },
      {
        type: "p",
        text: "O quickshop usa cookies essenciais para manter o login funcionando. A contagem de visitas pelo Vercel Analytics só é ativada depois que você clica em “Aceitar análise”; “Recusar análise” a mantém desligada. Você pode mudar a escolha a qualquer momento com o botão “Cookie settings” na página da Política de Cookies.",
      },
      {
        type: "note",
        text: "O quickshop não é um produto oficial do Minecraft e não é aprovado pela Mojang nem pela Microsoft nem tem ligação com elas. Confira se o que você vende está de acordo com o EULA do Minecraft e com as diretrizes da Mojang sobre uso comercial.",
      },
    ],
  },

  {
    section: "Ajuda",
    slug: "troubleshooting",
    title: "Solução de problemas",
    summary: "Problemas comuns e o que fazer com eles.",
    blocks: [
      { type: "heading", text: "Um pedido está parado em “Aguardando”" },
      {
        type: "list",
        items: [
          "O servidor está ligado e “Configurações” da loja mostra “Plugin conectado”? Se não, confira shopId e apiKey e digite /quickshop test e, no Velocity, /quickshopv test.",
          "Abra a página “Servidores” da loja: ela lista cada servidor cujo plugin faz consultas, quando cada um deu sinal pela última vez e os pedidos que esperam por ele. A página do próprio pedido mostra o histórico de entrega (enviado, entregue, tentado de novo ou marcado à mão), o último erro informado por um plugin mais novo e, quando cabe, “Tentar entrega de novo”.",
          "Em uma rede: o SERVER do pedido é exatamente igual ao serverInternalIp de algum backend, com as mesmas maiúsculas e minúsculas e a mesma porta? Um backend só recebe os pedidos do próprio endereço, então uma diferença deixa o pedido em “Aguardando” sem nenhuma linha no log. Mudar o endereço de um modo move os pedidos que esperam nele, então defina também serverInternalIp com o novo endereço.",
          "deliverToOfflinePlayers está em false e o comprador está offline? O pedido será entregue quando ele entrar no servidor.",
          "O pedido está “Retido”? Um pagamento em disputa espera o Stripe.",
          "Veja o log do servidor. O plugin registra uma vez que pulou um pedido com nome inválido ou grande demais para a API (execute os comandos dele por conta própria e depois “Marcar como entregue”). Os pedidos retidos de compradores offline só vão para o log com debug: true.",
          "A página do pedido diz “ENTREGAR MANUALMENTE”? O pedido cobre vários servidores e foi registrado antes de os pedidos passarem a ser divididos. Execute os comandos dele nos servidores certos e depois “Marcar como entregue”.",
        ],
      },
      { type: "heading", text: "Mensagens que os jogadores veem" },
      { type: "p", text: "Os jogadores veem as mensagens no idioma da loja. Abaixo estão na versão em português do Brasil." },
      {
        type: "table",
        columns: ["Mensagem", "Por quê", "O que fazer"],
        rows: [
          ["Esta loja ainda não está aberta", "A loja ainda não tem um tema.", "Instale um tema nela."],
          ["Esta loja ainda não pode receber pagamentos", "O Stripe não está conectado ou não está pronto.", "Conclua o Stripe na página “Carteira”."],
          ["O valor mínimo do pedido é ...", "O total depois dos cupons de desconto está abaixo do mínimo do Stripe para a moeda.", "Adicione itens. Itens gratuitos funcionam com um cupom de 100% ou um voucher."],
          [
            "Este pedido está abaixo do menor pagamento que esta loja pode aceitar",
            "Convertido para a moeda dos repasses, o total fica abaixo do mínimo dessa moeda.",
            "Adicione itens ou defina os preços da loja na moeda dos repasses.",
          ],
          ["Esta loja está fechada", "Um voucher de uma loja cujo dono excluiu, ou está excluindo, a conta.", "Nada a fazer; a loja não entrega mais itens."],
          ["Não está mais disponível e foi removido do seu carrinho", "Um produto foi ocultado ou excluído depois de a página carregar.", "Nada; o restante ainda pode ser comprado."],
          ["Informe seu nome no jogo: de 3 a 16 letras, números ou sublinhados", "O nome não é um nome do Java Edition.", "Use o nome exato do Minecraft."],
          ["Esse código não é válido / Esse código já foi esgotado", "Um código errado ou sem usos restantes.", "Confira na página “Cupons”."],
          ["Você já tem um pagamento aberto com este código", "Um uso está reservado para um pagamento não concluído.", "Conclua-o ou espere cerca de 30 minutos."],
          ["Esse código de voucher não é válido / Este voucher já foi resgatado", "Um código errado ou já usado.", "Confira na página “Vouchers”."],
          ["Não foi possível iniciar o pagamento", "O Stripe recusou o pagamento.", "Tente de novo ou confira a sua conta Stripe."],
          ["Too many requests (sempre em inglês)", "Tentativas demais em um minuto.", "Espere um minuto."],
        ],
      },
      { type: "heading", text: "Mensagens que você vê" },
      {
        type: "table",
        columns: ["Mensagem", "O que fazer"],
        rows: [
          [
            "“Couldn't connect. Check your shopId and apiKey.” (no jogo)",
            "Copie os dois de novo de “Configurações”. Uma chave excluída, ou uma chave de loja usada em outra loja, também não funciona. Se os dois estiverem corretos, o quickshop respondeu com um erro: tente de novo um pouco depois.",
          ],
          ["“quickshop is rate limiting this shop right now. Try again in ...” (no jogo)", "Mais de 20 testes por minuto para esta loja. Espere o tempo indicado."],
          ["“Nenhum plugin se conectou ainda”", "Nenhum plugin se conectou ainda ao quickshop para esta loja. Confira a configuração, recarregue e depois teste."],
          ["“... includes up to ... stores. ... raises the limit.”", "O limite de lojas do seu plano. Suas lojas continuam funcionando; exclua uma de que você não precisa mais ou mude para um plano maior em “Conta”."],
          ["“Não foi possível carregar a cotação de hoje, então nada foi alterado”", "Salvar uma nova moeda exige a cotação. Tente de novo em alguns minutos."],
          ["“... have an open Stripe dispute / are not delivered yet / are still open”", "A loja ainda não pode ser excluída. Veja [Configurações da loja](#shop-settings)."],
          ["“Este tema vem com os planos Pro e Network”", "Temas premium exigem Pro ou Network na conta do dono da loja."],
          ["“Só o dono da loja pode mudar o tema”", "Peça ao dono que o instale."],
          ["“You can keep at most 10 credentials”", "Exclua uma chave sem uso na página “Conta”."],
        ],
      },
      { type: "p", text: "Nada carrega? A página de status mostra se o quickshop, a API dele e os domínios próprios estão funcionando: https://status.kotelek.dev" },
      { type: "p", text: "Ainda não funciona? Pergunte no Discord do quickshop: https://quickshop.kotelek.dev/discord" },
    ],
  },
];
