import { ComponentType } from "react";
import {
  Network,
  Wallet,
  Home,
  Sparkles,
  Blocks,
  Fuel,
  Cpu,
  Download,
  Share2,
  Receipt,
  ArrowLeftRight,
  AtSign,
  Coins,
  Gift,
  Percent,
  Server,
  FlaskConical,
  Rocket,
  FileSearch,
  HandCoins,
  ShieldCheck,
  ScanSearch,
  LayoutGrid,
} from "lucide-react";
import {
  AlertsIcon,
  BuilderCodesIcon,
  DatIcon,
  ExplorerIcon,
  Hip3Icon,
  Hip4Icon,
  LearnIcon,
  PerpetualsIcon,
  PortfolioMarginIcon,
  PriorityFeesIcon,
  ProjectsIcon,
  SpotIcon,
  StablecoinsIcon,
  TrackerIcon,
  TradersIcon,
  ValidatorsIcon,
  VaultsIcon,
} from "@/components/navigation/section-icons";
import { networkFromPath, type NetworkId } from "@/lib/networks";
import { currentHref } from "@/lib/moved-pages";
import sectionStatus from "@/lib/section-status.json";

/** One page of a tab bar. */
export interface SectionTab {
  label: string;
  href: string;
  /** Decided but not built yet: the tab bar shows it as disabled text, not as a link. */
  off?: boolean;
  /** The tab lights for its own address only, not for the addresses below it (HIP-4's `/hip4` sits above the other tabs and the documentation). */
  exact?: boolean;
  /**
   * The addresses the tab lights for when they are not only the one it links to: Vaults' `/vaults/user-vaults` lights for
   * the page of one vault under `/vaults`, HIP-4's Markets for the page of one market, Spot's Tokens for the page of one token.
   */
  lights?: string | readonly string[];
}

/** What every tab bar shares: a name, a landing page, an icon and its pages. */
export interface TabGroup {
  id: string;
  name: string;
  /** Where the menu row lands. */
  href: string;
  IconComponent?: ComponentType<{ className?: string }>;
  /** HL CDN token logo instead of an icon component. */
  tokenIcon?: string;
  /** Today's pages of the group; the tab with the longest matching href is the active one. */
  tabs: SectionTab[];
}

/** The 14 sections of the product (decision of 2026-11-27). */
export type SectionId =
  | 'perpetuals'
  | 'hip3'
  | 'spot'
  | 'hip4'
  | 'validators'
  | 'portfolio-margin'
  | 'priority-fees'
  | 'hype'
  | 'dat'
  | 'builder-codes'
  | 'vaults'
  | 'stablecoins'
  | 'traders'
  | 'projects';

/**
 * A section of the product. This registry is the single list that feeds the
 * menu and the section tabs (and later the section header, the tutorial and
 * the Report): never keep a second list of sections elsewhere.
 */
export interface NavSection extends TabGroup {
  id: SectionId;
  /** The decided address of the section, live once the section is rebuilt. */
  v2Href: string;
  /**
   * - `legacy`: only today's pages exist; the menu points at `href`.
   * - `preview`: the rebuilt pages (`v2Tabs`) are built and answer a direct visit, but nothing
   *   points at them: the menu still goes to `href`, the sitemap and llms.txt do not list them,
   *   the pages are noindex, and today's pages keep their compact band.
   * - `v2`: the section is rebuilt and public: the menu goes to `v2Href`, the tab bar is `v2Tabs`,
   *   the pages are indexed and listed in the sitemap and llms.txt.
   * Going public is one word, `preview` to `v2`, in `section-status.json`: the redirects of `moved-pages.json` and our
   * own links follow it.
   */
  status: 'legacy' | 'preview' | 'v2';
  /**
   * The tab bar of the rebuilt section (a tab with `off` is decided but not built). Needed from
   * `preview` on; `tabs` stays what today's pages are.
   */
  v2Tabs?: SectionTab[];
  /** Left out of the menu until the section is public: it has no page of today. */
  hidden?: boolean;
}

/** The status of each section, from the file `next.config.js` reads as well. A section missing there does not compile. */
const STATUS = sectionStatus as Record<SectionId, NavSection['status']>;

/**
 * The 14 sections, in menu order. `tabs` lists the pages each one holds today
 * (the framing document's page map), so a section's pages light its row
 * whatever their URL: /explorer/vaults is in Vaults, /explorer/liquidations in
 * Perpetuals. A section without a page yet (DAT, Stablecoins, Traders) is
 * `hidden` and its `href` is already its decided address.
 */
