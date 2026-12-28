import Image from "next/image";
import Link from "next/link";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black";

const QUICKPAY_URL = (process.env.NEXT_PUBLIC_QUICKPAY_URL || "https://quickpay.kotelek.dev").replace(/\/$/, "");

const SUPPORT_URL = "https://discord.gg/HJJtYx3jJT";

const DEFAULT_COPY = {
  tagline: "Webstores for Minecraft servers.",
  status: "Service status",
  product: "Product",
  resources: "Resources",
  legal: "Legal",
  links: {
    store: "Live store",
    themes: "Themes",
    checkout: "Checkout",
    pricing: "Pricing",
    dashboard: "Dashboard",
    docs: "Documentation",
    status: "Status",
    quickpay: "quickpay",
  },
  mojang: "quickshop is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.",
};

// The legal documents exist in Polish and English; other languages read the English text.
const LEGAL = {
  en: [
    ["/terms", "Terms"],
    ["/privacy", "Privacy"],
    ["/seller-terms", "Seller terms"],
    ["/cookies", "Cookies"],
    ["/dpa", "Data processing"],
  ],
  pl: [
    ["/terms", "Regulamin"],
    ["/privacy", "Prywatność"],
    ["/seller-terms", "Warunki dla sprzedawców"],
    ["/cookies", "Cookies"],
    ["/dpa", "Powierzenie danych"],
  ],
};

const columns = (copy, lang) => [
  {
    title: copy.product,
    links: [
      { href: "/#store", label: copy.links.store },
      { href: "/#themes", label: copy.links.themes },
      { href: "/#checkout", label: copy.links.checkout },
      { href: "/#pricing", label: copy.links.pricing },
      { href: "/app", label: copy.links.dashboard },
    ],
  },
  {
    title: copy.resources,
    links: [
      { href: "/docs", label: copy.links.docs },
      { href: "https://status.kotelek.dev", label: copy.links.status, external: true },
      { href: SUPPORT_URL, label: "Discord", external: true },
      { href: QUICKPAY_URL, label: copy.links.quickpay, external: true },
    ],
  },
  {
    title: copy.legal,
    // The documents open in Polish by default, so every link names its language.
    links: (LEGAL[lang] ?? LEGAL.en).map(([href, label]) => ({ href: `${href}?lang=${LEGAL[lang] ? lang : "en"}`, label })),
  },
];

export default function FooterWrapper({ copy = DEFAULT_COPY, lang = "en" } = {}) {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.06] bg-[#050507]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 pb-10 pt-16 md:grid-cols-[1.3fr_2fr]">
        <div>
          <Link href="/" className={`inline-flex items-center gap-2.5 rounded-xl ${focusRing}`}>
            <Image src="/logo.png" width={36} height={36} alt="" />
            <span className="text-lg font-semibold tracking-[-0.02em] text-white">quickshop</span>
          </Link>
          <p className="mt-5 max-w-xs text-sm font-medium leading-relaxed text-white/45">
            {copy.tagline}
          </p>
          <a
            href="https://status.kotelek.dev"
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-white/60 transition-colors hover:border-white/20 hover:text-white ${focusRing}`}
          >
            <span className="qs-ping h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            {copy.status}
          </a>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {columns(copy, lang).map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/35">{column.title}</p>
              <ul className="mt-4 flex flex-col gap-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className={`group inline-flex items-center gap-1.5 rounded text-sm font-medium text-white/55 transition-colors duration-200 hover:text-white [@media(pointer:coarse)]:-my-1.5 [@media(pointer:coarse)]:py-1.5 ${focusRing}`}
                    >
                      <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-px transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]">
                        {link.label}
                      </span>
                      {link.external && <span aria-hidden="true" className="text-[10px] text-white/30">&#8599;</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div aria-hidden="true" className="pointer-events-none mx-auto max-w-6xl select-none overflow-hidden px-6">
        <p className="translate-y-[18%] bg-gradient-to-b from-white/[0.07] to-transparent bg-clip-text text-center text-[22vw] font-semibold leading-none tracking-[-0.06em] text-transparent md:text-[13.5rem]">
          quickshop
        </p>
      </div>

      <div className="relative border-t border-white/[0.06] px-6 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
          <p className="text-xs font-medium text-white/40">
            Copyright &copy; 2024-{year}{" "}
            <Link href="https://kotelek.dev" target="_blank" rel="noopener noreferrer" className={`rounded font-semibold text-purple-300 transition-colors duration-200 hover:text-white ${focusRing}`}>
              xKotelek
            </Link>
          </p>
          <p className="text-xs font-medium text-white/35">{copy.mojang}</p>
        </div>
      </div>
    </footer>
  );
}
