import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { LiquidMark } from "@/components/common/LiquidMark";
import { LegalFooter } from "@/components/common/LegalFooter";
import { SearchTrigger } from "@/components/search/SearchTrigger";
import { ALL_TOOLS_ITEM, menuToolsFor, toolsFor } from "@/lib/sidebar-config";
import { FUNDING_HREF } from "@/lib/funding-config";
import type { PhotoCells } from "@/components/socle/dot-raster/types";
import { DottedPhoto } from "./DottedPhoto";
import { LandingData, LiveLine, TileFigureLine, TilesSource } from "./LandingData";
import { OpenTerminal } from "./OpenTerminal";
import { countWord, HERO_CREDIT, landingTiles, showsRebuiltPage, type LandingTile } from "./sections";
import { cells as heroCells } from "./photos/hero";
import { cells as closeCells } from "./photos/close";
import { cells as perpetualsCells } from "./photos/perpetuals";
import { cells as spotCells } from "./photos/spot";

const WRAP = "mx-auto w-full max-w-[1264px] px-4 min-[761px]:px-8";
const SECTION = "pt-16 min-[761px]:pt-24 min-[1181px]:pt-32";
const H2 = "text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-text-primary min-[761px]:text-[40px] min-[761px]:leading-[46px]";
const LEAD = "text-balance mt-3 max-w-[620px] text-[15px] leading-6 text-text-secondary min-[761px]:text-[17px] min-[761px]:leading-7";
const TEXT_LINK = "focus-ring rounded-control text-text-primary underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-text-primary";

const REPOSITORY = "https://github.com/Yaugourt/liquidterminal_front";
const TELEGRAM_BOT = "https://t.me/liquidterminalbot";
const LIQUID_SPOT = "https://www.liquidspot.app";

function TopBar() {
  return (
    <header className="border-b border-border-subtle">
      <div className={cn(WRAP, "flex h-14 items-center gap-6 min-[761px]:h-16")}>
        <Link href="/" className="focus-ring mr-auto flex items-center gap-3 rounded-control text-[16px] font-semibold tracking-[-0.01em] text-text-primary">
          <LiquidMark size={24} decorative />
          Liquid Terminal
        </Link>
        <SearchTrigger className="w-9 max-[760px]:hidden min-[1181px]:w-[220px]" />
        <OpenTerminal from="landing-nav" quiet />
      </div>
    </header>
  );
}

function Hero({ count }: { count: string }) {
  return (
    <section className="relative overflow-hidden border-b border-border-subtle">
      <DottedPhoto
        variant="hero"
        src="/landing/hero.webp"
        srcSmall="/landing/hero-sm.webp"
        cells={heroCells}
        priority
        className="max-[760px]:bottom-auto max-[760px]:h-[232px]"
        canvasClassName="[mask-image:linear-gradient(to_bottom,black_80%,transparent)] min-[761px]:[mask-image:linear-gradient(to_left,black_47%,transparent_56%)]"
        photoClassName="-top-[165px] left-[calc(50%-460px)] w-[840px] [mask-image:linear-gradient(to_bottom,black_40%,transparent_66%)] min-[761px]:left-auto min-[761px]:-right-[300px] min-[761px]:top-[calc(50%-307px)] min-[761px]:w-[960px] min-[761px]:[mask-image:linear-gradient(to_left,black_45%,transparent_90%)] min-[1200px]:-right-20"
      />
      <div className={cn(WRAP, "relative flex flex-col justify-center pb-8 pt-[232px] min-[761px]:min-h-[600px] min-[761px]:py-16 min-[1181px]:min-h-[660px]")}>
        <h1 data-raster-origin data-raster-guard className="max-w-[760px] text-[36px] font-semibold leading-[40px] tracking-[-0.035em] text-text-primary min-[761px]:text-[60px] min-[761px]:leading-[62px] min-[1181px]:text-[76px] min-[1181px]:leading-[78px]">
          Hyperliquid&rsquo;s <br />
          public data, <br />
          in {count} sections.
        </h1>
        <p data-raster-guard className="mt-4 max-w-[540px] text-[16px] leading-6 text-text-secondary min-[761px]:mt-7 min-[761px]:text-[20px] min-[761px]:leading-[30px]">
          Liquid Terminal is a free, open-source analytics terminal for Hyperliquid. You do not need an account to read it.
        </p>
        <div className="mt-6 flex items-center gap-7 min-[761px]:mt-9">
          <span data-raster-guard className="inline-flex">
            <OpenTerminal from="landing-hero" />
          </span>
          <a data-raster-guard href="#sections" className="focus-ring inline-flex h-12 items-center gap-2 rounded-control text-[15px] font-medium text-text-secondary transition-colors hover:text-text-primary">
            <span className="max-[760px]:hidden">See the sections</span>
            <span className="min-[761px]:hidden">Sections</span>
            <ArrowDown aria-hidden className="h-4 w-4" />
          </a>
        </div>
        <div className="mt-7 min-[761px]:mt-10">
          <LiveLine />
        </div>
      </div>
    </section>
  );
}