export const HL_SECTIONS: NavSection[] = [
  {
    id: 'perpetuals', name: 'Perpetuals', href: '/market/perp', v2Href: '/perpetuals', status: STATUS.perpetuals, IconComponent: PerpetualsIcon,
    v2Tabs: [
      { label: 'Overview', href: '/perpetuals' },
      { label: 'Markets', href: '/perpetuals/markets' },
      { label: 'Funding', href: '/perpetuals/funding' },
      { label: 'Open interest', href: '/perpetuals/open-interest' },
      { label: 'Liquidations', href: '/perpetuals/liquidations' },
      { label: 'Order flow', href: '/perpetuals/order-flow' },
      { label: 'Liquidity', href: '/perpetuals/liquidity' },
      { label: 'Positioning', href: '/perpetuals/positioning' },
    ],
    tabs: [
      { label: 'Perps', href: '/market/perp' },
      { label: 'Trades', href: '/market/trades' },
      { label: 'Liquidations', href: '/explorer/liquidations' },
    ],
  },
  {
    id: 'hip3', name: 'HIP-3', href: '/market/perpdex', v2Href: '/hip3', status: STATUS.hip3, IconComponent: Hip3Icon,
    v2Tabs: [
      { label: 'Overview', href: '/hip3' },
      { label: 'DEXs', href: '/hip3/dexs' },
      { label: 'Auctions', href: '/hip3/auctions' },
    ],
    tabs: [
      { label: 'Perp DEXs', href: '/market/perpdex' },
      { label: 'Auctions', href: '/market/perp/auction' },
    ],
  },
  {
    id: 'spot', name: 'Spot', href: '/market/spot', v2Href: '/spot', status: STATUS.spot, IconComponent: SpotIcon,
    v2Tabs: [
      { label: 'Overview', href: '/spot', exact: true },
      { label: 'Markets', href: '/spot/markets' },
      { label: 'Tokens', href: '/spot/tokens', lights: ['/spot/tokens', '/spot/token'] },
      { label: 'Launches', href: '/spot/launches' },
      { label: 'Order flow', href: '/spot/order-flow' },
    ],
    tabs: [
      { label: 'Spot', href: '/market/spot' },
      { label: 'Auctions', href: '/market/spot/auction' },
    ],
  },
  {
    id: 'hip4', name: 'HIP-4', href: '/market/hip4', v2Href: '/hip4', status: STATUS.hip4, IconComponent: Hip4Icon,
    v2Tabs: [
      { label: 'Overview', href: '/hip4', exact: true },
      { label: 'Markets', href: '/hip4/markets', lights: ['/hip4/markets', '/hip4/question', '/hip4/outcome'] },
      { label: 'Deployers', href: '/hip4/deployers' },
      { label: 'Settled', href: '/hip4/settled' },
      { label: 'Activity', href: '/hip4/activity' },
    ],
    tabs: [{ label: 'Outcomes', href: '/market/hip4' }],
  },
  {
    id: 'validators', name: 'Validators', href: '/explorer/validator', v2Href: '/validators/overview', status: STATUS.validators, IconComponent: ValidatorsIcon,
    v2Tabs: [
      { label: 'Overview', href: '/validators/overview' },
      // Lights the page of one validator too: every other address of the section has a tab of its own, which matches longer.
      { label: 'Validators', href: '/validators/set', lights: '/validators' },
      { label: 'Flows', href: '/validators/flows' },
      { label: 'Stakers', href: '/validators/stakers' },
    ],
    tabs: [{ label: 'Validators', href: '/explorer/validator' }],
  },
  {
    id: 'portfolio-margin', name: 'Portfolio margin', href: '/market/portfolio-margin', v2Href: '/portfolio-margin', status: STATUS['portfolio-margin'], IconComponent: PortfolioMarginIcon,
    v2Tabs: [{ label: 'Overview', href: '/portfolio-margin', exact: true }],
    tabs: [{ label: 'Portfolio margin', href: '/market/portfolio-margin' }],
  },
  {
    id: 'priority-fees', name: 'Priority fees', href: '/explorer/priority-fees', v2Href: '/priority-fees', status: STATUS['priority-fees'], IconComponent: PriorityFeesIcon,
    tabs: [{ label: 'Priority fees', href: '/explorer/priority-fees' }],
    v2Tabs: [{ label: 'Overview', href: '/priority-fees' }],
  },
  {
    id: 'hype', name: 'HYPE', href: '/hype', v2Href: '/hype', status: STATUS.hype, tokenIcon: 'HYPE',
    // The Overview answers at /hype/overview while the section is a preview; it takes over /hype at the switch.
    v2Tabs: [
      { label: 'Overview', href: currentHref('/hype/overview'), exact: true },
      { label: 'Supply', href: '/hype/supply' },
      { label: 'Buybacks', href: '/hype/buybacks' },
      { label: 'Revenue', href: '/hype/revenue' },
    ],
    tabs: [
      { label: 'Overview', href: '/hype' },
      { label: 'Financials', href: '/hype/financials' },
      { label: 'Valuation', href: '/hype/valuation' },
      { label: 'Capital', href: '/hype/capital' },
      { label: 'Reserve Yield', href: '/hype/reserve-yield' },
      { label: 'Operations', href: '/hype/operations' },
    ],
  },
  {
    id: 'dat', name: 'DAT', href: '/dat', v2Href: '/dat', status: STATUS.dat, hidden: true, IconComponent: DatIcon,
    v2Tabs: [{ label: 'Overview', href: '/dat' }],
    tabs: [],
  },
  {
    id: 'builder-codes', name: 'Builder codes', href: '/market/builders', v2Href: '/builder-codes', status: STATUS['builder-codes'], IconComponent: BuilderCodesIcon,
    v2Tabs: [
      { label: 'Overview', href: '/builder-codes', exact: true },
      { label: 'Builders', href: '/builder-codes/builders' },
      { label: 'Trends', href: '/builder-codes/trends' },
    ],
    tabs: [
      { label: 'Builders', href: '/market/builders' },
      { label: 'Intelligence', href: '/market/builders/intelligence' },
    ],
  },
  {
    id: 'vaults', name: 'Vaults', href: '/explorer/vaults', v2Href: '/vaults/overview', status: STATUS.vaults, IconComponent: VaultsIcon,
    tabs: [{ label: 'Vaults', href: '/explorer/vaults' }],
    v2Tabs: [
      { label: 'Overview', href: '/vaults/overview' },
      { label: 'HLP', href: '/vaults/hlp' },
      // Lights for `/vaults/vault` too: the page of one vault is reached from this tab.
      { label: 'User vaults', href: '/vaults/user-vaults', lights: '/vaults' },
    ],
  },
  {
    id: 'stablecoins', name: 'Stablecoins', href: '/stablecoins', v2Href: '/stablecoins/overview', status: STATUS.stablecoins, hidden: true, IconComponent: StablecoinsIcon,
    v2Tabs: [
      // Lights the page of one stablecoin too: every other address of the section has a tab of its own, which matches longer.
      { label: 'Overview', href: '/stablecoins/overview', lights: '/stablecoins' },
      { label: 'Supply', href: '/stablecoins/supply' },
      { label: 'Peg', href: '/stablecoins/peg' },
      { label: 'Flows', href: '/stablecoins/flows' },
      { label: 'Reserve yield', href: '/stablecoins/reserve-yield' },
    ],
    tabs: [],
  },
  {
    id: 'traders', name: 'Traders', href: '/traders', v2Href: '/traders', status: STATUS.traders, hidden: true, IconComponent: TradersIcon,
    v2Tabs: [
      { label: 'Overview', href: '/traders', exact: true },
      { label: 'Leaderboard', href: '/traders/leaderboard' },
      { label: 'Activity', href: '/traders/activity' },
      { label: 'Distribution', href: '/traders/distribution' },
      { label: 'Exposure', href: '/traders/exposure' },
    ],
    tabs: [],
  },
  {
    id: 'projects', name: 'Projects', href: '/ecosystem/project', v2Href: '/projects', status: STATUS.projects, IconComponent: ProjectsIcon,
    v2Tabs: [
      { label: 'Overview', href: '/projects', exact: true },
      // Lights for the page of one project too (`/projects/[slug]`): the Overview is exact, the longest match wins.
      { label: 'Directory', href: '/projects/directory', lights: '/projects' },
      { label: 'Public goods', href: '/projects/public-goods' },
    ],
    tabs: [
      { label: 'Projects', href: '/ecosystem/project' },
      { label: 'Public goods', href: '/ecosystem/publicgoods' },
    ],
  },
];

