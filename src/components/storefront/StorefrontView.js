import Link from "next/link";

import StorefrontProducts from "@/components/storefront/StorefrontProducts";
import StorefrontNetwork from "@/components/storefront/StorefrontNetwork";
import { avatarPath } from "@/lib/mc-avatar";

const LEGAL_LINKS = [
  { href: "/terms?lang=en", label: "Terms" },
  { href: "/privacy?lang=en", label: "Privacy" },
  { href: "/cookies?lang=en", label: "Cookies" },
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
}) {
  const { sections, catalog } = look;
  const font = typeof look.font === "string" && /^\/fonts\/[a-z0-9-]+\.woff2$/.test(look.font) ? look.font : null;

  const renderSection = (section) => {
    switch (section) {
      case "info":
        return <p key="info" className="qs-sub">Buy instantly - delivered in-game automatically.</p>;
      case "network":
        return shop.networkIp ? (
          <StorefrontNetwork
            key="network"
            shopId={shop.id}
            address={shop.networkIp}
            initialOnline={players?.online ?? null}
            preview={preview}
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
          />
        );
      case "topBuyers":
        return topBuyers.length > 0 ? (
          <div key="topBuyers" className="qs-top">
            <h2>Top buyers</h2>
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
    <div className={look.className} {...look.attributes}>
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
            Powered by <Link href="/">quickshop</Link> &bull; made by{" "}
            <a href="https://kotelek.dev" target="_blank" rel="noopener noreferrer">xKotelek</a>
          </span>
          {legal && (
            <span className="qs-footer-legal">
              {LEGAL_LINKS.map((link) => (
                <a key={link.href} className="qs-footer-legal-link" href={link.href} target="_blank" rel="noopener noreferrer">
                  {link.label}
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