/** Tone grids of the two large tiles, which condense into dots. */
const TILE_CELLS: Partial<Record<LandingTile["id"], PhotoCells>> = { perpetuals: perpetualsCells, spot: spotCells };

/** A page of the terminal as it looked on a stated day. Shown once the menu opens that very page. */
function PagePicture() {
  return (
    <section className={cn(WRAP, SECTION, "max-[760px]:hidden")}>
      <h2 className={H2}>A page of the terminal</h2>
      <p className={LEAD}>
        This is HLP, in the Vaults section. Each panel names its source and the time it was read, Report lays the page out as a document, and Capture saves a panel as an image.
      </p>
      <Link href="/vaults/hlp" prefetch={false} className="focus-ring mt-9 block overflow-hidden rounded-panel border border-border-subtle transition-colors hover:border-border-strong">
        <Image src="/landing/page-hlp.webp" width={1440} height={980} sizes="(min-width: 1264px) 1200px, 100vw" alt="The HLP page: value, net flow and return over 30 days, then the value of the vault over seven days." className="block h-auto w-full" />
      </Link>
      <p className="mt-3 text-[12px] leading-5 text-text-tertiary">Picture taken on 24 December 2026. The page itself shows the figures of the moment.</p>
    </section>
  );
}

function Tile({ tile }: { tile: LandingTile }) {
  const { large, wide } = tile;
  const grid = TILE_CELLS[tile.id];
  return (
    <Link
      href={tile.href}
      prefetch={false}
      className={cn(
        "group focus-ring relative isolate flex flex-col justify-end overflow-hidden rounded-panel border border-border-subtle bg-base transition-colors hover:border-border-strong",
        large
          ? "max-[760px]:col-span-2 min-[761px]:col-span-2 min-[761px]:row-span-2"
          : cn(wide.two && "max-[760px]:col-span-2", wide.three && "min-[761px]:max-[1180px]:col-span-2", wide.four && "min-[1181px]:col-span-2"),
      )}
    >
      {grid ? (
        <DottedPhoto
          variant="tile"
          src={`/landing/${tile.id}.webp`}
          cells={grid}
          canvasClassName="[mask-image:linear-gradient(to_bottom,black_64%,transparent_74%)]"
          photoClassName="inset-x-0 top-0 w-full [mask-image:linear-gradient(to_bottom,black_5%,transparent_45%)] min-[761px]:[mask-image:linear-gradient(to_bottom,black_30%,transparent_70%)]"
        />
      ) : (
        <>
          <Image
            src={`/landing/${tile.id}.webp`}
            alt=""
            fill
            sizes={wide.four ? "(min-width: 1181px) 600px, (min-width: 761px) 66vw, 100vw" : "(min-width: 1181px) 300px, (min-width: 761px) 50vw, 60vw"}
            className="-z-20 object-cover object-top transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.03]"
          />
          <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-base from-25% via-base/80 via-50% to-transparent to-80%" />
        </>
      )}
      <span className={cn("relative block p-3.5", large ? "min-[761px]:p-6" : "min-[761px]:p-4")}>
        <span data-raster-guard className={cn("flex w-fit items-center gap-2 font-semibold text-text-primary", large ? "text-[20px] leading-7 min-[761px]:text-[26px] min-[761px]:leading-8" : "text-[15px] leading-5 min-[761px]:text-[17px] min-[761px]:leading-6")}>
          {tile.name}
          <ArrowRight aria-hidden className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
        </span>
        <span data-raster-guard className={cn("mt-0.5 block text-text-secondary", large ? "text-[14px] leading-5 min-[761px]:text-[15px]" : "text-[13px] leading-[18px]", tile.figure && "max-[760px]:hidden")}>{tile.line}</span>
        {tile.figure && (
          <span className={cn("block", large ? "mt-1 min-[761px]:mt-5" : "mt-1.5 min-[761px]:mt-2.5")}>
            <TileFigureLine id={tile.figure} line={tile.line} large={large} />
          </span>
        )}
      </span>
    </Link>
  );
}

