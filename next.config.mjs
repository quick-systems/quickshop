// Public legal pages. The drafts used to be served at /legal/preview/<slug>; those links now lead to the published page.
export const LEGAL_SLUGS = ["terms", "privacy", "cookies", "seller-terms", "dpa"];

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
            {
                protocol: 'http',
                hostname: 'localhost',
                port: '3000',
                pathname: '/**',
            },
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
        return legalRedirects();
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
                ],
            },
        ];
    },
};

export default nextConfig;
