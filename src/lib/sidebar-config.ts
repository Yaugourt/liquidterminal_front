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
  BellRing,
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
  TradersIcon,
  ValidatorsIcon,
  VaultsIcon,
} from "@/components/navigation/section-icons";
import type { NetworkId } from "@/lib/networks";
import { SidebarPreferences, SidebarGroupPreference, SidebarItemPreference } from "@/store/use-sidebar-preferences";

/** Small pill shown at the end of an entry (e.g. Core / new). */
export type NavigationBadge = { label: string; tone: "core" | "new" };

/**
 * Live counts shown at the end of an entry, keyed by href. Resolved by
 * `useSidebarBadges` from the cheapest available stats source, and omitted
 * until loaded (no data → no number, DS rule). Static markers (HIP-3, HIP-4)
 * live on the item as `tag` instead.
 */

/**
 * Navigation item structure
 */
export interface NavigationItem {
  name: string;
  href: string;
  icon?: string | null;
  IconComponent?: ComponentType<{ className?: string }>;
  /** HL CDN token logo (e.g. "HYPE") rendered via TokenAvatar instead of a lucide icon. */
  tokenIcon?: string;
  /** End-of-row pill, e.g. HyperCore vs HyperEVM markers. */
  badge?: NavigationBadge;
  /** Static muted marker at row end (e.g. "HIP-3"), when there is no live count. */
  tag?: string;
  /** Shows the live value of `useSidebarBadges` for this href (the HYPE price). */
  liveBadge?: boolean;
  children?: NavigationItem[];
}

/** Accent of a family header — tints its icon and the fold dot. */
export type NavigationAccent = "brand" | "gold" | "neutral";

/**
 * Navigation group structure. A named group renders as a collapsible family
 * header (OAK-style tree): icon + label + chevron, children hanging off a
 * connecting line. `groupName: null` is the header-less home block.
 */
export interface NavigationGroup {
  groupName: string | null;
  items: NavigationItem[];
  /** Family icon, shown on the collapsible header. */
  IconComponent?: ComponentType<{ className?: string }>;
  accent?: NavigationAccent;
}

/**
 * Generate unique ID for group
 */
export const getGroupId = (groupName: string | null): string => {
  if (!groupName) return "home";
  return groupName.toLowerCase().replace(/\s+/g, "-");
};

/**
 * Generate unique ID for item
 */
export const getItemId = (name: string, href: string): string => {
  return `${name.toLowerCase().replace(/\s+/g, "-")}-${href.replace(/\//g, "-")}`;
};

/** One page of a tab bar. */
export interface SectionTab {
  label: string;
  href: string;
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
  /** 'v2' once the section is rebuilt under its new address, 'legacy' while `href` still points at today's pages. */
  status: 'legacy' | 'v2';
  /** Left out of the menu until a page exists. */
  hidden?: boolean;
}

/**
 * The 14 sections, in menu order. `tabs` lists the pages each one holds today
 * (the framing document's page map), so a section's pages light its row
 * whatever their URL: /explorer/vaults is in Vaults, /explorer/liquidations in
 * Perpetuals. A section without a page yet (DAT, Stablecoins, Traders) is
 * `hidden` and its `href` is already its decided address.
 */