function Sections({ tiles, count }: { tiles: LandingTile[]; count: string }) {
  return (
    <section id="sections" className={cn(WRAP, SECTION, "scroll-mt-0")}>
      <h2 className={H2}>The {count} sections</h2>
      <p className={LEAD}>Each one covers a part of Hyperliquid, from its markets to the people who build on it.</p>
      <SearchTrigger className="mt-5 min-[761px]:hidden" />
      <div className="mt-5 grid auto-rows-[132px] grid-flow-dense grid-cols-2 gap-2 min-[761px]:mt-9 min-[761px]:auto-rows-[208px] min-[761px]:grid-cols-3 min-[1181px]:auto-rows-[216px] min-[1181px]:grid-cols-4">
        {tiles.map((tile) => (
          <Tile key={tile.id} tile={tile} />
        ))}
      </div>
      <TilesSource />
    </section>
  );
}

const TOOL_LINES: Record<string, string> = {
  "/explorer": "Look up an address, a block or a transaction.",
  "/wiki": "Read how Hyperliquid works, topic by topic.",
};

function Tools() {
  const described = toolsFor("hyperliquid");
  const inMenu = menuToolsFor("hyperliquid");
  const others = described.filter((tool) => tool.href === "/export" || tool.href === "/share");
  const tools = [...inMenu, ...others].map((tool) => ({
    ...tool,
    line: TOOL_LINES[tool.href] ?? described.find((d) => d.href === tool.href)?.description,
  }));
  return (
    <section className={cn(WRAP, SECTION)}>
      <div className="flex items-baseline justify-between gap-6">
        <h2 className={H2}>Tools</h2>
        <Link href={ALL_TOOLS_ITEM.href} prefetch={false} className={cn(TEXT_LINK, "text-[14px]")}>
          All tools
        </Link>
      </div>
      <ul className="mt-5 grid border-t border-border-subtle min-[761px]:mt-9 min-[761px]:grid-cols-2 min-[761px]:gap-x-8 min-[1181px]:grid-cols-3">
        {tools.map(({ href, name, line, IconComponent }) => (
          <li key={href} className="border-b border-border-subtle">
            <Link href={href} prefetch={false} className="group focus-ring flex items-start gap-3.5 rounded-control py-3.5 min-[761px]:py-5">
              {IconComponent && <IconComponent className="mt-0.5 h-5 w-5 shrink-0 text-text-secondary" />}
              <span>
                <span className="block text-[15px] font-semibold leading-6 text-text-primary underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-border-strong min-[761px]:text-[16px]">{name}</span>
                <span className="block text-[14px] leading-5 text-text-secondary">{line}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FreeAndRelated() {
  const related = [
    { name: "Liquid Spot", href: LIQUID_SPOT, src: "/landing/liquid-spot.webp", line: "Spot trading and a token launchpad for Hyperliquid." },
    { name: "Liquid Bot", href: TELEGRAM_BOT, src: "/landing/liquid-bot.webp", line: "Liquid Terminal and Liquid Spot on Telegram." },
  ];
  return (
    <section className={cn(WRAP, SECTION, "grid gap-12 min-[1181px]:grid-cols-2 min-[1181px]:gap-16")}>
      <div>
        <h2 className={H2}>Free to use</h2>
        <div className="mt-4 space-y-4 text-[15px] leading-6 text-text-secondary min-[761px]:text-[17px] min-[761px]:leading-7">
          <p>
            The code is public under the MIT licence, <a href={REPOSITORY} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>on GitHub</a>. Reading needs no account. Wallet lists and alerts do, because they are saved for you.
          </p>
          <p>
            Partners help pay for the terminal, and the <Link href={FUNDING_HREF} prefetch={false} className={TEXT_LINK}>funding page</Link> names them. You can also take 20% off <Link href="/names" prefetch={false} className={TEXT_LINK}>a .hl name</Link> through Liquid Terminal.
          </p>
        </div>
      </div>
      <div>
        <h2 className={H2}>Related products</h2>
        <ul className="mt-5 grid gap-2">
          {related.map((product) => (
            <li key={product.name}>
              <a href={product.href} target="_blank" rel="noopener noreferrer" className="group focus-ring flex items-stretch overflow-hidden rounded-panel border border-border-subtle bg-surface transition-colors hover:border-border-strong">
                <Image src={product.src} alt="" width={384} height={320} sizes="120px" className="h-24 w-[115px] shrink-0 object-cover" />
                <span className="flex flex-col justify-center px-4 py-3">
                  <span className="flex items-center gap-1.5 text-[16px] font-semibold leading-6 text-text-primary">
                    {product.name}
                    <ArrowUpRight aria-hidden className="h-4 w-4 text-text-tertiary transition-colors group-hover:text-text-primary" />
                  </span>
                  <span className="text-[14px] leading-5 text-text-secondary">{product.line}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Close() {
  return (
    <section className="relative mt-16 overflow-hidden border-y border-border-subtle min-[761px]:mt-24 min-[1181px]:mt-32">
      <DottedPhoto
        variant="close"
        src="/landing/close.webp"
        srcSmall="/landing/close-sm.webp"
        cells={closeCells}
        canvasClassName="[mask-image:linear-gradient(to_left,black_60%,transparent_68%)]"
        photoClassName="left-1/2 top-[-52px] w-[560px] -translate-x-1/2 min-[761px]:left-auto min-[761px]:right-[-18%] min-[761px]:top-1/2 min-[761px]:w-[1152px] min-[761px]:-translate-y-1/2 min-[761px]:translate-x-0"
      />
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,theme(colors.base),transparent_18%,transparent_82%,theme(colors.base))] max-[760px]:bg-gradient-to-b max-[760px]:from-transparent max-[760px]:from-35% max-[760px]:to-base max-[760px]:to-65%" />
      <div className={cn(WRAP, "relative flex min-h-[440px] flex-col items-start justify-end pb-10 min-[761px]:min-h-[600px] min-[761px]:justify-center min-[761px]:pb-0")}>
        <h2 data-raster-origin data-raster-guard className={cn(H2, "max-w-[440px]")}>Start with the dashboard</h2>
        <p data-raster-guard className={cn(LEAD, "max-w-[380px]")}>It gathers the day on Hyperliquid on one page and leads to every section.</p>
        <span data-raster-guard className="mt-6 inline-flex min-[761px]:mt-8">
          <OpenTerminal from="landing-close" />
        </span>
      </div>
    </section>
  );
}

function PhotoCredits({ tiles }: { tiles: LandingTile[] }) {
  return (
    <details className={cn(WRAP, "pt-6 text-[12px] leading-5 text-text-tertiary")}>
      <summary className="focus-ring w-fit cursor-pointer rounded-control text-text-secondary transition-colors hover:text-text-primary">Photo credits</summary>
      <ul className="mt-3 gap-x-8 min-[761px]:columns-2">
        <li className="mb-1.5 break-inside-avoid">Top and bottom of the page, Liquid Spot and Liquid Bot: {HERO_CREDIT}. The water behind the two product marks is that of the Spot and Perpetuals tiles.</li>
        {tiles.map((tile) => (
          <li key={tile.id} className="mb-1.5 break-inside-avoid">
            {tile.name}: {tile.credit}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * The landing page: what the terminal covers, how to enter it, and three live
 * figures. Rendered on the server; the client parts are the dotted
 * photographs, the live figures and the links that send an event.
 */
export function Landing() {
  const tiles = landingTiles();
  const count = countWord(tiles.length);
  return (
    <div className="min-h-screen bg-base text-text-primary">
      <TopBar />
      <LandingData>
        <main>
          <Hero count={count} />
          {showsRebuiltPage && <PagePicture />}
          <Sections tiles={tiles} count={count} />
          <Tools />
          <FreeAndRelated />
          <Close />
        </main>
      </LandingData>
      <PhotoCredits tiles={tiles} />
      <LegalFooter />
    </div>
  );
}
