import { SITE_CONFIG } from "@/lib/site-config";
import { hasMoved } from "@/lib/moved-pages";
import { publicRebuiltPages } from "@/lib/sidebar-config";
import { CHAPTER_CATEGORY_MAP, slugify } from "@/components/wiki/hub/topics";

export const revalidate = 3600;

/**
 * llms.txt (llmstxt.org): a curated map of the site for LLMs and AI agents.
 * The client-rendered pages are opaque to non-JS crawlers, so this file and
 * /llms-full.txt are the canonical machine-readable entry points.
 */
export async function GET() {
  const base = SITE_CONFIG.url;
  const chapters = Object.keys(CHAPTER_CATEGORY_MAP)
    .map((title) => `- [${title}](${base}/wiki/learn/${slugify(title)}): curated articles, docs and threads about ${title}`)
    .join("\n");

  // Rebuilt sections that are public (the registry's `status: "v2"`); a `preview` section is not listed.
  const rebuilt = publicRebuiltPages()
    .map(({ section, tab }) => `- [${section.name}, ${tab.label}](${base}${tab.href})`)
    .map((line) => `${line}\n`)
    .join("");

  const body = `# Liquid Terminal

> Free real-time analytics for the Hyperliquid ecosystem: spot & perp markets, vaults, validators, auctions, HyperCore & HyperEVM explorer, and a community-curated educational wiki. No account needed for read access.

Liquid Terminal is an independent, free product built by the Hyperliquid community. Data refreshes in real time from HyperCore and HyperEVM.

## Wiki (educational content)

The wiki is the best-covered part of the site for text content. The full corpus (every approved resource with title, summary, category and URL) is available in one file at [llms-full.txt](${base}/llms-full.txt).

- [Wiki home](${base}/wiki): search, chapters, latest resources
- [All topics](${base}/wiki/topics): index of every chapter and category
- [Read lists](${base}/wiki/readlists): community reading lists with reading order
${chapters}

## Live data sections

These pages are client-rendered dashboards; the numbers below them come from public APIs.

- [Dashboard](${base}/dashboard): the whole ecosystem at a glance, with market, capital and ecosystem scopes
${rebuilt}- [Market overview](${base}/market): every venue on one page: volume, fees, open interest, stablecoins
- [Spot market](${base}/market/spot): HIP-1 tokens, prices, 24h volume, marketcaps. Per-token pages at /market/spot/{TICKER}
- [Perpetuals](${base}/market/perp): funding rates, open interest, volume. Per-market pages at /market/perp/{COIN}
- [Perp DEXs (HIP-3)](${base}/market/perpdex): builder-deployed perp venues, their markets and open interest
- [Prediction markets (HIP-4)](${base}/market/hip4): outcome markets, probabilities, settlements
- [Builder codes](${base}/market/builders): order flow and fees per builder
- [Portfolio margin](${base}/market/portfolio-margin): USDC lent and borrowed, HYPE and BTC collateral, rates since launch and the health of every borrower found
- [Wallet tracker](${base}/market/tracker): wallets, PnL, public lists, top traders
- [Ticker auctions (HIP-1)](${base}/market/spot/auction): live spot ticker auction and full history
- [Deploy auctions (HIP-3)](${base}/market/perp/auction): perp DEX deploy auction and past deployments
- [HYPE](${base}/hype): supply, staking, buybacks, burn and protocol revenue. Chapters: /hype/financials (revenue, income statement), /hype/valuation (multiples), /hype/capital (supply, Assistance Fund, burn, staking), /hype/operations (fee run rate, TVL)
- [Trade explorer](${base}/market/trades): closed round-trip trades with realized PnL
- [HyperEVM](${base}/evm): blocks, transactions and gas on the EVM layer
- [Share studio](${base}/share): post-ready image cards of live Hyperliquid data
- [Vaults](${base}/explorer/vaults): vault TVL, APR and performance. Per-vault pages at /explorer/vaults/{address}
- [Validators](${base}/explorer/validator): staking, stake distribution and validator stats
- [Liquidations](${base}/explorer/liquidations): live liquidation feed and history
- [Priority fees](${base}/explorer/priority-fees): priority gas on fills and leaderboards
- [Explorer](${base}/explorer): HyperCore transactions, blocks, addresses
- [Ecosystem projects](${base}/ecosystem/project): directory of projects building on Hyperliquid, with TVL and fees
- [HIP-4 docs](${base}/hip4/docs): reverse-engineered prediction-markets documentation

## Elysium (Kinetiq L2 testnet on HyperEVM, chain 99801)

- [Overview](${base}/elysium): blocks, transactions, active addresses, bridge and batches
- [Trust](${base}/elysium/trust): validators, challenge period, force inclusion, upgrade keys, bridge beacons and chain parameter changes, read live from the rollup contracts
- [Network](${base}/elysium/network): chain ID, RPC endpoints, gas, ArbOS and rollup contracts, read live
- [Simulator](${base}/elysium/simulate): dry-run a call or a contract deployment on live state, with net balance changes; /elysium/simulate?kind=deploy for deployments, /elysium/simulate?tx={hash} to replay a sent transaction
- [Token checker](${base}/elysium/check?address={token}): owner powers, a simulated transfer test (taxes, blocked sells) and holder spread for any Elysium token
- [Decoder](${base}/elysium/decode): what a contract is, its functions, proxy and admin powers. Per-address pages at /elysium/address/{address}
- [Ecosystem](${base}/elysium/ecosystem), [Launchpads](${base}/elysium/launchpads): every project building on Elysium with its 7-day activity, and every launchpad token with price, volume, holders and bonding progress
- [Contracts](${base}/elysium/contracts), [Tokens](${base}/elysium/tokens), [DEX](${base}/elysium/dex), [Bridge](${base}/elysium/bridge), [Users](${base}/elysium/users), [Economics](${base}/elysium/economics): computed analytics
- [Start here](${base}/elysium/start): Elysium testnet guide for users (network, faucet, first transaction, bridge) and builders (deploy, inspect, verify, Foundry/Hardhat/viem, chain differences)
- [Run a node](${base}/elysium/node): archive snapshots and restore commands
- [Share studio](${base}/elysium/share): Elysium data cards

## Optional

- [Public goods](${base}/ecosystem/publicgoods): open-source projects funded by validator fees
- [Legal](${base}/legal/terms): terms of use
`;

  // The page of today of a section that is public redirects: its line goes, the rebuilt pages are listed above.
  const lines = body.split("\n").filter((line) => {
    const path = line.startsWith(`- [`) ? line.split(`](${base}`)[1]?.split(")")[0] : undefined;
    return !path || !hasMoved(path);
  });

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