/** The sections the menu shows: every one that already has a page, and a `hidden` one from the day it is public. */
const VISIBLE_SECTIONS: NavSection[] = HL_SECTIONS.filter((section) => !section.hidden || section.status === 'v2');

/**
 * Pages that belong to none of the 14 sections but keep their tab bar until
 * their own rebuild (Dashboard, Explorer and HyperEVM, Learn). They are not
 * sections: no decided address, no status, no Report.
 */
type PageGroupId = 'home' | 'explorer' | 'learn';

const PAGE_GROUPS: Record<PageGroupId, TabGroup & { id: PageGroupId }> = {
  home: {
    id: 'home', name: 'Home', href: '/dashboard', IconComponent: Home,
    tabs: [
      { label: 'Overview', href: '/dashboard' },
      { label: 'Market', href: '/dashboard/market' },
      { label: 'Capital', href: '/dashboard/capital' },
      { label: 'Ecosystem', href: '/dashboard/ecosystem' },
      // The old market hub, kept until the Dashboard is rebuilt: its cards point at the sections.
      { label: 'All markets', href: '/market' },
    ],
  },
  explorer: {
    id: 'explorer', name: 'Explorer', href: '/explorer', IconComponent: ExplorerIcon,
    tabs: [
      { label: 'Explorer', href: '/explorer' },
      { label: 'HyperEVM', href: '/evm' },
    ],
  },
  learn: {
    id: 'learn', name: 'Learn', href: '/wiki', IconComponent: LearnIcon,
    tabs: [
      { label: 'Wiki', href: '/wiki' },
      { label: 'Topics', href: '/wiki/topics' },
      { label: 'Read lists', href: '/wiki/readlist' },
      { label: 'HIP-4 docs', href: '/hip4/docs' },
    ],
  },
};

