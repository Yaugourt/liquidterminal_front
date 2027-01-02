import { HL_SECTIONS, isPublic, menuHref, type NavSection, type SectionId } from "@/lib/sidebar-config";

/** The figures a tile can show, computed in `LandingData`. */
export type FigureId = "perp" | "spot" | "hip3" | "hip4" | "priority" | "hype" | "staked" | "vaults";

interface TileContent {
  /** One line on what the section holds. */
  line: string;
  /** What the photograph shows, for the credits. */
  credit: string;
  figure?: FigureId;
  /** Takes a 2 x 2 block of the grid. */
  large?: boolean;
}

/** Tile order: the two large tiles sit apart, the ones that widen come at row ends. */
const ORDER: SectionId[] = [
  "perpetuals", "hip3", "hip4", "hype", "validators", "vaults", "stablecoins", "spot",
  "traders", "portfolio-margin", "priority-fees", "builder-codes", "dat", "projects",
];

/** Tiles that take a second column when the count leaves holes, first to last. */
const WIDENED: SectionId[] = ["projects", "hype", "portfolio-margin"];

const VIA = "via Wikimedia Commons, modified";

const CONTENT: Record<SectionId, TileContent> = {
  perpetuals: { line: "Native and HIP-3 perp markets, with their liquidations.", figure: "perp", large: true, credit: `NASA, ISS Expedition 30 crew, public domain, ${VIA}` },
  hip3: { line: "Perp markets that builders deploy by staking HYPE.", figure: "hip3", credit: `NASA Ocean Color, Landsat 8 OLI, public domain, ${VIA}` },
  hip4: { line: "Outcome markets and how they settle.", figure: "hip4", credit: `USGS EROS Data Center, Landsat 7, public domain, ${VIA}` },
  hype: { line: "The token, its holders and what Hyperliquid earns.", figure: "hype", credit: `"Mont Blanc Lavender Purple ink on Water.jpg" by Luigi Crespo, CC BY 2.0, ${VIA}` },
  validators: { line: "The validators and the HYPE staked with them.", figure: "staked", credit: `Julian Böck, CC0, ${VIA}` },
  vaults: { line: "Vaults on Hyperliquid, HLP among them.", figure: "vaults", credit: `Chris Larsen, NASA's Operation IceBridge mission, public domain, ${VIA}` },
  stablecoins: { line: "The stablecoins on Hyperliquid and where they are held.", credit: `NASA, ISS Expedition 40 crew, public domain, ${VIA}` },
  spot: { line: "Spot markets, HIP-1 tokens and their launch auctions.", figure: "spot", large: true, credit: `NASA Earth Observatory, Wanmei Liang, Landsat data from the U.S. Geological Survey, public domain, ${VIA}` },
  traders: { line: "The most active wallets on Hyperliquid.", credit: `NASA Earth Observatory, Joshua Stevens, Landsat data from the U.S. Geological Survey, public domain, ${VIA}` },
  "portfolio-margin": { line: "Accounts that share one margin across their positions.", credit: `WorldWideWalrus, CC0, ${VIA}` },
  "priority-fees": { line: "Fees paid to have a transaction processed first.", figure: "priority", credit: `Skitterphoto, CC0, ${VIA}` },
  "builder-codes": { line: "Front ends that route orders, and the fees they earn.", credit: `United Kingdom Hydrographic Office, Admiralty Chart No 1088 (1888), public domain, ${VIA}` },
  dat: { line: "Companies that hold HYPE in their treasury.", credit: `"Mouvements à la surface de l'eau (Ifremer 00817-92922).jpg" by Yevgeniya Korniyenko-Sheremet, CC BY 4.0, ${VIA}` },
  projects: { line: "Teams building on Hyperliquid.", credit: `"Soleil à travers un paysage sous-marin de Bretagne (Ifremer 00378-48922 - 902).jpg" by Olivier Dugornay, CC BY 4.0, ${VIA}` },
};

/** The photograph of the hero and of the mark that closes the page. */
export const HERO_CREDIT = `Mike Barratt, NASA astronaut, ISS Expedition 71, public domain, ${VIA}`;

export interface LandingTile extends TileContent {
  id: SectionId;
  name: string;
  href: string;
  /** Two columns wide on a computer, a tablet, a phone. */
  wide: { four: boolean; three: boolean; two: boolean };
}

/**
 * The sections of the landing, read from the menu's registry: the ones that
 * have a page a visitor can reach today. A section that goes public there
 * appears here, with its new address, and the count in the title follows.
 */
export function landingTiles(sections: NavSection[] = HL_SECTIONS): LandingTile[] {
  const shown = ORDER.flatMap((id) => sections.filter((s) => s.id === id && (isPublic(s) || !s.hidden)));
  const large = shown.filter((s) => CONTENT[s.id].large).length;
  const widenable = WIDENED.filter((id) => shown.some((s) => s.id === id));
  const widen = (cells: number, columns: number) => widenable.slice(0, (columns - (cells % columns)) % columns);
  const small = shown.length - large;
  const four = widen(large * 4 + small, 4);
  const three = widen(large * 4 + small, 3);
  const two = widen(small, 2);
  return shown.map((s) => ({
    ...CONTENT[s.id],
    id: s.id,
    name: s.name,
    href: menuHref(s),
    wide: { four: four.includes(s.id), three: three.includes(s.id), two: two.includes(s.id) },
  }));
}

/** True when the rebuilt page the product picture shows is the one the menu opens. */
export const showsRebuiltPage = HL_SECTIONS.some((s) => s.id === "vaults" && isPublic(s));

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen"];
export const countWord = (n: number): string => WORDS[n] ?? String(n);