export const HL_SECTIONS: NavSection[] = [
  {
    id: 'perpetuals', name: 'Perpetuals', href: '/market/perp', v2Href: '/perpetuals', status: 'legacy', IconComponent: PerpetualsIcon,
    tabs: [
      { label: 'Perps', href: '/market/perp' },
      { label: 'Trades', href: '/market/trades' },
      { label: 'Liquidations', href: '/explorer/liquidations' },
    ],
  },
  {
    id: 'hip3', name: 'HIP-3', href: '/market/perpdex', v2Href: '/hip3', status: 'legacy', IconComponent: Hip3Icon,
    tabs: [
      { label: 'Perp DEXs', href: '/market/perpdex' },
      { label: 'Auctions', href: '/market/perp/auction' },
    ],
  },
  {
    id: 'spot', name: 'Spot', href: '/market/spot', v2Href: '/spot', status: 'legacy', IconComponent: SpotIcon,
    tabs: [
      { label: 'Spot', href: '/market/spot' },
      { label: 'Auctions', href: '/market/spot/auction' },
    ],
  },
  {
    id: 'hip4', name: 'HIP-4', href: '/market/hip4', v2Href: '/hip4', status: 'legacy', IconComponent: Hip4Icon,
    tabs: [{ label: 'Outcomes', href: '/market/hip4' }],
  },
  {
    id: 'validators', name: 'Validators', href: '/explorer/validator', v2Href: '/validators', status: 'legacy', IconComponent: ValidatorsIcon,
    tabs: [{ label: 'Validators', href: '/explorer/validator' }],
  },
  {
    id: 'portfolio-margin', name: 'Portfolio margin', href: '/market/portfolio-margin', v2Href: '/portfolio-margin', status: 'legacy', IconComponent: PortfolioMarginIcon,
    tabs: [{ label: 'Portfolio margin', href: '/market/portfolio-margin' }],
  },
  {
    id: 'priority-fees', name: 'Priority fees', href: '/explorer/priority-fees', v2Href: '/priority-fees', status: 'legacy', IconComponent: PriorityFeesIcon,
    tabs: [{ label: 'Priority fees', href: '/explorer/priority-fees' }],
  },
  {
    id: 'hype', name: 'HYPE', href: '/hype', v2Href: '/hype', status: 'legacy', tokenIcon: 'HYPE',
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
    id: 'dat', name: 'DAT', href: '/dat', v2Href: '/dat', status: 'legacy', hidden: true, IconComponent: DatIcon,
    tabs: [],
  },
  {
    id: 'builder-codes', name: 'Builder codes', href: '/market/builders', v2Href: '/builder-codes', status: 'legacy', IconComponent: BuilderCodesIcon,
    tabs: [
      { label: 'Builders', href: '/market/builders' },
      { label: 'Intelligence', href: '/market/builders/intelligence' },
    ],
  },
  {
    id: 'vaults', name: 'Vaults', href: '/explorer/vaults', v2Href: '/vaults', status: 'legacy', IconComponent: VaultsIcon,
    tabs: [{ label: 'Vaults', href: '/explorer/vaults' }],
  },
  {
    id: 'stablecoins', name: 'Stablecoins', href: '/stablecoins', v2Href: '/stablecoins', status: 'legacy', hidden: true, IconComponent: StablecoinsIcon,
    tabs: [],
  },
  {
    id: 'traders', name: 'Traders', href: '/traders', v2Href: '/traders', status: 'legacy', hidden: true, IconComponent: TradersIcon,
    tabs: [],
  },
  {
    id: 'projects', name: 'Projects', href: '/ecosystem/project', v2Href: '/projects', status: 'legacy', IconComponent: ProjectsIcon,
    tabs: [
      { label: 'Projects', href: '/ecosystem/project' },
      { label: 'Public goods', href: '/ecosystem/publicgoods' },
    ],
  },
];

/** The sections the menu shows: every one that already has a page. */
export const VISIBLE_SECTIONS: NavSection[] = HL_SECTIONS.filter((section) => !section.hidden);

/**
 * Pages that belong to none of the 14 sections but keep their tab bar until
 * their own rebuild (Dashboard, Explorer and HyperEVM, Learn). They are not
 * sections: no decided address, no status, no Report.
 */
export type PageGroupId = 'home' | 'explorer' | 'learn';

export const PAGE_GROUPS: Record<PageGroupId, TabGroup & { id: PageGroupId }> = {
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
      { label: 'HIP-4 docs', href: '/hip4' },
    ],
  },
};

/** Every destination that owns a tab bar, in menu order: the switcher of the section bar lists them. */
export const NAV_ENTRIES: TabGroup[] = [
  PAGE_GROUPS.home,
  ...VISIBLE_SECTIONS,
  PAGE_GROUPS.explorer,
  PAGE_GROUPS.learn,
];

const pathIn = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * The tab bar and tab a path belongs to: the tab with the longest matching
 * href across every section and page group, so /explorer/vaults lands in
 * Vaults, not in Explorer's /explorer. Tool pages belong to no bar (they carry
 * their own title), and neither do pages outside every tab (profile, funding,
 * Elysium).
 */
export function barForPath(pathname: string | null | undefined): { group: TabGroup; tab: SectionTab } | undefined {
  if (!pathname || toolForPath(pathname)) return undefined;
  let hit: { group: TabGroup; tab: SectionTab } | undefined;
  for (const group of [...HL_SECTIONS, ...Object.values(PAGE_GROUPS)]) {
    for (const tab of group.tabs) {
      if (pathIn(pathname, tab.href) && (!hit || tab.href.length > hit.tab.href.length)) hit = { group, tab };
    }
  }
  return hit;
}