const pathIn = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** How well a tab matches a path: the length of the address it matched, or 0 for no match (the longest match wins). */
function matchLength(pathname: string, tab: SectionTab): number {
  let length = 0;
  for (const address of [tab.lights ?? tab.href].flat()) {
    if (tab.exact ? pathname === address : pathIn(pathname, address)) length = Math.max(length, address.length);
  }
  return length;
}

/** True when the section's rebuilt pages are public: in the menu, indexed, in the sitemap and llms.txt. */
export const isPublic = (section: NavSection): boolean => section.status === 'v2';

/** The section as the visitor sees it in its rebuilt form: its name and landing, with the rebuilt tab bar. */
export function rebuiltGroup(section: NavSection): TabGroup {
  return { ...section, href: menuHref(section), tabs: section.v2Tabs ?? section.tabs };
}

/** The address of the menu row: today's pages until the section is public, then the decided address. */
export const menuHref = (section: NavSection): string => (isPublic(section) ? section.v2Href : section.href);

/**
 * The tab bar and tab a path belongs to: the tab with the longest matching
 * href across every section and page group, so /explorer/vaults lands in
 * Vaults, not in Explorer's /explorer. Tool pages belong to no bar (they carry
 * their own title), and neither do pages outside every tab (profile, funding,
 * Elysium).
 *
 * `rebuilt` is true when the path is a built page of a rebuilt section (a
 * `v2Tabs` tab of a `preview` or `v2` section): it renders its own header band
 * and is laid out flush. A rebuilt section's bar is its `v2Tabs`; the
 * `tabs` of today's pages only count while the section is not public.
 */
export function barForPath(pathname: string | null | undefined): { group: TabGroup; tab: SectionTab; rebuilt: boolean } | undefined {
  if (!pathname || toolForPath(pathname)) return undefined;
  let hit: { group: TabGroup; tab: SectionTab; rebuilt: boolean } | undefined;
  let hitLength = 0;
  for (const group of [...HL_SECTIONS, ...Object.values(PAGE_GROUPS)]) {
    const section = 'status' in group ? (group as NavSection) : undefined;
    const legacy = section && isPublic(section) && section.v2Tabs ? [] : group.tabs;
    for (const tab of legacy) {
      const length = matchLength(pathname, tab);
      if (length > 0 && length > hitLength) {
        hit = { group, tab, rebuilt: section?.status === 'v2' };
        hitLength = length;
      }
    }
    if (section?.v2Tabs && section.status !== 'legacy') {
      for (const tab of section.v2Tabs) {
        const length = tab.off ? 0 : matchLength(pathname, tab);
        if (length > 0 && length > hitLength) {
          hit = { group: rebuiltGroup(section), tab, rebuilt: true };
          hitLength = length;
        }
      }
    }
  }
  return hit;
}

/**
 * Pages outside the 14 sections that are built on the rebuilt layout already:
 * the hidden demo of the redesign foundation.
 */
