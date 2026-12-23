import Link from "next/link";

import StorefrontProducts from "@/components/storefront/StorefrontProducts";
import StorefrontNetwork from "@/components/storefront/StorefrontNetwork";
import { BundleIncludes, ProductBadges, StockNote } from "@/components/storefront/ProductFacts";
import AnnouncementBar from "@/components/storefront/AnnouncementBar";
import { RecentPurchases, StoreGoal } from "@/components/storefront/StorefrontWidgets";
import { PagesStyle, StructuredData } from "@/components/storefront/StorefrontExtras";
import { avatarPath } from "@/lib/mc-avatar";
import { isSoldOut } from "@/lib/storefront-cart";
import { productImage } from "@/lib/product-image";
import { htmlLang, legalLanguage } from "@/lib/locales";
import { storefrontStrings } from "@/lib/storefront-i18n";

const LINK_LABELS = { discord: "Discord", youtube: "YouTube", tiktok: "TikTok", x: "X" };

// The server details the owner chose to show, in the page's own HTML so search engines and players
// read them without running scripts. Owner links open apart from the store and carry no referrer.
function renderServer({ server, t }) {
  const facts = [
    server.address ? { key: "address", label: t("serverAddress"), value: <code className="qs-about-ip">{server.address}</code> } : null,
    server.gameModes.length ? { key: "modes", label: t("gameModes"), value: server.gameModes.join(", ") } : null,
    server.versions ? { key: "versions", label: t("versions"), value: server.versions } : null,
    server.languages.length ? { key: "languages", label: t("languages"), value: server.languages.join(", ") } : null,
  ].filter(Boolean);
  return (
    <section className="qs-section qs-section-about" data-section="about">
      <div className="qs-about">
        <h2>{t("aboutServer")}</h2>
        {server.description ? <p className="qs-about-desc">{server.description}</p> : null}
        {facts.length > 0 && (
          <dl className="qs-about-facts">
            {facts.map((fact) => (
              <div key={fact.key}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {server.links.length > 0 && (
          <ul className="qs-about-links">
            {server.links.map((link) => (
              <li key={link.key}>
                <a className="qs-about-link" href={link.url} target="_blank" rel="noopener noreferrer nofollow ugc">
                  {LINK_LABELS[link.key] ?? t("website")}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// Every product's page, linked in the page's own HTML: the catalog above may show categories first and
// list products only after a click, and a store's product pages should be reachable without scripts.
function renderIndex({ products, t }) {
  const linked = products.filter((product) => product.href);
  if (!linked.length) return null;
  return (
    <nav className="qs-index" aria-label={t("allItems")}>
      <h2 className="qs-index-title">{t("allItems")}</h2>
      <ul>
        {linked.map((product) => (
          <li key={product.id}>
            <a href={product.href}>{product.name}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// A product's own page, laid out like a shop's product page: where it sits in the store, the picture and the
// description on one side, the name, price, options and buy buttons on the other, then the store's other products
// as the same cards the catalog uses. Everything links to the address being served.
function renderDetail({ detail, shop, home, t, buy }) {
  const { product, category, related } = detail;
  const image = productImage(product.icon, { secure: true });
  const bundle = Array.isArray(product.includes) && product.includes.length > 0;
  return (
    <>
      <nav className="qs-crumbs">
        <ol>
          <li>
            <a href={home ?? "/"}>{shop.name}</a>
          </li>
          {category ? <li>{category}</li> : null}
          <li aria-current="page">{product.name}</li>
        </ol>
      </nav>
      <section className="qs-section qs-section-product" data-section="product">
        <article className="qs-detail">
          <div className="qs-detail-media">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt={product.name} />
            ) : (
              <span className="qs-ph" aria-hidden="true">&#9670;</span>
            )}
          </div>
          <div className="qs-detail-body">
            {category ? <p className="qs-detail-category">{category}</p> : null}
            <ProductBadges product={product} t={t} />
            <h1 className="qs-detail-name">{product.name}</h1>
            <p className="qs-detail-price">
              {product.compareAtLabel && !product.fromPrice ? <s className="qs-card-was">{product.compareAtLabel}</s> : null}
              {product.fromPrice ? t("fromPrice", { price: product.priceLabel }) : product.priceLabel}
            </p>
            <StockNote product={product} t={t} />
            {buy}
            <ul className="qs-detail-perks">
              <li>{t("perkDelivery")}</li>
              <li>{t("perkSecure")}</li>
            </ul>
          </div>
          {product.description || bundle ? (
            <div className="qs-detail-info">
              <h2 className="qs-detail-heading">{t("descriptionTitle")}</h2>
              {product.description ? <p className="qs-detail-desc">{product.description}</p> : null}
              <BundleIncludes product={product} t={t} />
            </div>
          ) : null}
        </article>
      </section>
      {related.length > 0 && (
        <section className="qs-section qs-section-related" data-section="related">
          <h2 className="qs-related-title">{t("moreProducts")}</h2>
          <div className="qs-grid qs-related">
            {related.map((item) => {
              const picture = productImage(item.icon, { secure: true });
              return (
                <div key={item.id} className={`qs-card${isSoldOut(item) ? " qs-card-soldout" : ""}`}>
                  <div className="qs-card-media">
                    {picture ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={picture} alt="" loading="lazy" />
                    ) : (
                      <span className="qs-ph" aria-hidden="true">&#9670;</span>
                    )}
                  </div>
                  <div className="qs-card-body">
                    <ProductBadges product={item} t={t} />
                    <p className="qs-card-name">
                      <a className="qs-card-link" href={item.href}>{item.name}</a>
                    </p>
                    <p className="qs-card-price">
                      {item.compareAtLabel && !item.fromPrice ? <s className="qs-card-was">{item.compareAtLabel}</s> : null}
                      {item.fromPrice ? t("fromPrice", { price: item.priceLabel }) : item.priceLabel}
                    </p>
                    <div className="qs-buy">
                      <span className="qs-btn" aria-hidden="true">{t("viewProduct")}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

const DETAIL_HIDDEN = new Set(["products", "topBuyers", "motd"]);

const LEGAL_LINKS = [
  { path: "/terms", label: "terms" },
  { path: "/privacy", label: "privacy" },
  { path: "/cookies", label: "cookies" },
];

export function renderStorefront({
  look,
  shop,
  products,
  categories,
  topBuyers = [],
  players = null,
  motd = null,
  paid = false,
  preview = false,
  siteUrl = null,
  home = null,
  server = null,
  detail = null,
  structuredData = null,
  widgets = null,
}) {
  const { sections, catalog } = look;
  const locale = shop.locale ?? "en";
  const t = storefrontStrings(locale);
  const legalLang = legalLanguage(locale);

  const renderSection = (section) => {
    switch (section) {
      case "info":
        return <p key="info" className="qs-sub">{t("tagline")}</p>;
      case "network":
        return shop.networkIp || widgets?.community ? (
          <StorefrontNetwork
            key="network"
            shopId={shop.id}
            address={widgets?.community?.address ?? shop.networkIp}
            discord={widgets?.community?.discord ?? null}
            ping={Boolean(shop.networkIp)}
            initialOnline={players?.online ?? null}
            preview={preview}
            locale={locale}
          />
        ) : null;
      case "motd":
        return motd;
      case "goal":
        return widgets?.goal ? <StoreGoal key="goal" goal={widgets.goal} locale={locale} /> : null;
      case "recent":
        return widgets?.recent ? <RecentPurchases key="recent" recent={widgets.recent} locale={locale} /> : null;
      case "products":
        return (
          <StorefrontProducts
            key="products"
            initiallyPaid={paid}
            shopId={shop.id}
            products={detail ? [detail.product] : products}
            catalog={detail ? detail.catalog ?? null : null}
            single={Boolean(detail)}
            categories={detail ? [] : categories}
            currency={shop.currency}
            showCategories={detail ? false : sections.showCategories}
            navigation={catalog.navigation}
            showPriceBadge={catalog.showPriceBadge}
            preview={preview}
            locale={locale}
          />
        );
      case "topBuyers":
        return topBuyers.length > 0 ? (
          <div key="topBuyers" className="qs-top">
            <h2>{t("topBuyers")}</h2>
            <div className="qs-top-grid">
              {topBuyers.map((b, i) => (
                <div key={i} className={`qs-top-card qs-rank-${i + 1}`}>
                  <span className="qs-head">
                    {avatarPath(b.nickname) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarPath(b.nickname)} alt="" />
                    ) : null}
                    <span className="qs-rank">{i + 1}</span>
                  </span>
                  <span className="qs-top-name">{b.nickname}</span>
                  <span className="qs-top-amt">{b.total}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null;
      default:
        return null;
    }
  };

  return (
    <div className={look.className} {...look.attributes} data-page={detail ? "product" : "home"} lang={htmlLang(locale)}>
      <style dangerouslySetInnerHTML={{ __html: look.css }} />
      {preview ? null : <PagesStyle />}
      {widgets?.announcement ? <AnnouncementBar shopId={shop.id} announcement={widgets.announcement} locale={locale} preview={preview} /> : null}
      <div className="qs-wrap">
        <header className="qs-header">
          <div className="qs-brand">
            {shop.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="qs-logo" src={shop.logo} alt="" />
            )}
            {detail ? (
              <p className="qs-title">
                <a className="qs-title-link" href={home ?? "/"}>{shop.name}</a>
              </p>
            ) : (
              <h1 className="qs-title">{shop.name}</h1>
            )}
            {sections.hero.map(renderSection)}
          </div>
          {look.heroStyle === "split" && <div className="qs-hero-art" aria-hidden="true" />}
        </header>

        {detail ? renderDetail({ detail, shop, home, t, buy: renderSection("products") }) : null}

        {/* A product page keeps the store's widgets but not its catalog, top buyers or message of the day. */}
        {(detail ? sections.body.filter((section) => !DETAIL_HIDDEN.has(section)) : sections.body).map((section) => {
          const content = renderSection(section);
          if (!content) return null;
          return (
            <section key={section} className={`qs-section qs-section-${section}`} data-section={section}>
              {content}
            </section>
          );
        })}

        {!detail && server ? renderServer({ server, t }) : null}

        {!detail ? renderIndex({ products, t }) : null}
      </div>
      {structuredData ? <StructuredData json={structuredData} /> : null}

      <div className="qs-layer">
        <footer className="qs-footer">
          <span className="qs-footer-brand">{shop.name}</span>
          <span className="qs-footer-credit">
            {/* Pro and Network stores may hide the credit (branding); the brand notice below always stays. */}
            {widgets?.branding?.hideCredit ? null : (
              <>
                {t("poweredBy")} {siteUrl ? <a href={`${siteUrl}/`}>quickshop</a> : <Link href="/">quickshop</Link>} &bull; {t("madeBy")}{" "}
                <a href="https://kotelek.dev" target="_blank" rel="noopener noreferrer">xKotelek</a>
              </>
            )}
            {/* Required by Mojang's brand guidelines; inside the protected credit so themes cannot hide it. */}
            <small style={{ display: "block", marginTop: 6, fontSize: 11, opacity: 0.75 }}>
              quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.
            </small>
          </span>
          <span className="qs-footer-legal">
            {LEGAL_LINKS.map((link) => (
              <a key={link.path} className="qs-footer-legal-link" href={`${siteUrl ?? ""}${link.path}?lang=${legalLang}`} target="_blank" rel="noopener noreferrer">
                {t(link.label)}
              </a>
            ))}
          </span>
        </footer>
        <div className="qs-portal" />
      </div>
    </div>
  );
}
