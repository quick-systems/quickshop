// Public legal pages. The drafts used to be served at /legal/preview/<slug>; those links now lead to the published page.
export const LEGAL_SLUGS = ["terms", "privacy", "cookies", "seller-terms", "dpa"];

// Marketing pages that moved. The Polish landing page now sits at the phrase Polish server owners
// search for ("itemshop minecraft").
export const MARKETING_REDIRECTS = Object.freeze([
    { source: "/pl/sklep-serwera-minecraft", destination: "/pl/itemshop-minecraft", permanent: true },
]);

export function legalRedirects() {
    return [
        ...LEGAL_SLUGS.map((slug) => ({ source: `/legal/preview/${slug}`, destination: `/${slug}`, permanent: true })),
        { source: "/legal/preview", destination: "/terms", permanent: true },
        { source: "/legal", destination: "/terms", permanent: true },
    ];
}

/** @type {import('next').NextConfig} */
const nextConfig = {
    devIndicators: false,
    poweredByHeader: false,
    serverExternalPackages: ["@prisma/client", ".prisma/client"],
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'cdn.discordapp.com',
                pathname: '/**',
            },
            // Local uploads in development only: in production the image optimizer must not fetch localhost.
            ...(process.env.NODE_ENV === "production" ? [] : [{ protocol: 'http', hostname: 'localhost', port: '3000', pathname: '/**' }]),
            {
                protocol: 'https',
                hostname: 'quickpay.kotelek.dev',
                pathname: '/**'
            },
            {
                // Theme preview screenshots, shown on the homepage.
                protocol: 'https',
                hostname: 'raw.githubusercontent.com',
                pathname: '/quick-systems/quickshop-themes/**'
            }
        ],
    },
    async redirects() {
        return [...legalRedirects(), ...MARKETING_REDIRECTS];
    },
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "X-Frame-Options", value: "SAMEORIGIN" },
                    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
                    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
                    // No script policy yet (Stripe, themes and custom CSS need a measured one); these three are safe everywhere.
                    { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" },
                ],
            },
        ];
    },
};

export default nextConfig;
