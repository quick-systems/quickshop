/** @type {import('next').NextConfig} */
const nextConfig = {
    devIndicators: false,
    // Don't advertise the framework/version to attackers.
    poweredByHeader: false,
    // Load Prisma's generated client at runtime instead of bundling it, so a
    // regenerate after a schema change is picked up without a stale copy
    // lingering in the Turbopack bundle.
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
            }
        ],
    },
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    // The dashboard should never be framed - clickjacking a
                    // payments page is a real risk.
                    { key: "X-Frame-Options", value: "SAMEORIGIN" },
                    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
                    // Only sent over HTTPS in production; ignored on http://localhost.
                    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
                ],
            },
        ];
    },
};

export default nextConfig;