const FLUSH_DEMO_PATHS = ['/socle'];

/**
 * True when the page is a rebuilt (v2) one: it belongs to a section whose
 * registry `status` is `v2`, or is a demo page of the redesign. The shell
 * renders such a page flush, with no padding of its own: the page lays its
 * own rows out with `PanelStack` (margin 20 px, gutter 12 px), as in the
 * validated mockup. Every other page keeps the shell's padding.
 */
export function isFlushPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (FLUSH_DEMO_PATHS.some((path) => pathIn(pathname, path))) return true;
  return !!barForPath(pathname)?.rebuilt;
}

/** Built pages of the public rebuilt sections (the sitemap and llms.txt list these and nothing else). */
export function publicRebuiltPages(): { section: NavSection; tab: SectionTab }[] {
  return HL_SECTIONS.filter(isPublic).flatMap((section) =>
    (section.v2Tabs ?? []).filter((tab) => !tab.off).map((tab) => ({ section, tab }))
  );
}

/** One row of the menu. */
export interface MenuItem {
  name: string;
  href: string;
  IconComponent?: ComponentType<{ className?: string }>;
  /** HL CDN token logo instead of an icon component. */
  tokenIcon?: string;
  /** Shows the live value of `useSidebarBadges` for this href (the HYPE price move). */
  liveBadge?: boolean;
}

const toMenuItem = (entry: TabGroup): MenuItem => ({
  name: entry.name,
  href: entry.href,
  IconComponent: entry.IconComponent,
  tokenIcon: entry.tokenIcon,
  liveBadge: entry.id === 'hype',
});

/** The Hyperliquid menu: one line per section that has a page, never a sub-page. */
export const hyperliquidMenu: MenuItem[] = VISIBLE_SECTIONS.map((section) => toMenuItem({ ...section, href: menuHref(section) }));

/**
 * Menu while the Elysium network is active. It only links to /elysium pages:
 * any other link would leave the network and flip it back to Hyperliquid (the
 * active network follows the URL). Hyperliquid pages are one switch away.
 */
export const elysiumMenu: MenuItem[] = [
  { name: 'Start here', href: '/elysium/start', IconComponent: Rocket },
  { name: 'Overview', href: '/elysium', IconComponent: Home },
  { name: 'Ecosystem', href: '/elysium/ecosystem', IconComponent: LayoutGrid },
  { name: 'Launchpads', href: '/elysium/launchpads', IconComponent: Sparkles },
  { name: 'Contracts', href: '/elysium/contracts', IconComponent: Blocks },
  { name: 'DEX', href: '/elysium/dex', IconComponent: ArrowLeftRight },
  { name: 'Tokens', href: '/elysium/tokens', IconComponent: Coins },
  { name: 'Users', href: '/elysium/users', IconComponent: Wallet },
  { name: 'Bridge', href: '/elysium/bridge', IconComponent: Network },
  { name: 'Economics', href: '/elysium/economics', IconComponent: Fuel },
  { name: 'Fees by app', href: '/elysium/fees', IconComponent: HandCoins },
  { name: 'Trust', href: '/elysium/trust', IconComponent: ShieldCheck },
  { name: 'Network', href: '/elysium/network', IconComponent: Cpu },
];

/**
 * A tool is a page you act on (simulate, decode, track, export) rather than
 * one you read. The menu lists the ones marked `inMenu`; every tool of both
 * networks is listed on /tools, one click away behind "All tools".
 */
export interface ToolItem {
  name: string;
  href: string;
  IconComponent: ComponentType<{ className?: string }>;
  /** One line on what it does, shown on /tools. */
  description: string;
  network: NetworkId;
  /** Has its own line in the menu's Tools group. */
  inMenu?: boolean;
}

