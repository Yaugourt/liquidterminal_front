/** @type {import('next').NextConfig} */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const withBundleAnalyzer = require('@next/bundle-analyzer')({
    enabled: process.env.ANALYZE === 'true',
});

// The switch of the rebuilt sections (see src/lib/moved-pages.ts): an old address redirects once its section is `v2`.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const movedPages = require('./src/lib/moved-pages.json');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sectionStatus = require('./src/lib/section-status.json');

// The one place of the site that holds this name: old addresses contain it, and Hyperliquid still sends it.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const retiredStablecoin = require('./src/lib/retired-stablecoin.json').name.toLowerCase();

/** The replaced pages whose section is public. */
const openMoves = movedPages.filter((row) => sectionStatus[row.section] === 'v2');

/** A redirect never lands on another one: a destination that has moved is its new page, and then only for the time being. */
const toTodaysPage = (redirect) => {
    const moved = openMoves.find((row) => row.from === redirect.destination);
    return moved ? { ...redirect, destination: moved.to, permanent: false } : redirect;
};

/** The chapters of the HIP-4 documentation whose old address, /hip4/<chapter>, is free for a permanent redirect. */
const HIP4_MOVED_CHAPTERS = 'research|core|fees|reference|info-api|compare|bridge|overview|abi|events|reverts|mechanics|txexamples|storage';

