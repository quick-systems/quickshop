import Link from "next/link";

import StorefrontProducts from "@/components/storefront/StorefrontProducts";
import StorefrontNetwork from "@/components/storefront/StorefrontNetwork";
import { avatarPath } from "@/lib/mc-avatar";
import { htmlLang, legalLanguage } from "@/lib/locales";
import { storefrontStrings } from "@/lib/storefront-i18n";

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
  legal = false,
  siteUrl = null,
}) {
  const { sections, catalog } = look;
  const locale = shop.locale ?? "en";
  const t = storefrontStrings(locale);
  const legalLang = legalLanguage(locale);
  const font = typeof look.font === "string" && /^\/fonts\/[a-z0-9-]+\.woff2$/.test(look.font) ? look.font : null;

  const renderSection = (section) => {
    switch (section) {
      case "info":
        return <p key="info" className="qs-sub">{t("tagline")}</p>;
      case "network":
        return shop.networkIp ? (
          <StorefrontNetwork
            key="network"
            shopId={shop.id}
            address={shop.networkIp}
            initialOnline={players?.online ?? null}
            preview={preview}
            locale={locale}
          />
        ) : null;
      case "motd":
        return motd;
      case "products":
        return (
          <StorefrontProducts
            key="products"
            initiallyPaid={paid}
            shopId={shop.id}
            products={products}
            categories={categories}
            currency={shop.currency}
            showCategories={sections.showCategories}
            navigation={catalog.navigation}
            showPriceBadge={catalog.showPriceBadge}
            preview={preview}
            legal={legal}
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
    <div className={look.className} {...look.attributes} lang={htmlLang(locale)}>
      {font && <link rel="preload" href={font} as="font" type="font/woff2" crossOrigin="anonymous" />}
      <style dangerouslySetInnerHTML={{ __html: look.css }} />
      <div className="qs-wrap">
        <header className="qs-header">
          <div className="qs-brand">
            {shop.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="qs-logo" src={shop.logo} alt="" />
            )}
            <h1 className="qs-title">{shop.name}</h1>
            {sections.hero.map(renderSection)}
          </div>
          {look.heroStyle === "split" && <div className="qs-hero-art" aria-hidden="true" />}
        </header>

        {sections.body.map((section) => {
          const content = renderSection(section);
          if (!content) return null;
          return (
            <section key={section} className={`qs-section qs-section-${section}`} data-section={section}>
              {content}
            </section>
          );
        })}
      </div>

      <div className="qs-layer">
        <footer className="qs-footer">
          <span className="qs-footer-brand">{shop.name}</span>
          <span className="qs-footer-credit">
            {t("poweredBy")} {siteUrl ? <a href={`${siteUrl}/`}>quickshop</a> : <Link href="/">quickshop</Link>} &bull; {t("madeBy")}{" "}
            <a href="https://kotelek.dev" target="_blank" rel="noopener noreferrer">xKotelek</a>
            {/* Required by Mojang's brand guidelines; inside the protected credit so themes cannot hide it. */}
            <small style={{ display: "block", marginTop: 6, fontSize: 11, opacity: 0.75 }}>
              Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
            </small>
          </span>
          {legal && (
            <span className="qs-footer-legal">
              {LEGAL_LINKS.map((link) => (
                <a key={link.path} className="qs-footer-legal-link" href={`${siteUrl ?? ""}${link.path}?lang=${legalLang}`} target="_blank" rel="noopener noreferrer">
                  {t(link.label)}
                </a>
              ))}
            </span>
          )}
        </footer>
        <div className="qs-portal" />
      </div>
    </div>
  );
}