/** The Hyperliquid rail: one header-less block, one row per tab-bar owner. */
export const defaultNavigationGroups: NavigationGroup[] = [
  {
    groupName: null,
    items: NAV_ENTRIES.map((entry) => ({
      name: entry.name,
      href: entry.href,
      icon: null,
      IconComponent: entry.IconComponent,
      tokenIcon: entry.tokenIcon,
      liveBadge: entry.id === 'hype',
    })),
  },
];

/**
 * Convert navigation groups to preferences structure
 */
const navigationGroupsToPreferences = (groups: NavigationGroup[]): SidebarPreferences => {
  const groupPreferences: SidebarGroupPreference[] = groups.map((group, groupIndex) => {
    const groupId = getGroupId(group.groupName);

    const itemPreferences: SidebarItemPreference[] = group.items.map((item, itemIndex) => ({
      id: getItemId(item.name, item.href),
      visible: true,
      order: itemIndex
    }));

    return {
      id: groupId,
      visible: true,
      order: groupIndex,
      items: itemPreferences
    };
  });

  return {
    // v4: the rail is one row per section; pages moved to the section bar.
    // Old prefs name families that no longer exist and would hide the rows.
    // v3: Tools family added, Spot/Perps/Trades back in the rail, tools moved
    // out of the home block. Older prefs key off the old layout, so they must be
    // discarded rather than merged, else the new group has no pref and hides.
    // v2: the families were renamed (Markets/Capital/Chain/Ecosystem/Learn).
    version: 4,
    groups: groupPreferences
  };
};

/**
 * Get default preferences
 */
export const getDefaultSidebarPreferences = (): SidebarPreferences => {
  return navigationGroupsToPreferences(defaultNavigationGroups);
};

/**
 * Apply preferences to navigation groups (filter and reorder)
 */
export const applyPreferencesToNavigation = (
  groups: NavigationGroup[],
  preferences: SidebarPreferences
): NavigationGroup[] => {
  // Create a map of preferences
  const prefsMap = new Map(preferences.groups.map(g => [g.id, g]));

  // Sort groups by order and filter by visibility
  const sortedGroups = groups
    .map(group => {
      const groupId = getGroupId(group.groupName);
      const groupPref = prefsMap.get(groupId);

      if (!groupPref || !groupPref.visible) return null;

      // Filter and sort items
      const itemsMap = new Map(groupPref.items.map(i => [i.id, i]));
      const filteredItems = group.items
        .map((item, itemIndex) => {
          const itemId = getItemId(item.name, item.href);
          const itemPref = itemsMap.get(itemId);

          // Only hide an item the user explicitly hid. An item absent from
          // stored prefs is new since they last saved (e.g. a freshly shipped
          // page): show it by default and append it, rather than hiding it
          // until prefs are reset.
          if (itemPref && !itemPref.visible) return null;

          return { item, order: itemPref?.order ?? 1000 + itemIndex };
        })
        .filter((i): i is { item: NavigationItem; order: number } => i !== null)
        .sort((a, b) => a.order - b.order)
        .map(i => i.item);

      return {
        group,
        order: groupPref.order,
        items: filteredItems
      };
    })
    .filter((g): g is { group: NavigationGroup; order: number; items: NavigationItem[] } => g !== null)
    .sort((a, b) => a.order - b.order);

  return sortedGroups.map(({ group, items }) => ({
    ...group,
    items
  }));
};


/**
 * Rail shown while the Elysium network is active. It only links to /elysium
 * pages: any other link would leave the section and flip the network back to
 * Hyperliquid (the active network follows the URL). Hyperliquid pages are
 * one switch away.
 */