const nextConfig = {
    async redirects() {
        return [
            // One host: www served the whole site in 200 (a second copy for
            // crawlers, and a sitemap whose URLs did not match its host).
            {
                source: '/:path*',
                has: [{ type: 'host', value: 'www.liquidterminal.xyz' }],
                destination: 'https://liquidterminal.xyz/:path*',
                permanent: true,
            },
            // /market has no page of its own but is linked from the landing
            // header/footer and the Cmd+K palette: land on the spot overview.
            // /market is a real page now (the Market hub) — no redirect.
            // /ecosystem has no page of its own; it was the (404) canonical
            // target of the project directory for months, so keep a redirect.
            { source: '/ecosystem', destination: '/ecosystem/project', permanent: true },
            // The HIP-4 documentation moved twice: /docs/hip4, then /hip4, now
            // /hip4/docs. Each old address goes straight to the last one.
            { source: '/docs/hip4', destination: '/hip4/docs', permanent: true },
            { source: '/docs/hip4/home', destination: '/hip4/docs', permanent: true },
            { source: '/docs/hip4/docs', destination: '/hip4/docs/sources', permanent: true },
            { source: `/docs/hip4/:chapter(${HIP4_MOVED_CHAPTERS}|markets)`, destination: '/hip4/docs/:chapter', permanent: true },
            { source: '/hip4/home', destination: '/hip4/docs', permanent: true },
            { source: `/hip4/:chapter(${HIP4_MOVED_CHAPTERS})`, destination: '/hip4/docs/:chapter', permanent: true },
            // The wiki landing IS the introduction chapter now; keep the old
            // deep-link canonical by folding it back onto /wiki.
            { source: '/wiki/learn/introduction', destination: '/wiki', permanent: true },
            // /wiki/learn only ever existed as a path prefix (/wiki/learn/:chapter),
            // so the bare segment 404'd even though it reads like a real page.
            { source: '/wiki/learn', destination: '/wiki', permanent: true },
            // A stablecoin that is no longer issued (2026-12-07): its swap page and its wiki sub-chapter are gone. Old links land on
            // the stablecoins of the spot overview and on the renamed Stablecoins chapter.
            { source: `/${retiredStablecoin}`, destination: '/market/spot', permanent: true },
            { source: `/${retiredStablecoin}/:path*`, destination: '/market/spot', permanent: true },
            { source: `/wiki/learn/stablecoins-${retiredStablecoin}`, destination: '/wiki/learn/stablecoins', permanent: true },
            { source: `/wiki/learn/stablecoins-${retiredStablecoin}/:sub`, destination: '/wiki/learn/stablecoins/:sub', permanent: true },
            { source: `/wiki/learn/stablecoins/${retiredStablecoin}`, destination: '/wiki/learn/stablecoins', permanent: true },
            // The other sections answer at their short address; these three have their Overview one step below.
            { source: '/validators', destination: '/validators/overview', permanent: false },
            { source: '/vaults', destination: '/vaults/overview', permanent: false },
            { source: '/stablecoins', destination: '/stablecoins/overview', permanent: false },
            // Pages replaced by a rebuilt section that is public. Temporary (307) so that closing the section again leaves
            // nothing in the browsers.
            ...openMoves.map((row) => ({ source: row.from, destination: row.to, permanent: false })),
        ].map(toTodaysPage);
    },
    async rewrites() {
        // The rebuilt HYPE Overview is built at /hype/overview and takes over /hype, the address of the section, when it is public.
        return { beforeFiles: sectionStatus.hype === 'v2' ? [{ source: '/hype', destination: '/hype/overview' }] : [] };
    },
    typescript: {
        ignoreBuildErrors: false,
    },
    // ✅ Ne pas ignorer ESLint - on garde la détection des vraies erreurs de code

    // Remove the `X-Powered-By: Next.js` version-disclosure header.
    poweredByHeader: false,

    // 🔒 Security Headers
    async headers() {
        // Staged CSP: enforced structurally (clickjacking / plugins / base), and
        // a script-src/connect-src policy shipped in REPORT-ONLY so it surfaces
        // violations in the console WITHOUT risking the Privy/WalletConnect login
        // flow. Flip this to an enforced `Content-Security-Policy` (ideally
        // nonce + 'strict-dynamic') once a QA pass confirms wallet login, Privy
        // iframe and WalletConnect all pass clean. The escaping in JsonLd.tsx is
        // the primary fix; this is defence-in-depth.
        const reportOnlyCsp = [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "font-src 'self' data:",
            "frame-src 'self' https://auth.privy.io https://verify.walletconnect.com https://verify.walletconnect.org",
            "connect-src 'self' https: wss:",
            "frame-ancestors 'none'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
        ].join('; ');

        return [
            {
                source: '/:path*',
                headers: [
                    {
                        key: 'X-Frame-Options',
                        value: 'DENY',
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff',
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                    {
                        // includeSubDomains added. `preload` is intentionally NOT
                        // set — it is a hard-to-reverse commitment for every
                        // subdomain and should be an explicit ops decision.
                        key: 'Strict-Transport-Security',
                        value: 'max-age=63072000; includeSubDomains',
                    },
                    {
                        // interest-cohort opts out of FLoC. payment/usb left
                        // enabled: hardware wallets (WebUSB) and payment flows.
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
                    },
                    {
                        // Structural CSP only: anti-clickjacking (complements
                        // X-Frame-Options), no plugins, no <base> hijack.
                        key: 'Content-Security-Policy',
                        value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
                    },
                    {
                        // Staged script/connect policy — reports, does not block.
                        key: 'Content-Security-Policy-Report-Only',
                        value: reportOnlyCsp,
                    },
                ],
            },
        ];
    },
    
    experimental: {
        optimizePackageImports: ['recharts', 'lucide-react', 'framer-motion'],
    },

    images: {
        // The optimizer fetches (and, on Vercel, bills) every distinct source URL,
        // so remotePatterns lists only the hosts and path prefixes that next/image
        // really loads. Link previews, favicons, NFT art, token icons and Twitter
        // avatars come from arbitrary or shared CDNs: those components render
        // `unoptimized` and must never be added here.
        remotePatterns: [
            // Our R2 bucket (the only writers are our upload middlewares and the
            // builder-logo seeding script, every key lives under one of these folders):
            // ecosystem project logos/banners, public goods media, builder brand logos.
            ...[
                '/projects/logos/**',
                '/projects/banners/**',
                '/publicgoods/logos/**',
                '/publicgoods/banners/**',
                '/publicgoods/screenshots/**',
                '/builders/logos/**',
            ].map((pathname) => ({
                protocol: 'https',
                hostname: 'pub-097cebbc75d04a3fbd5d0e416820c1a5.r2.dev',
                pathname,
            })),
            // DefiLlama protocol logos (project page peers module).
            {
                protocol: 'https',
                hostname: 'icons.llamao.fi',
                pathname: '/icons/**',
            },
            // localhost is allowed ONLY in dev — in production it would turn the
            // image optimizer into a loopback SSRF / port-probe primitive.
            ...(process.env.NODE_ENV === 'development'
                ? [{ protocol: 'http', hostname: 'localhost', pathname: '/**' }]
                : []),
        ],
        // Off: a `.svg` src is then served as-is (unoptimized) by next/image, and an
        // SVG answer from the optimizer is refused instead of served from our origin.
        // Every SVG we show (builder/project logos on R2) has a `.svg` URL.
        dangerouslyAllowSVG: false,
        contentDispositionType: 'attachment',
        contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    },
};

module.exports = withBundleAnalyzer(nextConfig);