const TOOLS: ToolItem[] = [
  { name: 'Simulator', href: '/elysium/simulate', IconComponent: FlaskConical, network: 'elysium', inMenu: true, description: 'Dry-run a call or a deployment on the latest Elysium block, see every balance change, or replay a sent tx. Nothing is signed.' },
  { name: 'Token checker', href: '/elysium/check', IconComponent: ScanSearch, network: 'elysium', inMenu: true, description: 'Before you buy: owner powers, a simulated transfer test for taxes and blocked sells, and holder spread.' },
  { name: 'Decoder', href: '/elysium/decode', IconComponent: FileSearch, network: 'elysium', inMenu: true, description: 'Turn calldata, a selector or a contract into readable functions.' },
  { name: 'Tx inspector', href: '/elysium/tx', IconComponent: Receipt, network: 'elysium', inMenu: true, description: 'Paste a transaction hash: decoded call, fee split, token movements and events.' },
  { name: 'Share studio', href: '/elysium/share', IconComponent: Share2, network: 'elysium', description: 'Turn an Elysium metric into a post-ready image.' },
  { name: 'Run a node', href: '/elysium/node', IconComponent: Server, network: 'elysium', description: 'Set up your own Elysium node, step by step.' },
  { name: 'Wallet tracker', href: '/market/tracker', IconComponent: TrackerIcon, network: 'hyperliquid', inMenu: true, description: 'Follow wallets, their positions and their fills.' },
  { name: 'Alerts', href: '/alerts', IconComponent: AlertsIcon, network: 'hyperliquid', inMenu: true, description: 'Get notified when the moves you follow happen.' },
  { name: 'Export', href: '/export', IconComponent: Download, network: 'hyperliquid', description: 'Download Hyperliquid data as CSV.' },
  { name: 'Share studio', href: '/share', IconComponent: Share2, network: 'hyperliquid', description: 'Turn any Hyperliquid metric into a post-ready image.' },
  { name: '.hl Names', href: '/names', IconComponent: AtSign, network: 'hyperliquid', description: 'Get a readable .hl name for your Hyperliquid wallet.' },
  { name: 'Yields', href: '/market/yields', IconComponent: Percent, network: 'hyperliquid', description: 'The HyperEVM yield directory: APY and TVL by pool.' },
  { name: 'Perks', href: '/perks', IconComponent: Gift, network: 'hyperliquid', description: 'Offers from our partners.' },
];

export const toolsFor = (network: NetworkId): ToolItem[] => TOOLS.filter((tool) => tool.network === network);

/** The tool a path belongs to, if any (a tool's sub-routes count as the tool). */
export const toolForPath = (pathname: string | null | undefined): ToolItem | undefined =>
  pathname ? TOOLS.find((tool) => pathname === tool.href || pathname.startsWith(`${tool.href}/`)) : undefined;

/**
 * Lines of the menu's Tools group for a network. On Hyperliquid Explorer and
 * Learn sit first (they own a tab bar, so they are page groups, not tools).
 */
export function menuToolsFor(network: NetworkId): MenuItem[] {
  const tools = toolsFor(network)
    .filter((tool) => tool.inMenu)
    .map(({ name, href, IconComponent }) => ({ name, href, IconComponent }));
  return network === 'hyperliquid' ? [toMenuItem(PAGE_GROUPS.explorer), toMenuItem(PAGE_GROUPS.learn), ...tools] : tools;
}

/** The last line of the Tools group: the page that lists every tool. */
export const ALL_TOOLS_ITEM: MenuItem = { name: 'All tools', href: '/tools', IconComponent: LayoutGrid };

/**
 * The one line of the menu a page belongs to, as its href (null when the page
 * has no line, like the Dashboard). A tool page lights its own line, or "All
 * tools" when it has none; a page of a section lights the section by its tabs,
 * not by its URL prefix (/explorer/vaults is Vaults, not Explorer); anything
 * else lights the line with the longest href that is a parent of the path.
 */
export function activeMenuHref(pathname: string, network: NetworkId, menu: MenuItem[]): string | null {
  const tool = toolForPath(pathname);
  if (tool) return menu.some((item) => item.href === tool.href) ? tool.href : ALL_TOOLS_ITEM.href;
  if (network === 'hyperliquid') {
    const bar = barForPath(pathname);
    if (bar) return bar.group.href;
  }
  let best: string | null = null;
  for (const { href } of menu) {
    if (pathIn(pathname, href) && (!best || href.length > best.length)) best = href;
  }
  return best;
}

/**
 * The name and icon the top bar shows for a page: the section or page group
 * it belongs to (so the Dashboard says "Home", /explorer/vaults says
 * "Vaults"), else the menu line it lights (a tool, an Elysium page). Undefined
 * for a page with neither (profile, legal pages).
 */
export function locationForPath(pathname: string | null | undefined): MenuItem | undefined {
  if (!pathname) return undefined;
  const bar = barForPath(pathname);
  if (bar) return toMenuItem(bar.group);
  const network = networkFromPath(pathname);
  const lines = [...(network === 'elysium' ? elysiumMenu : hyperliquidMenu), ...menuToolsFor(network), ALL_TOOLS_ITEM];
  const href = activeMenuHref(pathname, network, lines);
  return lines.find((line) => line.href === href);
}