export const elysiumNavigationGroups: NavigationGroup[] = [
  {
    groupName: null,
    items: [
      { name: 'Start here', href: '/elysium/start', icon: null, IconComponent: Rocket },
      { name: 'Overview', href: '/elysium', icon: null, IconComponent: Home },
      { name: 'Ecosystem', href: '/elysium/ecosystem', icon: null, IconComponent: LayoutGrid },
      { name: 'Launchpads', href: '/elysium/launchpads', icon: null, IconComponent: Sparkles },
      { name: 'Contracts', href: '/elysium/contracts', icon: null, IconComponent: Blocks },
      { name: 'DEX', href: '/elysium/dex', icon: null, IconComponent: ArrowLeftRight },
      { name: 'Tokens', href: '/elysium/tokens', icon: null, IconComponent: Coins },
      { name: 'Users', href: '/elysium/users', icon: null, IconComponent: Wallet },
      { name: 'Bridge', href: '/elysium/bridge', icon: null, IconComponent: Network },
      { name: 'Economics', href: '/elysium/economics', icon: null, IconComponent: Fuel },
      { name: 'Fees by app', href: '/elysium/fees', icon: null, IconComponent: HandCoins },
      { name: 'Trust', href: '/elysium/trust', icon: null, IconComponent: ShieldCheck },
      { name: 'Network', href: '/elysium/network', icon: null, IconComponent: Cpu },
    ],
  },
];

/**
 * A tool is a page you act on (simulate, decode, track, export) rather than
 * one you read. Tools sit above the data in the sidebar, as tiles, and all of
 * them are listed on /tools.
 */
export interface ToolItem {
  /** Full name, used on /tools and as the tool page title. */
  name: string;
  /** Tile label when the full name would wrap in a half-width tile. */
  shortName?: string;
  href: string;
  IconComponent: ComponentType<{ className?: string }>;
  /** One line on what it does, shown on /tools. */
  description: string;
  network: NetworkId;
}

/**
 * Every tool, per network, most used first. The sidebar pins the first
 * PINNED_TOOLS of the active network as tiles; the rest are one click away
 * behind "All tools", so the block never grows with the list.
 */
export const TOOLS: ToolItem[] = [
  { name: 'Simulator', href: '/elysium/simulate', IconComponent: FlaskConical, network: 'elysium', description: 'Dry-run a call or a deployment on the latest Elysium block, see every balance change, or replay a sent tx. Nothing is signed.' },
  { name: 'Token checker', shortName: 'Checker', href: '/elysium/check', IconComponent: ScanSearch, network: 'elysium', description: 'Before you buy: owner powers, a simulated transfer test for taxes and blocked sells, and holder spread.' },
  { name: 'Decoder', href: '/elysium/decode', IconComponent: FileSearch, network: 'elysium', description: 'Turn calldata, a selector or a contract into readable functions.' },
  { name: 'Tx inspector', shortName: 'Inspector', href: '/elysium/tx', IconComponent: Receipt, network: 'elysium', description: 'Paste a transaction hash: decoded call, fee split, token movements and events.' },
  { name: 'Share studio', shortName: 'Share', href: '/elysium/share', IconComponent: Share2, network: 'elysium', description: 'Turn an Elysium metric into a post-ready image.' },
  { name: 'Run a node', href: '/elysium/node', IconComponent: Server, network: 'elysium', description: 'Set up your own Elysium node, step by step.' },
  { name: 'Wallet tracker', shortName: 'Tracker', href: '/market/tracker', IconComponent: Wallet, network: 'hyperliquid', description: 'Follow wallets, their positions and their fills.' },
  { name: 'Alerts', href: '/alerts', IconComponent: BellRing, network: 'hyperliquid', description: 'Get notified when the moves you follow happen.' },
  { name: 'Export', href: '/export', IconComponent: Download, network: 'hyperliquid', description: 'Download Hyperliquid data as CSV.' },
  { name: 'Share studio', shortName: 'Share', href: '/share', IconComponent: Share2, network: 'hyperliquid', description: 'Turn any Hyperliquid metric into a post-ready image.' },
  { name: '.hl Names', href: '/names', IconComponent: AtSign, network: 'hyperliquid', description: 'Get a readable .hl name for your Hyperliquid wallet.' },
  { name: 'Yields', href: '/market/yields', IconComponent: Percent, network: 'hyperliquid', description: 'The HyperEVM yield directory: APY and TVL by pool.' },
  { name: 'Perks', href: '/perks', IconComponent: Gift, network: 'hyperliquid', description: 'Offers from our partners.' },
];

/** Tiles shown in the sidebar: two rows of two, whatever the size of the list. */
export const PINNED_TOOLS = 4;

export const toolsFor = (network: NetworkId): ToolItem[] => TOOLS.filter((tool) => tool.network === network);

/** The tool a path belongs to, if any (a tool's sub-routes count as the tool). */
export const toolForPath = (pathname: string | null | undefined): ToolItem | undefined =>
  pathname ? TOOLS.find((tool) => pathname === tool.href || pathname.startsWith(`${tool.href}/`)) : undefined;
