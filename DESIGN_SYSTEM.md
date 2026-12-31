# Liquid Terminal — Design System V4

> Single source of truth for the design system. Every new screen or component composes from here; no style value is re-invented.

> **Authority (2026-09-14).** This root file is the active design-system source. `docs/DESIGN_SYSTEM.md` is a short index into it, `docs/DESIGN_SYSTEM_V4.md` is dated historical rationale, and `dash-mockups/kit.html` is a historical reference (not a synced mirror). Live values are read from the code: `globals.css` (tokens), `tailwind.config.ts` (utilities), `layout.tsx` (fonts). The product theme is dark-only; the cyan Liquid identity stands (no marketing glass, no violet). Code that diverges from this spec is not automatically a new decision; resolve the divergence explicitly.

## 1. Philosophy

- **Analytics-first** — aim for DefiLlama / Token Terminal level: info density, scannable hierarchy, restraint.
- **Real data only** — no fake sparkline / delta / point. If the source doesn't expose history, don't display it.
- **Flat background with subtle depth** — `bg-base` plus a discreet halo at the top of the page. No loud gradients.
- **One primitive, many domains** — all tables go through `TypedDataTable`, charts through `chartPalette`, cards through `<Card>` + card-head. Pages compose, they don't re-style.

## 2. Tokens

### Colors

The values below are the v2 tokens (redesign foundation, `globals.css`). They apply to the whole site; the legacy names further down are aliases that go away page by page.

| Tailwind token | Hex | Usage |
|---|---|---|
| `bg-base` | `#08101a` | App background |
| `bg-surface` | `#0e1722` | Card / sidebar background |
| `bg-surface-2` | `#141e2a` | Table header, hover, pills |
| `bg-surface-3` | `#1a2532` | Deeper hover, dropdown items |
| `border-subtle` | `#232f3e` | Internal borders, separators |
| `border-strong` | `#627081` | Card borders, inputs, emphasised separators |
| `text-primary` | `#e8eaed` | Primary text |
| `text-secondary` | `#acbdcf` | Labels, subtitles |
| `text-tertiary` | `#8d9daf` | Muted text, captions |
| `brand` | `#83e9ff` | Cyan: live data, selection, focus |
| `brand-deep` | `#007385` | Deep cyan (gradients, accents on paper) |
| `on-brand` | `#08101a` | Text on cyan |
| `primary-btn` / `primary-btn-fg` / `primary-btn-hover` | `#e8eaed` / `#08101a` / `#ffffff` | The primary button is white with dark text. Cyan is never a button fill. |
| `up` / `down` | `#6eefa0` / `#e5654d` | Positive, long, buy / negative, short, sell |
| `warning` / `error` | `#ffd580` / `#e5654d` | Stale data, alerts / failures |
| `series-1` ... `series-5` | `#6baffa` `#7885f8` `#c369cc` `#f7b900` `#848d98` | Chart series, in this order |

**Paper register**: `data-register="paper"` on an element redefines the same variables for the Report mode (a light sheet set into the dark instrument: `#f1f4f6` background, `#08101a` ink, `#007385` cyan, `#047741` / `#b63d28` up / down). Every token class works inside it unchanged. `warning`, `series-2..5`, `on-brand` and the primary button have no value in the validated mockup; their paper values are derived (the dark-register colours darkened to stay readable on paper, the button inverted to ink on the sheet).

**Legacy aliases** (V4 names, kept so pages not yet migrated still render; do not use in new code):

| Legacy token | Now resolves to |
|---|---|
| `border-default` | `border-strong` (`#627081`): v2 has no middle weight |
| `gold` | `series-1` (`#6baffa`): v2 dropped the fees colour |
| `success` | `up` |
| `danger` | `down` |
| `brand-text-on` | `on-brand` |

**Charts**: dedicated palette in `@/components/common` (`chartPalette`): `accent`, `gold`, `violet` (`#A78BFA`), `down` (rose), `roseLight`, `roseSoft` and the legacy `multiSeries`, which existing charts keep until their page migrates. New sections use `chartPalette.series` (the five v2 series), `upV2` and `downV2`.

### Typography

- Two families, both loaded in `layout.tsx`: **Inter** for UI / body / headings (`font-sans`), **JetBrains Mono** for all numeric data (`font-mono`).
- `.mono` class for tabular numbers (`font-feature-settings: "tnum"`). Prefer `.mono` over `tabular-nums`.
- **New folders (`src/components/socle/**`, `src/components/sections/**`, `src/app/(app)/socle/**`) have a 12 px floor**: no `text-2xs`, no `text-xs` (both are under 12 px in this repo), no `text-[Npx]` with N under 12 (ESLint, see §10). The scale there runs 12, 13, 14, 16, 18, 22, 28, 34.
- Legacy pages keep the sizes below until their section is rebuilt:
  - Card hero: `text-[20px]` to `text-[23px]`, `font-semibold`, `tracking-[-0.02em]`.
  - Card title (card-head): `text-[13px] font-medium` (via `<CardHead>`).
  - Stat label: `text-[10.5px] uppercase tracking-[0.06em] text-text-tertiary font-semibold`.
  - Table column header: `text-[9px]–[10px] uppercase tracking-wide text-text-tertiary`.
  - Table row: `text-[11.5px]`–`text-[12.5px]`.

### Radii

- `rounded-md` (6px) — pills, buttons, small cells.
- `rounded-lg` (8px) — cards, inputs.
- `rounded-panel` (4px) and `rounded-control` (3px): panels and controls of the new folders only. `rounded-lg` is not changed globally.

### Focus

One treatment everywhere: `.focus-ring`, a 2px cyan outline offset by 2px.

### Spacing

- Main gap: `gap-4` (16px).
- Card-head: `px-3.5 py-2.5`.
- Card body: `px-3.5 py-3` or `px-3` depending on density.

## 3. Layout shell

### Page background

```tsx
<div data-rail={collapsed} className="min-h-screen bg-base text-text-primary font-inter">
  <a href="#main">Skip to content</a>   {/* first focusable element */}
  {/* Subtle halo — gives depth to the flat background */}
  <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[340px]
                  bg-gradient-to-b from-surface/60 to-transparent" />
  <Sidebar … />
  <div className="relative z-10 pl-16 max-[760px]:pl-0 full:pl-60">
    <TopBar … />
    <SectionBand />   {/* tab bar of the pages not yet rebuilt */}
    <main id="main" tabIndex={-1} className="px-6 py-8 space-y-8 max-w-[1920px] mx-auto">
      {children}
    </main>
  </div>
</div>
```

**z-index rule**: the halo is `z-0`, the content **must** be `relative z-10`. Otherwise the halo paints over and washes out the text.

### Side menu

One markup (`components/Sidebar.tsx`), three layouts switched by CSS only:

| Width | Layout |
|---|---|
| 1181 px and up | Full menu, **`240px`** (`w-60`). The visitor can collapse it to the rail with the toggle at the foot (stored in `use-sidebar-ui`, version 5: only `collapsed` is kept). |
| 761 to 1180 px | **`64px`** icon rail (forced). Every line keeps an `aria-label` and gets a `title`. |
| up to 760 px | Drawer, `280px`, full height, veil. Closed by the veil, by following a link, by Escape and by its close button; the focus goes back to the burger. |

Two Tailwind variants (`tailwind.config.ts`) pick the layout: `rail:` matches 761 to 1180 px, and above that whenever the shell carries `data-rail="true"`; `full:` matches 1181 px and up with the shell not collapsed. Neither matches on a phone, and they never match together.

- `bg-base` + `border-r border-border-subtle`; the partners block is `bg-surface`; the active line is `bg-surface` with a `text-brand` icon and `aria-current="page"`.
- Top to bottom: brand lockup (links to the network's home), network switch (Hyperliquid / Elysium, `NetworkSwitch`), search field (`SearchTrigger variant="menu"`, Ctrl K), then the **only scrolling zone**: one line per section of the registry (`HL_SECTIONS`, hidden ones left out, never a sub-page) and the "Tools" group (Explorer, Learn, Wallet tracker, Alerts, All tools). The partners block (`SponsorCard`) sits below the scroll, so it is always visible. Line text 14 px (sections) and 13 px (tools), group label 12 px, nothing smaller.
- The HYPE line carries the live price move (`useSidebarBadges`); no other line carries a number.
- The list is fixed: there is no per-visitor reordering or hiding. While the Elysium network is active, the menu lists the Elysium pages and tools instead.

### Top bar and tab bar

- **Top bar** (`socle/TopBar.tsx`): `sticky top-0 z-30`, 52 px, `bg-base` with a bottom `border-subtle`. Left to right: the burger (phone only), the icon and name of where you are (the section, or the page group: Home, Explorer, Learn; or the tool), "updated HH:MM:SS UTC" **only when the page published a read time** (`useReportReadTime`, hidden on a phone, never a made-up time), a spacer, the Screen / Report switch **only on a page that has a Report**, then Donate, the display settings and the account controls, with the white Connect button last. **Signed in, under 761 px** (a phone, 390 or 360 px) the bar keeps the XP chip and the avatar and moves the heart, the display settings, the daily tasks, Telegram and Log out into one "More" menu (`socle/AccountControls.tsx`, `SignedInControls`): every function stays, none is more than two taps away, and the bar never scrolls sideways. From 761 px every control is in the bar. Signed out, the bar is the heart, the settings and Connect, which fit at 360 px.
- **Tab bar** (`socle/SectionBand.tsx`, the compact `SectionHeader`): `sticky top-[52px] z-20`, under the top bar, 44 px, aligned with the page content. Tabs come from the registry; one tab bar style exists in the site. A section with a single page shows none (the top bar already names it). Counts after a label are `.mono` 12 px.
- The network switch and the search field live in the side menu. The section switcher of the old tab bar is gone: Home is the brand lockup, and the other sections, Explorer and Learn are menu lines.
- An anchor or a focused field scrolls to below both bars (`scroll-padding-top` on `html`).

## 4. Card (central pattern)

### Container

```tsx
<Card className="overflow-hidden flex flex-col">…</Card>
```
- `<Card>` from `@/components/ui/card` — encodes `bg-surface` + `border border-border-subtle` + `rounded-lg`.
- Default padding: **none**. The content manages its own padding.

### Card head — `<CardHead>` (minimal, apply everywhere)

**One component**, `CardHead` from `@/components/common`. `TypedDataTable` (`title` prop) and `OverviewModule` both render it — never re-type the markup.

```tsx
<CardHead
  title="Round-trip trades"          // 13px, font-medium
  subtitle="Closed entry → exit"     // optional, 11px tertiary, truncates
  tag="48 trades"                    // optional plain figure, pinned right
  actions={<SourceBadge … />}        // optional right slot (DataStatus, Select, Button…)
  href="/market/…" viewAllLabel="All" // optional "All →" link, tertiary
/>
```

Renders `flex flex-wrap items-center gap-x-2 px-4 py-3 min-h-[44px] border-b border-border-subtle`. **No brand icon square, no pill chrome** (DS minimal, `DS_MINIMAL_SPEC.md` §A3). A `LIVE` state goes in `actions` as a `StatusBadge variant="success" dot`.

> All app cards now go through `<CardHead>` (2026-09-23 migration). Deliberate exceptions: dialog/popover headers, entity hero cards (`PublicReadListDetails`), Telegram state tiles, landing marketing tiles, `labs/*` mockups.

### Section sub-head (above grids)

```tsx
<SectionHead title="Network Pulse" subtitle="Real-time ecosystem metrics" href="/…" />
```
- `flex items-baseline gap-3 mb-1`.
- h2 `text-[14px] font-semibold text-text-primary`, subtitle `text-[11px] text-text-tertiary`, optional link `ml-auto`.

## 5. Tables

**Hard rule**: raw `<Table>` from `@/components/ui/table` is **forbidden outside `src/components/common/`** (ESLint). A table is **declared, not styled**: columns say *what* a cell is, the primitives decide *how* it looks. ESLint blocks hand-styled cells (`text-xs/sm`, `text-[Npx]`, `font-mono`, `white`, raw palettes inside a column `accessor`).

### 5.a — Page tables (`TypedDataTable`)

```tsx
<TypedDataTable<Row>
  title="Round-trip trades"                 // optional → <CardHead>
  subtitle="…" tag="48 trades"              // optional
  headerAction={<SourceBadge … />}          // optional, right of the head
  viewAllHref="/market/tracker" viewAllLabel="All traders" // optional "All →" link
  toolbar={<>…TableSearch, PillTabs variant="text", TableStat…</>} // optional, under the head (stays visible while loading)
  columns={[
    { key: "coin",  header: "Coin",  accessor: (r) => <ModuleAsset assetName={r.coin} name={r.coin} /> },
    { key: "side",  header: "Side",  accessor: (r) => <SideBadge side={toTradeSide(r.dir)!} /> },
    { key: "px",    header: "Price", type: "numeric", accessor: (r) => formatPrice(r.px, format) },
    { key: "pnl",   header: "PnL",   type: "change",  getSortValue: (r) => r.pnl, accessor: (r) => signedCompactUsd(r.pnl) },
    { key: "fees",  header: "Fees",  type: "fees",    accessor: (r) => compactUsd(r.fees) },
    { key: "amt",   header: "Amount", type: "numeric", tone: (r) => (r.out ? "danger" : "success"), accessor: (r) => fmt(r.amt) },
    { key: "age",   header: "Age",   type: "time",    accessor: (r) => formatAge(r.time) },
  ]}
  data={rows} getRowKey={(r) => r.id}
  isLoading={…} error={…}
  density="compact"                          // tab panels, previews, feeds · "comfortable" (default) for directories
/>
```

- **The table owns its surface**: it always renders its `<Card>`. Never wrap it in a `Card`/bordered `div`, never pass surface classes in `className` (only sizing: `max-h-[600px]`, grid placement). Filters, sub-tabs and totals go in `toolbar`; heading in `title`.
- **Densities**: `comfortable` = `px-4 py-3 text-[13px]`, `compact` = `px-3 py-2 text-[12px]`. Header: 10px uppercase `tracking-[0.08em]` tertiary, **no fill**. Hover `bg-surface-2/60`.

**Column types** (the accessor returns a formatted *value*, the table styles it):

| `type` | Look | Align |
|---|---|---|
| `numeric` | mono | right |
| `change` | mono, green/red from the sign of the raw value or `getSortValue(row)` | right |
| `fees` | mono, gold, medium | right |
| `rank` | mono 11px tertiary | right |
| `time` | mono secondary, nowrap | left (set `align`) |
| `code` | mono, wraps (field names, types, selectors in doc tables) | left |
| `address` | key accessor only — identicon + truncated mono | left |
| `text` / omitted | none — the accessor returns a **primitive** | left |

`tone: (row) => "success" | "danger" | "gold" | "brand" | "muted" | "primary"` colours a typed cell per row (e.g. a signed amount whose colour depends on direction). Never return a coloured `<span>` from a typed column.

**Cell primitives** (for untyped columns):

| Cell | Primitive |
|---|---|
| Token / entity name (+ sub-line) | `<ModuleAsset assetName name sub? />` (or `logo` for initials/identicon, `src` for a backend logo) |
| Figure + caption on 2 lines | `<CellValue value sub tone? subTone? align? />` |
| Long / Short / Buy / Sell | `<SideBadge side />` + `toTradeSide(raw)` |
| Status, method, flag | `<StatusBadge variant dot?>` (`success·buy·error·sell·warning·gold·info·neutral·inactive`) |
| Address / tx hash (+ copy) | `<AddressDisplay address href? external? showCopy? />` (mono, brand link; `external` = new tab) |
| Progress / share / long-short split | `<CellBar value tone? label? width? />` or `segments={[{value, tone}]}` |
| Toolbar total / balance | `<TableStat label value sub? tone? />` |
| Toolbar search | `<TableSearch value onChange placeholder debounceMs? />` (controlled; `debounceMs` when the query hits the network) |

Number/date formatting always from `@/lib/formatters/*` (`compactUsd`, `signedCompactUsd`, `formatPrice`, `formatNumber`, `formatDateTime`, `formatAge`…).

### 5.b — Compact table cards (`ModuleTable`)

**`ModuleTable` is THE primitive for any compact table rendered inside a card** (leaderboards, live feeds, recent activity) — usually inside `<OverviewModule>`:

```tsx
<OverviewModule title="Top Vaults" tag={`${compactUsd(totalTvl)} TVL`} href="/explorer/vaults" viewAllLabel="All">
  <ModuleTable density="compact" columns={[{ header: "Vault" }, { header: "APR", width: 80 }, { header: "TVL", width: 88 }]}>
    {rows.map((v) => (
      <ModuleTableRow
        key={v.address}
        href={`/explorer/vaults/${v.address}`}
        cells={[
          <ModuleAsset key="v" logo={initials(v.name)} name={v.name} />,
          <span key="apr" className="mono text-success">{v.apr.toFixed(1)}%</span>,
          <span key="tvl" className="mono text-text-secondary">{compactUsd(v.tvl)}</span>,
        ]}
      />
    ))}
  </ModuleTable>
</OverviewModule>
```

- Header without fill, `tracking-[0.08em] font-medium`; cells `px-3 py-2 text-[12.5px]` (`compact`: `py-1.5`); hover `bg-surface-2/60`.
- Column widths live **once** on `columns[].width` (`<colgroup>`). **Never** hand-roll `grid-cols-[Npx_…]` (ESLint).
- With a `width` the table is `table-fixed` and cells are `overflow-hidden`: a value wider than its column is **cut with no ellipsis**, and widths adding up to more than the card make it scroll sideways (`visual-check` does not flag that scroll). Size each column for the longest value its formatter can print, not today's data; leave free text (names, methods) without a `width` so it takes the room left and truncates with a `title`; check the sum against the card at every breakpoint and drop secondary columns with `columns[].className`.
- **Never** put `TypedDataTable` inside a card — it has its own.
- `ModuleTableRow` cells are the one place where `<span className="mono …">` figures are the documented idiom.
- A column the reader can sort by puts its sort button in `header` and passes `ariaSort` (`"descending"`…): the `<th>` carries it.
- A label → value sheet (settings, decoded fields) is not a table: a `<dl>` of `flex` rows, `dt` in `text-text-tertiary`, `dd` holding the value (Elysium network and contract decoder).

### 5.c — Token avatars (HL CDN)

Two primitives, one source of truth (`getTokenIconUrl`).

#### `<TokenAvatar>` — inline coin badge (use everywhere)

The standalone "small coin badge" for tables, feeds, modal headers, anywhere outside the leaderboard cell pattern.

```tsx
<TokenAvatar assetName="BTC"          size="md" />   /* perp     */
<TokenAvatar assetName="HYPE_spot"    size="lg" />   /* spot     */
<TokenAvatar assetName="xyz:BRENTOIL" size="sm" />   /* HIP-3    */
<TokenAvatar assetName="USDC" kind="spot" />          /* force spot lookup */
```

Sizes: `xs` (16px), `sm` (18px), `md` (20px, default), `lg` (24px). Always `rounded-md`, neutral fallback (`bg-surface-2 text-text-secondary`). On load failure, falls back to 2 uppercase initials via `getTokenInitials`.

**Never** roll your own `<Image src=… onError=…>` inline — go through `<TokenAvatar>` so HL CDN naming and the fallback look stay consistent.

#### `<ModuleAsset>` — leaderboard cell (`avatar + name + sub`)

The **single "name + avatar" cell** used in leaderboard cards.

**Preferred** — let `ModuleAsset` fetch the Hyperliquid CDN icon for you:

```tsx
<ModuleAsset assetName="BTC"            name="BTC"          />   /* perp     */
<ModuleAsset assetName="HYPE_spot"      name="HYPE"         />   /* spot     */
<ModuleAsset assetName="xyz:BRENTOIL"   name="BRENTOIL"     />   /* HIP-3    */
```

`assetName` is resolved against `https://app.hyperliquid.xyz/coins/{assetName}.svg` via the canonical helper `getTokenIconUrl` (`src/lib/tokenIconUrl.ts`). On 404 or network error the avatar falls back to 2 uppercase initials. The `xyz:` prefix is preserved verbatim; `_spot` / `_USDC` suffixes pass through.

**Escape hatch** — pass arbitrary content via `logo`:

```tsx
<ModuleAsset logo={'AB'}              name={displayName} />   /* 2-initials   */
<ModuleAsset logo={<Image src={…} />} name={displayName} />   /* custom image */
```

Avatar: `<TokenAvatar size="lg">` (24px, `rounded-md`, neutral `bg-surface-2` fallback) — `src` passes a backend logo. `logo` renders in the same neutral square. The `name` label is `text-[12.5px] font-medium`, `sub` is `mono text-[10px] text-text-tertiary`. Used in **both** `ModuleTable` rows and `TypedDataTable` name columns.

**Never**:
- re-implement a custom avatar (square, circle, anything else) inside a leaderboard card — use `<ModuleAsset>` or `<TokenAvatar>`;
- use `<TokenIcon>` (legacy cyan-on-navy circle) inside a leaderboard card;
- hand-build the HL CDN URL inline — always go through `getTokenIconUrl` so spot/HIP-3 conventions stay consistent.

## 6. Charts

The V4 chart system is split between **5 generic primitives** (`common/charts/`), **2 domain-specific custom SVGs**, and **one LWC factory** for TradingView candlesticks. Pick by use case from the decision table below — don't invent a chart layout from scratch.

### 6.1 Pick the right primitive

| Use case | Primitive | Tech |
|---|---|---|
| Mono-series time series (single line + area) | `<AuroraAreaChart>` | Recharts |
| Multi-series time series, dual-axis | `<MultiSeriesAreaChart>` | Recharts |
| Histogram per time bucket (per-bar colors) | `<AuroraHistogramChart>` | Recharts |
| Inline micro-curve in a stat cell | `<Sparkline>` | Inline SVG |
| **Top-N + Rest donut** (concentration) | **`<DonutTopN>`** | Recharts |
| **Top-N ranking with animated bars** | **`<FlowGrid>` + `<FlowBar>`** | CSS + Framer Motion |
| Candle / OHLC + volume (trading) | `createLwcChartOptions()` + `createChart` | `lightweight-charts` |
| Cumulative dual-line (Long/Short cumul) | Domain SVG — see `LiquidationsPanel` | Inline SVG |
| Bipolar mirror bar (in/out 24h) | Domain SVG — see `BridgeFlow` | Inline SVG |
| Probability bar Yes/No (HIP-4 outcome) | `Hip4OutcomeBar` (domain primitive) | CSS |

Anything else (heatmap, scatter, bubble, radar, …) doesn't exist yet — don't add it speculatively. **Rule**: a new primitive lands when ≥ 2 callers will use it.

### 6.2 Color conventions (semantic)

Always source from `chartPalette` (`@/components/common`). Hardcoded hex blocked by ESLint, with `chartTheme.ts` as the only authorized SSOT.

| Token | Semantic | Examples |
|---|---|---|
| `chartPalette.accent` (cyan `#83E9FF`) | Primary volume, neutral positive signal, deposits | Bridge TVL, builder volume |
| `chartPalette.gold` (`#F9E370`) | Fees, premium accent | Builder fees, dashboard fees |
| `chartPalette.violet` (`#A78BFA`) | **Open Interest**, secondary metric on a dual-bar chart | `Hip4MarketsFlowChart` OI column |
| `chartPalette.success` (`#1FA85B`) | Long, buy, deposit, win | TWAP Buy, liquidations Long, bridge in |
| `chartPalette.danger` (`#E53E3E`) | Short, sell, withdraw, loss | TWAP Sell, liquidations Short, bridge out |
| `chartPalette.multiSeries[0..7]` | Categorical (donut slices, stacked bars) | `DonutTopN`, `Hip4MarketShareChart` |

`chartPalette.success` / `chartPalette.danger` match the V4 Tailwind tokens `text-success` / `text-danger` exactly — use them inside any SVG that sits next to a UI element so the directional color is identical.

### 6.3 Animation reference — Builders style

Two animations are reused everywhere through `FlowGrid` and `DonutTopN`:

- **Container entrance**: `opacity 0 → 1`, `y 8 → 0`, `delay 0.15s`, `duration 0.35s`.
- **Row stagger**: `opacity 0 → 1`, `x -4 → 0`, **`delay = index * 0.03s`**, `duration 0.25s`.
- **Bar fill**: `width 0% → ratio·100%`, `duration 0.6s`, `ease "easeOut"`, **`delay = index * 0.03s`** (synced with row).
- **Donut hover**: ActiveArc Sector `+8px` + halo ring `+10/+13` opacity `0.45`. Drop-shadow filter `0 0 14px {color}aa` on the active slice, `transition: filter 0.25s ease`.

When in doubt, copy `BuildersFlowChart` / `BuildersOverviewChart` as the reference render.

### 6.4 `<DonutTopN>` — Top-N + Rest donut

```tsx
<DonutTopN
  data={slices}                  // { key, name, value, color }[]
  size={220}                     // px, square
  innerRadius={0.62}             // ratio
  outerRadius={0.88}             // ratio
  paddingAngle={2}
  variant="active-arc"           // "active-arc" (default, Builders ref) | "dim-others"
  useGradient                    // radial gradient fill (default true)
  activeGlow                     // drop-shadow on hover (default true)
  activeIdx={activeIdx}          // controlled hover index
  onActiveChange={setActiveIdx}  // controlled hover setter
  center={<CenterLabel … />}     // absolute content over the donut
/>
```

The donut owns the Recharts plumbing (gradients, ActiveArc, drop-shadow). The card-head + center label + legend are rendered by the consumer (kept outside so each card stays free to layout around the donut).

**Migrations done**: `BuildersConcentrationCard` (`variant="dim-others"`, no gradient), `BuildersOverviewChart` (`active-arc`, gradient + glow), `Hip4MarketShareChart` (`active-arc`, gradient + glow).

### 6.5 `<FlowGrid>` + `<FlowBar>` — Top-N ranking with animated bars

```tsx
<FlowGrid
  rows={top}
  rowKey={(r) => r.builder}
  onHoverChange={setHoverIdx}
  columns={[
    { header: "#",      width: 20,    align: "right", render: (_, i) => <Rank i={i} /> },
    { header: "Builder", width: 80,                    render: (r) => <Name … /> },
    { header: "Volume",  width: "1fr",                  render: (r, i) => (
      <FlowBar
        ratio={(r.totalVolume ?? 0) / maxVol}
        delay={i * 0.03}            // synced with FlowGrid row stagger
        variant="solid"             // Builders reference
        color={chartPalette.accent}
        minVisiblePct={6}           // always visible even when ratio = 0
        label={compactUsd(r.totalVolume ?? 0)}
      />
    )},
    …
  ]}
/>
```

`<FlowBar>` has two visual variants:

- **`solid`** (Builders reference) — solid `chartPalette.accent` fill, label inside the bar.
- **`gradient`** (Hip-4 reference) — `linear-gradient(90deg, rgba(color, αlow), rgba(color, αhigh))`, alpha varies with `ratio`. Use it when a second metric (e.g. Open Interest) sits next to a primary volume bar.

`direction="rtl"` mirrors the bar (used by `Hip4MarketsFlowChart` to right-align the volume bar so it visually feeds into the OI bar to its right).

**Migrations done**: `BuildersFlowChart` (solid brand fill), `Hip4MarketsFlowChart` (gradient cyan vol + gradient violet OI). ESLint now blocks reintroducing inline `grid-cols-[Npx_…_…]` flow tables — go through `FlowGrid`.

### 6.6 LWC (`lightweight-charts`) — `createLwcChartOptions()`

Single entry point for any production LWC chart. The factory deep-merges your overrides into `lwcDefaults` so layout / grid / crosshair / scale defaults stay consistent.

Import it **by path** — `import { createLwcChartOptions } from "@/components/common/charts/lwcTheme"` — not from the `@/components/common` barrel: `lwcTheme.ts` pulls the `lightweight-charts` runtime, which must stay out of the app shell (the barrel is imported by the sidebar/header).

```ts
const chart = createChart(container, createLwcChartOptions({
  layout: { background: { type: ColorType.Solid, color: "transparent" } },
  rightPriceScale: { scaleMargins: { top: 0.08, bottom: 0.26 } },
  timeScale: { rightOffset: 8, barSpacing: 8 },
}));
```

**Never** call `createChart()` with a raw inline config in production. The only LWC chart in production today (`TradingViewChart`) consumes the factory. The lab demo (`QuantumCandleChart` in `labs/`) is intentionally exempt.

### 6.7 Anti-mix rule

Don't stack more than 3 series of **different natures** (flow vs stock) on the same chart. When you have 4 disparate metrics (Liquidations, Fees, Bridge TVL, Stablecoins), prefer a **tab selector** over a 4-series overlay — readability collapses otherwise.

### 6.8 Sparkline — quick reference

```tsx
<Sparkline data={feeTrend} color={chartPalette.gold} height={20} className="mt-auto pt-2" />
```

Used inside `StablecoinsCard`, `Hip4GlobalStatsStrip`, vault detail commission timeline. No axis, no tooltip — meant to be a glanceable micro-trend, never the primary chart. Lives in `common/` (shared primitive) and is re-exported from `dashboard/` for backwards compatibility.

### 6.9 `<StackedShareBar>` — proportional split bar

A single horizontal track split into proportional colored segments (Buy vs Sell share, N-outcome composition). Distinct from `<FlowBar>` (one fill vs a track) and `<Progress>` (single value, fixed brand gradient): it renders the **relative split** of several parts.

```tsx
<StackedShareBar
  height={10}
  segments={[
    { value: buy,  colorClass: "bg-success", label: `Bought ${compactUsd(buy)}` },
    { value: sell, colorClass: "bg-danger",  label: `Sold ${compactUsd(sell)}` },
  ]}
/>
```

Prefer `colorClass` (a `bg-*` token) so the bar stays on-token; `color` (explicit, e.g. a `chartPalette` entry) is available for multi-series. Lives in `common/charts/`. Used by `Hip4PositioningBar` (observed trade-flow split).

### 6.10 `<DataStatus>` — freshness cue (live dot / updated + refresh)

The single data-freshness affordance for any card. Lives in the card-head action slot (the `ml-auto` corner) or a `<PageHeader>` `actions` slot. Two variants:

```tsx
// WebSocket-pushed data -> green pulsing "Live" dot (muted "Offline" when down).
<DataStatus variant="live" connected={wsConnected} />

// Polled data -> "updated Xs ago" (self-ticking) + optional manual refresh.
// `stale` (last refresh failed, previous data kept) adds a gold dot.
<DataStatus variant="polled" updatedAt={dataUpdatedAt} stale={isStale}
            isRefreshing={isRefreshing} onRefresh={refetch} />
```

Wire the `polled` variant straight to `useDataFetching` (`dataUpdatedAt` / `isRefreshing` / `isStale` / `refetch`). A failed refresh never replaces loaded data with an error: `useDataFetching` keeps the data and sets `isStale` (its `error` is published only when there is nothing to show), and `TypedDataTable` renders `<ErrorState>` only when it has no rows (pass `stale={isStale}`: with rows, a slim "could not refresh" notice sits above them). Wrapper hooks forward `isStale`, and every health cue reads it: `sourceStatus(error, isLoading, isStale)` turns the `SourceBadge` red, a live dot gets `connected={!error && !isStale}`. Cards follow the same rule: `error && rows.length === 0`. `updatedAt` is optional: omit it and the component shows just the refresh button (`refetch` is exposed by ~all domain hooks; `dataUpdatedAt` by fewer — surface it in the hook when you want the timestamp). Rule of thumb: **one indicator per live surface** — per-card on a mixed page (dashboard), a single page-level chip when the whole page shares one live source (`/market/perpdex`, token pages). Don't stack redundant dots. Lives in `common/`.

### 6.11 `<SourceBadge>` — third-party data credit + route health

Tiny credit for a card whose data comes from an external provider. 10px `text-text-tertiary`, 12px logo from `public/`, external link on hover, and a **health dot** for the upstream route. Sits **left of `<DataStatus>`** in the card-head `ml-auto` corner, a `<PageHeader>` `actions` slot, an `OverviewModule` `actions` slot, a `TypedDataTable` `headerAction`, or a `<KpiRibbon header={{ actions }}>` strip.

| `source` | Upstream |
|---|---|
| `hyperfolio` | `/hyperfolio/*` proxy (HyperEVM wallets, yields) |
| `hypurrscan` | `api.hypurrscan.io` (deploys, TWAP, holders, stablecoins, past auctions) |
| `defillama` | `api.llama.fi` + `/defillama/*` proxies (bridge, fundamentals, project metrics) |
| `hypedexer` | `/indexer/*` proxy (vaults, builders, HIP-3/4, wallet performance, trades, EVM) |

```tsx
<SourceBadge source="hypedexer" status={sourceStatus(error, isLoading)} />
// several routes of one provider behind one card:
<SourceBadge source="hypedexer" status={combinedSourceStatus(feedA, feedB)} />
```

`ok` → green, `error` → red (pulsing), `loading` → muted. `sourceStatus(error, isLoading)` / `combinedSourceStatus(...feeds)` derive it from the hooks that hit the upstream — never from "is there data" (an empty wallet is still a healthy route). One badge per card per provider; a card that self-hides on error passes `status="ok"`. Replaces ad-hoc "via X" / "Data by X" text. Hyperliquid's own API/RPC is not credited (it is the chain, not a third party). Lives in `common/`.

## 7. Composition patterns

Generic composition patterns, **applicable everywhere** in the app (dashboard, market, explorer, …). The DS encodes composition; domains consume it.

### 7.a — Compact table card (leaderboard / feed / activity)

**The** pattern for any compact table inside a card — regardless of domain. Source: `src/components/common/OverviewModule.tsx`. Full API and examples in §5.b.

Building blocks:

- `<OverviewModule title subtitle? tag? actions? href viewAllLabel>` — wrapper rendering `<CardHead>` (§4). For a custom body under a standard head, use `<Card>` + `<CardHead>` directly.
- `<ModuleTable columns density?><ModuleTableRow cells href? prefetch? /></ModuleTable>` — the table itself. **One single source of truth for column widths** (`columns[].width`), header and rows stay pixel-aligned through `<colgroup>`. Two densities: `comfortable` (default, leaderboards) and `compact` (feeds, recent activity). Rows of a live stream pass `prefetch={false}`: Next prefetches every link that enters the viewport, so a feed adding rows every second fires two requests per new row.
- `<ModuleAsset assetName name sub />` — standard asset cell (see §5.c).
- `<ModuleRow rank logo name sub stats={[{label,value}]} href? />` — alternative "leaderboard list" layout (no table, explicit ranks). Use when a header-less layout makes more sense.
- `<ModuleSubhead>HIP-3 Perp DEXs</ModuleSubhead>` — body subtitle inside a module.

**Uniformity guarantee**: every compact table card shares pixel-perfect card-head, avatar, row height, hover color, column edges and `View all` link. ESLint blocks reintroducing hand-rolled `grid-cols-[Npx_…_…]` table layouts (§5.b hard rules).

### 7.b — KPI ribbon

Horizontal strip of stat cells. **Consume the `<KpiRibbon>` primitive** (`@/components/common`) — do not hand-roll the strip. The dashboard `LiveStrip`, `VaultsKpiStrip`, `Hip4GlobalStatsStrip` and `NetworkPulse` all go through it.

```tsx
<KpiRibbon
  columns="grid-cols-2 sm:grid-cols-4"        // optional; defaults by cell count
  cells={[{ label, value, sub?, tone?, sparkline? }]}
/>
// Grouped ribbons (e.g. NetworkPulse): stack <KpiRibbon header={{label, helper, actions?}}> in space-y-* — `actions` is the right-pinned slot for a <SourceBadge>.
```

The primitive locks the look (the recipe below); callers pass data only.

- Container: `grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-N gap-px bg-border-subtle border border-border-default rounded-lg overflow-hidden`.
- Cell: `bg-surface hover:bg-surface-2 px-4 py-3 flex flex-col` — uppercase label `text-[10.5px]` + value `.mono text-[20px] font-semibold`.
- `tone`: `default | gold | success | danger | muted` (semantic token, never raw hex; `muted` = `text-text-secondary`, for a figure read second to its neighbour, e.g. fully diluted next to market cap).
- Optional sparkline at the bottom of the cell via `mt-auto pt-2` (only if the API exposes a real series).
- **Inside a card**, use `size="compact"`: cells `px-3 py-2.5`, label `text-[10px]`, value `.mono text-[16px] font-semibold`, sans-serif `sub` caption. Under a `<CardHead>` pass `bordered={false}` (the card is the frame); in a card body, `bordered={false} className="mt-3 rounded-md overflow-hidden"` keeps the hairlines without a second border.

```tsx
<KpiRibbon
  size="compact"
  bordered={false}
  columns="grid-cols-2 sm:grid-cols-4"
  cells={[{ label: "Gross fees", value: compactUsd(fees), sub: "what users paid" }, …]}
/>
```

### 7.c — Card grids (equal height)

- **No `items-start`** on rows of paired cards (`grid-cols-2`, `grid-cols-3`) → cards stretch to equal height (default `stretch`). Components designed to stretch (`flex-1` on the main section, `mt-auto` on footers) fill in correctly.
- `items-start` is reserved for asymmetric main+aside layouts (e.g. main chart + shorter right column).
- **Short list next to a taller card**: don't leave a hole (`items-start`) and don't stretch a blank card. Let the row stretch, give the short card `h-full flex flex-col` (and its grid wrapper `flex flex-col`), and wrap its list in `<RowFillList>` (`@/components/common`): from `lg` the list fills the height the neighbour sets without adding to it, so it shows more real rows; below `lg` it scrolls in a fixed height. Fetch more rows than fit; the `.fade-bottom` mask hides the cut row. Use `.fade-bottom` on any fixed-height scroll list for the same reason.
- Check with `node scripts/ux-audit.mjs <route>`: it reports dead space inside grid items, uneven rows, clipped text, horizontal overflow and leftover placeholders at 1440/1024/375.

### 7.d — Outcome row (prediction markets)

`<OutcomeRow>` (`@/components/common`) — the canonical "labelled probability bar": colored dot + label, optional volume + implied %, and a thin progress bar underneath. Consolidates the two predecessors it replaces (the Hip-4 card `ProbRow` + `Hip4OutcomeBar`).

```tsx
<OutcomeRow
  label="Yes" pct={62} variant="success"          // success | danger | brand (token)
  // …or color={chartPalette.multiSeries[i]}       // explicit color → multi-outcome (overrides variant)
  volume={vol}
  selected={coin === activeCoin}                   // optional → selectable button (active ring)
  onSelect={() => setActiveCoin(coin)}
/>
```

- Color: `variant` (semantic token — Yes/No/brand) OR `color` (explicit, multi-series). `color` wins.
- `onSelect` turns the row into a selectable button. Used by `Hip4OutcomeList` (binary / versus / ladder variants — one template per market type).

### 7.e — Delete confirmation dialog

`<DeleteConfirmDialog>` (`@/components/common`) — the canonical destructive-action confirm: `Dialog` + danger warning row (`AlertCircle`) + Cancel / Delete footer with built-in loading label. Consolidates the three predecessors (wallet, wallet-list, public-goods delete dialogs). Do not hand-roll delete confirms.

```tsx
<DeleteConfirmDialog
  open={open} onOpenChange={setOpen}
  title="Delete Wallet"
  description={<>The wallet <span className="font-semibold">{name}</span> will be permanently deleted.</>}
  confirmLabel="Delete"          // optional, default "Delete"
  isLoading={isDeleting}
  onConfirm={handleDelete}
/>
```

### 7.f — Loading skeletons

`<Skeleton>` / `<SkeletonCard>` / `<SkeletonGrid>` (`@/components/common`) — the canonical loading placeholders. Token-only shimmer (`bg-surface-2` + `animate-pulse`, never raw hex/`bg-white/x`). Do not hand-roll `animate-pulse` blocks.

- `<Skeleton className />` — base shimmer block, sized via `className` (`h-4 w-1/2`).
- `<SkeletonCard avatar? lines? />` — card-shaped placeholder mirroring the `<Card>` chrome (`bg-surface border-border-subtle rounded-lg`), so the loading → loaded swap doesn't shift the layout.
- `<SkeletonGrid count? columns? gap? avatar? lines? />` — a responsive grid of `SkeletonCard`s; replaces the `grid + map` boilerplate every card-grid loading state re-implements. **Match `gap`/`columns` to the real grid** so nothing jumps.

```tsx
{isLoading
  ? <SkeletonGrid count={6} gap="gap-6" />
  : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{cards}</div>}
```

### 7.g — Page header and back link

`<PageHeader>` (`@/components/common`) is the one page title block: `title`, optional `titleQualifier` (muted words after the h1), `description`, `actions` (right slot: `<DataStatus>`, `<SourceBadge>`, selectors) and `children` (content stacked under the title). A detail page links back to its list with `back`:

```tsx
<PageHeader
  back={{ href: "/market/builders", label: "Builders" }}   // renders "← Builders"
  title={name}
  actions={<DataStatus variant="live" connected={wsConnected} />}
/>
```

The back link is 12.5px `text-text-secondary`, hover primary, `.focus-ring`. Never hand-roll it; `breadcrumb` stays for a free-form trail (several levels).

## 8. Services — 4-layer architecture

```
src/services/<domain>/
├── api.ts            (Layer 1 — HTTP via withErrorHandling + get/post/del/...)
├── types.ts          (Layer 2 — TS interfaces)
├── hooks/
│   └── useX.ts       (Layer 3 — useDataFetching)
└── index.ts          (barrel)
```

### Rules

1. **`withErrorHandling`** wraps every HTTP call (descriptive context required).
2. **Centralized helpers** `get / post / put / del / patch` from `@/services/api/axios-config`. For external APIs (Hypurrscan, DefiLlama) use `getExternal / postExternal`.
3. **`useDataFetching<T>`** is the base for every fetch hook — handles cache, retries, refresh interval.
4. No `any`. Everything is typed.

### Refresh intervals

| Data type | refreshInterval |
|---|---|
| Real-time (orderbook, fills) | `10000` (10 s) |
| Normal (stats, market) | `30000` (30 s) |
| Static / historical | `60000`–`300000` |

## 9. Formatters & helpers

Everything lives in `@/lib/formatters/numberFormatting.ts` and `dateFormatting.ts`.

- `compactUsd(n, opts?)` — `$1.2M / $3.4B / $42 / —` (handles `null/NaN`, negative-aware).
- `compactHype(n, opts?)` — same shape as `compactUsd` without the `$` (caller appends ` HYPE`).
- `compactCount(n, opts?)` — integer counts (followers/holders/depositors): `1.2M / 4.5K / 123 / —`.
- `formatPct(n, opts?)` — percentages: `12.3%`, `+12.3%` with `signed` (`+` on zero and up, like `signedCompactUsd`). `n` is a ratio by default (`0.123`); pass `from: 'percent'` when it is already in percent units (`12.3`). `decimals` (default 1), `fallback` for null/NaN (default `—`).
- `formatNumber(value, format, opts)` — locale-aware (`'US' | 'EU' | 'FR' | 'PLAIN'`).
- `formatPrice(value, format)` — adaptive decimals based on magnitude (sub-cent → 6, $1+ → 2, $1000+ → 0).
- `formatMetricValue(value, opts)` — display formatter for KPI ribbons.
- `formatLargeNumber(value, { prefix, decimals })` — chart Y axis.

Formats of the data panels (rebuilt pages, `socle/`), fixed to en-US whatever the visitor's number-format setting is, because a figure must read the same in a panel, a Capture and a Report. An absent value (`null`, `undefined`, `NaN`) gives `""`, never `0`; `DataTable` then draws a muted dash whose title says why the value is absent (the column's `absent`), so a cell is never left blank.

- `formatUsdFigure(n, { signed? })`: `$18.84B`, `$430.2M` (10M and up), `$6.73M` (under 10M), `$205K`, `+$27.5M`.
- `formatShare(part, whole, { decimals? })`: `34%` (0 decimals by default); a non-zero share under 0.5% reads `<1%`; a whole of 0 gives an empty cell. Pass `whole = 1` for a ratio.
- `formatPoints(points, { signed?, fallback? })`: a gap between two rates in percentage points, one decimal, grouped (`45.4`, `+2.1`); an empty value gives the fallback.
- `formatFundingYear(hourlyRate)`: the hourly rate times 8,760, signed, one decimal (`+11.0%`). `formatBasisPoints(ratio, { decimals?, signed? })`: `+34.6` (premium) or `0.11` (cost, `signed: false`).
- `formatMarketPrice(n)`: no currency sign, thousands grouped; 0 decimals from 10,000 (`58,004`), 2 from 100 (`128.54`), 3 from 1 (`25.313`), 5 below 1 (`0.28248`).
- `formatCount(n)`: an integer with grouped thousands (`15,892`).
- `formatShareFine(part, whole)`: a share with one decimal (`21.2%`) and `<0.1%` for a part that rounds to nothing: tables where most rows are small.
- `formatRatio(ratio)`: a ratio already worked out, 2 decimals (`1.88x`, volume over open interest); `formatMultiple(value, reference)` divides two amounts and keeps 1 decimal.

`scripts/check-formats.mjs` runs the 30 cases of these formats (`node scripts/check-formats.mjs`, Node 22+): the repo has no test runner, this is the check.

Token-icon helpers in `@/lib/tokenIconUrl.ts`:

- `getTokenIconUrl(assetName, kind?)` — single source of truth for the HL CDN URL. Handles `xyz:` (HIP-3), `_spot` / `_USDC` (spot), and bare tickers (perp). When the backend already returns a `logo: string` field on a row (perp / spot via `/market/...`), use that — only build the URL yourself when the source doesn't expose one (HIP-3 indexer, liquidation feed, …).
- `getTokenInitials(assetName)` — 2-letter fallback used by `ModuleAsset` and inline coin icons on icon load error.

**Never** re-implement these locally — enforce via review.

## 10. ESLint guardrails

- `no-restricted-syntax` — **forbids hardcoded hex** in `text-*` / `bg-*` / `border-*`; use a Tailwind token or `chartPalette.*`.
- `no-restricted-syntax` — **forbids hand-rolled table grid layouts** (`className="… grid-cols-[Npx_…_…_…]"` with 3+ tracks and a `px` width). Use `<ModuleTable>` (§5.b) — its `columns` prop owns widths once and propagates them to both header and rows via `<colgroup>`. 2-col page-shell layouts (`grid-cols-[1fr_2fr]`, `grid-cols-[280px_1fr]`) stay allowed.
- `no-restricted-imports` — **forbids `@/components/ui/table` outside `common/`**. Forces `TypedDataTable`.
- `no-restricted-syntax` — **forbids the hand-rolled KPI strip** (a `className` carrying both `gap-px` and `bg-border-*`). Use `<KpiRibbon>` (§7.b), `size="compact"` inside a card. Exempt: `KpiRibbon.tsx` itself and the labs showcases.
- `no-restricted-syntax` — **forbids the shadcn `<CardTitle>` / `<CardDescription>`**: card heads go through `<CardHead>` (§4). `CardHeader` / `CardContent` / `CardFooter` stay allowed (density wrappers). Exempt: the labs showcases.
- `no-restricted-syntax` — **forbids `<StatsCard>`** (retired): a key figure is a `<KpiRibbon>` cell (§7.b). Exempt: the labs showcases.
- `no-restricted-syntax` — **forbids a `data-[state=active]:` recipe in a consumer's `className`**: the active tab look comes from `<TabsList size>` / `<TabsTrigger size>` or `<PillTabs>`. Exempt: the HIP-4 static doc chapters (`components/hip4/**`) and the labs showcases.
- `no-restricted-syntax` — **forbids a raw `<table>`**: use `<ModuleTable>` in a card or `<TypedDataTable>` for a page (§5). Exempt: `components/ui/**` (the table primitive) and the labs showcases.
- `no-restricted-syntax` — **forbids a local percent helper**: a function named `pct`, `fmtPct`, `fmtSignedPct`, `signedPct`, `formatPct` or `formatPercent` in `src/components` / `src/app`. Use `formatPct` (§9). Numeric variables named `pct` stay allowed. Exempt: the labs showcases.
- `no-restricted-syntax`: **forbids text under 12 px in the new folders** (`src/components/socle/**`, `src/components/sections/**`, `src/app/(app)/socle/**`): `text-2xs`, `text-xs` and `text-[Npx]` with N under 12, in any string (so also inside `cva()` / `cn()`). Legacy folders are not affected.
- The migration locks live in `MIGRATION_LOCKS` in `eslint.config.mjs`; an exemption block lifts only the lock its files legitimately break (`lockRules("rawTable")`, …).

## 11. Honest constraints (learned during the refactor)

Documenting these limits to avoid running into them again:

- **No per-KPI history** in the API for most metrics (global volume, OI, users, market cap…). So no sparkline / delta on the dashboard's live KPI strip — **value only, homogeneous**. The only exceptions are metrics that DO have a real time series (fees, stablecoins, bridge TVL, liquidations).
- **Hypedexer is unstable** — the `api.hypedexer.com` API can return **402 Payment Required** on all its endpoints (`/indexer/*`, `/liquidations/recent`, `/liquidations/analytics/stats`). Any component that depends on it must degrade gracefully.
- **`/liquidations/recent` returns ~20% corrupted `time_ms`** (values around 3.5e12 = year 2082) while the ISO `time` field stays reliable. Always reparse via `Date.parse(time + "Z")` with a `time_ms` fallback; never sort or bucketize on `time_ms` directly (see `LiquidationsPanel.getLiqTimeMs`).
- **Robust time-series sources** (don't depend on hypedexer):
  - `/liquidations/historical/chart` — local DB, up to **90 days**, adaptive granularity.
  - `/market/fees/raw` — Hypurrscan, full fee history.
  - `/market/stablecoins/history` — DefiLlama, stablecoin supply.
  - Hypurrscan `/spotUSDC` — on-spot supply series per stablecoin (the hook reads USDC, USDT0 and USDE; a stablecoin that is no longer issued is ignored) + holders.
  - DefiLlama `hyperliquid-bridge` — historical Bridge TVL.
  - Hyperliquid `info` `candleSnapshot` — OHLCV per token.
- **Charts to avoid**: anything that only depends on hypedexer (HIP-3 OHLCV, funding history, vault snapshots, etc.) until the subscription is stabilized.

## 12. Index of V4 primitives & components

### Primitives (`src/components/common/`)
- `TypedDataTable`, `Column<T>`, `CellTone` — tables (standalone pages, see §5.a).
- `CardHead` — the one card header (see §4).
- `CellValue`, `CellBar`, `SideBadge` + `toTradeSide`, `TableStat`, `TableSearch` — table cell / toolbar primitives (see §5.a).
- `TokenAvatar` — inline HL-CDN token badge (see §5.c). Single source for any "small coin icon" outside leaderboard cells.
- `LiquidMark` — the Liquid Terminal mark as inline SVG, two-tone or `currentColor` (see §13). Use instead of `<Image src="/logo.svg">`.
- `DataFlow` — decorative streamline field poured from one origin (see §13).
- `AuroraAreaChart`, `AuroraHistogramChart` — Recharts wrappers, mono-series / histogram (see §6.1).
- `DonutTopN` — Recharts donut "Top N + Rest" with hover ActiveArc (see §6.4).
- `FlowGrid` + `FlowBar` — Top-N ranking with animated bars, Builders-style stagger (see §6.5).
- `chartTheme.ts` — SSOT for chart colors (no runtime imports — safe to import anywhere).
- `lwcTheme.ts` — `createLwcChartOptions()` LWC factory (see §6.6), imported by path only.
- `AuroraAreaChart` — standard single-series chart.
- `MultiSeriesAreaChart` — dual-axis multi-series chart (lives in `@/components/dashboard/chart`, but usable outside the dashboard).
- `chartPalette` — chart palette (cyan, gold, violet, down, multiSeries[0–7]).
- `PeriodSelector`, `useChartPeriod` — period selector, and the chart-toolbar view toggle: `variant="aurora"` next to the period one, with icon `labels` and an `ariaLabels` map (accessible name + tooltip). Never hand-roll the segmented track.
- `PageHeader`, `PageSection` — page header.
- `TimeframeTabs`, `PillTabs` — tabs.
- `LoadingState`, `ErrorState`, `EmptyState`, `ChartLoading`, `ChartEmpty`, `ChartError`.
- `StatsCard`.
- `Num` — tabular numeric display primitive.
- `TokenIcon` — **legacy** (cyan-on-navy circle). Kept for legacy pages. **Do not use inside a leaderboard card** — always go through `<ModuleAsset>`.

### Foundation (`src/components/socle/`)
Home of the new primitives of the redesign (top bar, section header, Screen / Report, panel, Capture, tutorial, bell, track button). They are additive: nothing in `common/` or `ui/` is removed. New folders follow the 12 px floor and the `rounded-panel` / `rounded-control` radii (§2). `socle/demo/` builds the hidden `/socle` page (`noindex`, absent from the menu and the sitemap, 404 when `VERCEL_ENV` is `production`, visible on previews and locally); each brick adds its own block to it.

#### Header band: `SectionHeader`, `SectionTabs`

`<SectionHeader section={group} title? onHelp? photo? activeHref? counts? />` is the band under the top bar. `section` is an entry of the registry (`sidebar-config`); the tabs come from it, the current one carries `aria-current="page"` with a 2 px `brand` underline, a tab marked `off` in the registry is disabled text, and on a phone the strip scrolls inside itself without a scrollbar (fade at the right edge).

- **Compact band** (no `title`): the tab bar alone. Every page not yet rebuilt gets it, mounted once by the shell (`SectionBand`). Use it for nothing else.
- **Big band** (with `title`): the page title (34 px, 30 px on a phone), the "?" button (rendered only with `onHelp`; the tutorial is a later change), then the tab bar. A v2 section renders it itself and the shell then skips the compact band (its registry `status` is `v2`). With a `photo` the band is 152 px tall (204 px on a phone) and the photograph condenses into dots at the right, the credit line at the right of the tab bar (screen readers only below 1181 px); without one it is just the title and the tabs.
- The dotted photograph is **the only dotted object of a page**. `photo` is a `SectionPhoto` (image in `public/photos/`, its tone grid, credit): see `socle/photos/perpetuals.ts` and `socle/dot-raster/`. The dots are drawn on a canvas once the image, the fonts and the band's size are known, the band's height never changes, the settle animation plays once and not under `prefers-reduced-motion`, and the photograph stays visible if the canvas cannot draw.

#### Screen / Report

A page with a Report is the same page written on paper. Rules:

- The mode lives in the address: `?view=report`. Screen is the default and leaves no trace. A link to a Report opens the Report, the Back button returns to Screen, and switching adds a history entry without any request.
- The page is a **server component** that awaits `searchParams` and wraps itself in `<ViewModeProvider initial={parseViewMode(view)}>`. That is what lets the server render the right mode (no Screen paint before a Report), and what declares the Report to the top bar (the switch appears) and to the header band (the switch under the title on a phone).
- `<ScreenOnly>` and `<ReportOnly>` do **not mount** the hidden mode's children. Data hooks therefore live in the page, above both, so switching mode never fetches again; the gates hold presentation only.
- A Report that throws while rendering does not take the page: `<ReportOnly>` guards it (nothing to add in a page). The top bar, the header and Screen stay, and `PanelFailure` stands in the Report's place ("This Report could not be shown", "Try again", "Back to Screen"). Leaving Report and coming back is a fresh try. The error is logged by React as any caught error. Code a page runs outside `<ReportOnly>` is not covered. Check: `node scripts/check-report-guard.mjs`.
- `<ReportSheet kicker title deck readAt findings figure sources>` is the paper sheet (`data-register="paper"`: every token takes its paper value, text and marks keep their contrast). Inside it, `<ReportChapter id n title subject figure>` is one numbered chapter (number, prose, figure). The Report text is English, the title is the strongest finding of the reading, every figure has its source, the read time is UTC (`formatReadTime(date, "stamp")`), a missing figure is written "n/a", never a made-up value.
- The sheet prints alone: the menu, the top bar, the tab bar and the footer carry `print:hidden`, the page ground is transparent, A4 with 16 mm margins.
- The switch is two buttons in a group named "View", `aria-pressed` on the active one (`bg-surface-3`, quiet: Connect stays the only filled control). It is visible on a phone, under the title.
- A page publishes its **newest** read time with `useReportReadTime(date)`; the top bar says "updated 09:43:25 UTC". Each panel shows its own read time and says when it is stale, so the bar is never older than a time a panel shows. A page that publishes nothing shows no time.

#### Data panel: `Panel` and its pieces

`<Panel>` is the card of every figure of a rebuilt page (`socle/Panel.tsx`). One `status` drives it, the same words as the back's blocks: feed it with `<Panel {...blockToPanelState(block)}>` (`socle/panel-state.ts`, typed against `{status: ok|stale|partial|unavailable, readAt, source[], reasons[], data}`; a missing block is `loading`, `unavailable` is `error`, an `ok` block with no data is `empty`).

- **Structure**, top to bottom: head (title 15 px + quiet suffix such as `24h`; then the control slot, the bell slot, the Capture slot), figures row, body, legend row with the door link at the right, foot. The foot says **only** the source and the read time: `Source: Hyperliquid, HypeDexer` at the left (from `socle/sources.ts`, the one list of sources; a panel names ids, never free text; add no source without the product owner) and `Read 21 Nov 09:43 UTC` at the right (`formatReadTime`), or `Live` for a streamed panel. `/socle` alone uses the `demo` source ("Demo data") so that its fake figures cannot pass for a reading.
- **States**: `loading` hides the drawing under a placeholder as tall as the drawing (without children `reserveHeight` gives the body its height) for as long as it lasts, so the page moves only when a read fails. A read must end: past **15 s** without an answer (`LOADING_LIMIT_MS`, `socle/panel-state.ts`) the panel says `error` with its Retry, whatever retries are left; they go on (the message then adds "The service is slow to answer. Still trying.", `StillTrying`, until the last one is over; a panel says it for its own read only, known by its Retry: give `onRetry` the read's `refetch` as it is, or `useRetryAll(a, b)` for two reads, never a new arrow function), and an answer that comes later replaces the message. The page writes nothing for it: `ViewModeProvider` gives the limit and `useDataFetching` applies it to every read made under it. Each question (a period, a market, a Retry) has its own 15 s, a read put away with `enabled: false` does not count, and a slow refresh never takes figures off the screen. A wait that is not a `useDataFetching` read uses `usePastLoadingLimit(waiting, retry)` (`src/hooks/loadingLimit.ts`). Check: `pnpm run check:loading-limit`. `empty` and `error` replace the drawing, its figures and its legend with one short line, and the panel is as tall as that line (`error` has a Retry button, `onRetry`; a retry stays short while it loads), `stale` dims the drawing and dates the foot (`Stale · read 09:40 UTC`, warning colour), `partial` keeps it and says `Partial · read ...` in the foot. A panel in `loading`, `empty` or `error` disables its Capture slot (`usePanelContext().showsData`).
- **A short table beside a taller panel**: `fill` on the `DataTable` (direct child of its `Panel`, in a row that stretches) shares the height left between its rows, so the two panels end level with no empty band. A Capture image keeps the plain rows.
- **Rows** (`PanelRow variant="full|halves|thirds|main-side"`, inside a `PanelStack`): the page margin is 20 px (16 px under 1181 px, 12 px under 761 px) and the gutter 12 px (8 px on a phone), `--page-px` / `--page-gut` in `globals.css`. Rows stack to one column under 900 px. The panels of a row share its height; `align="start"` lets each keep its own when they hold unequal amounts of data, so a short panel is not stretched into an empty band by a tall neighbour.
- **Three views** (`PanelBoard.tsx`, `PanelView.tsx`, `KeptMounted.tsx`, `panel-view.ts`, `panel-board-layout.ts`): a section page shows all its panels, its charts only or its tables only. The choice is in the address (`?show=charts`, `?show=tables`, nothing for all), apart from `?view=report`; the tabs and the doors of the section carry it. The server page reads it (`parsePanelView(show)`) and gives it to `<ViewModeProvider initial show>`: without `show` the page keeps one view and no control is drawn. The page describes its panels to `<PanelBoard rows>` instead of writing `PanelRow`s: each has a `kind` (`figures`, `chart`, `table`, `mixed`; a table with a small line or a bar in its rows is a `table`) and a `size` for Charts and Tables (`wide` alone, `medium` two a row, `small` three a row; by default a chart is `medium` and a table `wide`, a table of four columns at most takes `medium` or `small`). All draws the rows as given (a row that lost a panel is shared by those left). The two others lay the panels out again: figures first, then the order of the page, a row that is not full is widened, one a row under 901 px. A view with nothing in it says so in one line, with a button to the other. In a row, a panel that failed or is empty keeps the height of its message, at the top (`data-short`): a taller neighbour does not stretch it. A panel out of the view asks for nothing: never shown, it is not mounted; shown before, it is hidden with its effects stopped (`KeptMounted`, on React `Activity`: no poll, no socket), and its sort, search and period are there when it comes back. A read made by the page itself passes `enabled: usePanelShows("chart" | "table")` to `useDataFetching`: no request while the view that needs it is away, then one again only if the answer is older than its poll period. In Report it is always true: the Report tells the charts and the tables whatever `?show=` the address keeps. **Two traps**: (1) `usePanelShows` is always `true` above the `ViewModeProvider`: call it in the component rendered inside it (the page body), never in the one that renders it; (2) `ChartFill` grows only in a column: every box between the `Panel` and the `ChartFill` must be `flex min-h-0 flex-1 flex-col`, else the chart keeps its least height and the panel shows an empty band. Inside a panel: `ChartPart` / `TablePart` around the halves of a `mixed` one, `ChartFill` around a chart that takes a `height` (its own in All, a taller one in Charts that grows until the panel ends level with its neighbour), `EvenFill` (`EvenFill.tsx`) instead of `ChartFill` for a chart that shares its row, so that it ends level with a taller neighbour in All too, `useViewRows(10, 25)` for a table that shows more rows in Tables. A panel whose chart and table say the SAME figures shows one of them at a time (`Twin.tsx`): `const part = useTwinPart("table")` gives the half on screen, the argument being the one All shows (`"chart"` by default), and `<Twin part chart table />` draws it and keeps the state of the other. On a phone a `PhoneFold` starts open in Charts and Tables; closed again, its panel is put away, not unmounted: it asks for nothing and keeps its sort, search and period. Check: `pnpm run check:panel-board`.
- **Pieces**: `Ribbon` + `RibbonCell` (the flush row of headline figures: label, 28 px value, split bar, two lines; a panel with `flush`; a label or a line's label too long for its cell wraps, a figure never runs past the cell), `Figures` + `Figure` (22 px head figure, 16 px secondary, `word` for a value that is a name; the row wraps on a phone and in any box too narrow to hold it on one line), `SplitBar` (two or more parts; a whole of zero draws an empty slot), `BreadthBar` (a two-sided count over its bar), `RankBar` + `BarCell` (a bar per row on one scale), `Spark` (48 x 18, a missing hour is a gap, never bridged, fewer than 2 points draws nothing, `zeroLine` for series that cross zero), `DexTag` + `MarketName` (`xyz:NVDA` reads `NVDA` and a `xyz` tag), `Legend` (its swatches take the tones of `tones.ts`: `native`, `hip3`, `up`, `down`, `muted`, `second` for the second series of a chart, `grey` for a series that stays in the background), `DoorLink` (label + arrow, underline on hover), `PanelSegment` (the segmented switch of a head), `PanelToolButton` (the 32 px square of the bell and Capture slots).
- **`DataTable`** is the dense table of a panel (`rowHeight` 32 ranked, 28 compact): a header row, ruled rows, labels left, numbers right in mono, an absent value drawn as a muted dash whose title gives the column's `absent` reason (never a blank cell, never `0`; a column no row has a value for is folded away; `blankWhenAbsent` keeps a button column blank; a table wider than its panel folds: `phoneColumns` names the ids it always keeps (by default its first column only), and past the panel's width the other columns go one at a time, the rightmost first, into each row, opened by a chevron at its end as label and value lines, and come back when the room is there, at any width and with any data; `foldOnly` makes a column a line of the fold only, for a tag a wide screen shows inside another cell; only a table still too wide once everything is folded scrolls inside its panel, with a fade on the right edge; the perpetuals tables name their kept columns, the Report keeps its first two); on a phone a table shows 10 rows at most before "Show all", whatever its page size, a sortable column when it has a `sortValue` (the empty values sink whatever the direction, `aria-sort` on the heading), `pageSize` + "Show all" for the long ones. Only a table still wider than its panel once its folds are done scrolls sideways **inside the panel**, and only then (under 1101 px) its first column stays in view; a table that fits keeps every row inside the panel padding. It is not `TypedDataTable`: that one is the page table of legacy pages, and stays so until a page is rebuilt.
- **Capture** (`socle/capture/`): every `Panel` has the Capture button in its head (`capture={false}` removes it; `capture={{ claim?, filename?, tileSrc? }}` tunes it). It is disabled while the panel shows no data. It opens a dialog (the site's `Dialog`: focus trapped, Escape closes, focus returns to the button) with the image of the panel as it will be shared, 1200 x 675 PNG: the Liquid Terminal mark and address (`liquidterminal.xyz/<path>`), the title and suffix, the sentence (`claim`, optional, **only here and in the Report, never on screen**), the figures, the drawing in its capture form, the legend, and the foot with the source and the read time of the panel (a stale or partial panel says so). Actions: Copy image (clipboard, else the file is downloaded), Download (`<filename or id>.png`), Copy link (`?capture=<panel id>#<panel id>`: opening it scrolls to the panel and opens this dialog). No door, arrow, sort mark or "Showing N of M" in the image (mark such an element `data-capture-hide`). The image is always the **desktop layout**, made on a phone as anywhere: it is laid out as on a 1600 px screen. A `DataTable` gives its first 10 rows of the current view (`captureRows`) and at most 8 columns (`captureHide` on a column drops it first); the ribbon is drawn 3 + 2; the panel body and legend give back their bottom padding; a chart wider than the zone holds at the 14 px floor (946 px) is redrawn at that width (the live chart is narrowed for a moment behind the dialog, then restored), never scaled down, which would shrink its 12 px text; a `ChartFill` chart grown by the Charts view is redrawn the same way at its own height, 190 px at most; a ribbon panel gives a one-line sentence (two rows of cells leave no room for two); the smallest text of the image is 14 px (the scale is chosen so that the content fills the frame, never below 14 px for 12 px text). It is drawn in the browser with no library: the panel is cloned, laid out in an iframe, written into an SVG `foreignObject` with the page's CSS and the fonts it uses embedded, and drawn on a canvas. A canvas is read from the live panel; an `<img>` is inlined; what cannot be read is dropped. `tileSrc` (an `/api/tile/*` route) is the fallback if the browser cannot draw it. A canvas is cloned as an image. A grid that scrolls on screen carries `data-capture-stretch`: in the image its scroller does not scroll, its content is stretched to the zone's width, and a `data-heat-rows` box keeps only its first `--capture-rows` rows (whole rows, the label column and the bitmap cut at the same row; `--rows` and `--rh` give the bitmap its height). A control that makes no sense in a picture (a row's history button, a cursor) carries `data-capture-hide`.
- **Section tutorial** (`socle/tutorial/`, store `store/use-section-tutorials.ts`): a dialog of 3 to 5 screens (a drawing, the kicker `Perpetuals, 2 of 5`, a 26 px sentence, a 15 px text, step dots, Back / Next, Done on the last, Skip before it) on the site's `Dialog`: focus trapped, Escape and the arrow keys, focus handed back to the "?" button, a phone layout (full width minus 16 px, drawing 200 px tall, 44 px buttons), no animation under `prefers-reduced-motion`. The content is data: one `SectionTutorialContent { version, kicker, steps }` per section in `tutorial/tutorials.tsx` (drawings are React SVG functions of the box size, tokens only, 12 px floor; a phone gets its own layout under 600 px). `SectionHeader` wires everything by itself: the "?" (`TutorialButton`, marked `data-tutorial-help`) appears when the section has a tutorial, and a titled header opens it on the first visit (`useAutoOpenTutorial`). It is **once per browser and per version** (`seen["perpetuals@1"]` in `section-tutorials-storage`; bump `version` after a rewrite), counted as seen the moment it is on screen (Escape and Skip included). `SectionTutorialHost` (mounted in `AppShell`) renders the one dialog. Rules of the first visit: **only sections whose registry `status` is `v2`** (plus the `/socle` demo), never in the page load where the welcome tour is shown (the welcome tour goes first, the tutorial comes on the next load), never while another Radix dialog or Privy's window is open (it waits, looking again every second), never on `?view=report`, never on a `?capture=` link, never in a hidden tab. `HlNamesPrompt` waits for an open tutorial. A new tutorial is added to the registry and written from the section's structure document; the `/socle` demo previews the written ones of legacy sections (`preview:<section>`).
- **Alert bell** (`socle/AlertBell.tsx`, `socle/alerts/`, store `store/use-alert-rules.ts`): `<AlertBell preset={{ type, params?, label, reference? }} size="md" | "sm" />` goes in a `Panel`'s `bell` slot (28 px square) or in a table row (`DataTable rowBell={(row) => preset | null}` adds a last, 24 px column that is left out of Capture). Outline when the visitor has no alert on that subject, filled and `aria-pressed` when there is one; the accessible name is `preset.label` ("Alert on the funding of BTC"). Pressing it opens `AlertDialog` (lazy, the site's `Dialog`; a sheet from the bottom on a phone): the type and market are read-only (set by the panel), the thresholds are fields with their unit, the visitor's existing alerts on this subject are listed with a delete button, and the channel is Telegram (the only one the backend has). States, in order: signed out (one line and Connect, no form, no request made), reading, could not read (Retry), Telegram not linked (the link card), plan full (`25/25`, link to `/alerts`), form. `socle/alerts/registry.ts` is the **one registry of alert types** (id = the backend's `type`, fields with unit and limits copied from the backend's zod schemas, `available`): the bell, the dialog and the `/alerts` catalogue read it. **A bell is drawn only for what the backend can create today**: a type with `available: false`, a HIP-3 market (`dex:COIN`, the engine reads native perpetuals only) or a market the type does not take draw nothing, never a dead control (`alertSupport`). All bells of a page share one `GET /alerts/rules` (`use-alert-rules`, kept 30 s, emptied on account change by `resetUserStores`). The `/socle` demo swaps the data source (`AlertSourceProvider`) for a stand-in account in memory, labelled in the window.
- **Track button** (`socle/TrackButton.tsx`, `socle/track/`, store `store/use-wallets-read.ts`): `<TrackButton address variant="icon" | "full" />` tracks a wallet in the visitor's track list from anywhere an address shows. It is a `PanelToolButton` (`icon`: a 24 px square for a row or an address, with a 44 px hit area; `full`: the same tool with the word "Track", icon only on a phone). Three states: **not tracked** (outline bookmark), **pending** (disabled, `aria-busy`, pulses unless reduced motion: the wallets or lists are being read, or the wallet is being added) and **tracked** (filled bookmark, cyan, a link to `/market/tracker/my-wallets`). A visitor with track lists is asked where to put the wallet (a radio group: "All wallets" and each list, in the same `SocleDialog` as the alert window), a visitor with no list (or whose lists could not be read) tracks straight into all wallets with no window. Signed out, it opens the window with one line and Connect, no form, and makes no request (same path as the alert bell). `25/25` is said before the visitor hits the limit, with the way to the track list. It uses the tracker's own stores and services (`useWallets.addWallet` with the optional list id, `GET /walletlists/userlists`): no new route. All buttons of a page share one wallets read and one lists read (`use-wallets-read`, kept 30 s, emptied on account change by `resetUserStores`). `AddressDisplay` has an opt-in `trackable` prop that adds the icon button after the copy button (lazy: nothing is loaded without it, and the component is unchanged without it). `SocleDialog` (`socle/SocleDialog.tsx`) is the chrome shared with the alert window: centred, a sheet from the bottom on a phone, focus trapped, hands over to Privy's window and back, `dialogStyle` for its fields and buttons. The `/socle` demo swaps the data source (`TrackSourceProvider`) for a stand-in account in memory, labelled in the window.
- **Head filters** (`socle/PanelSearch.tsx`, `socle/PanelSelect.tsx`, `Panel controlWraps`): a table panel that filters itself puts its controls in the head's `control` slot: `PanelSearch` (a 28 px search field, `type=search`, labelled by its placeholder), `PanelSegment` (perimeter), `PanelSelect` (a native 28 px `<select>` for a filter with more choices than a segment holds; 44 px on a phone). The title is never cut to make room: the head's tools (control, bell, Capture) are one group that goes under the title, whole and right-aligned, when the row is too short; under 761 px, and under 1360 px with `controlWraps`, the control takes a row of its own under the title and the bell and Capture stay beside the title; in a phone fold (`PhoneFold`) they sit in the fold's header, before the chevron, so the head of the panel takes room only for a control. The filters are state of the panel, applied to the rows before the table; the figures of the other panels never follow them.
- **Row tip** (`socle/RowTip.tsx`, `DataTable rowTip={(row) => ...}`, `TipTitle`, `TipLine`, `TipFigure`): the card that follows the pointer over a row or a bar (also on focus; never the only place a figure appears). `useRowTip` anchors it; a chart passes its own `tip` render.
- **Charts** (`socle/charts/`): drawn at the real pixel size of their box (`useMeasuredWidth`, so 12 px text stays 12 px), with an accessible name on the box, a tip on hover and on the keyboard, and the `socle-grow-y` / `socle-grow-x` entrance (off under reduced motion). `StackedBars` (a signed pair of series per time bucket, one above and one below the axis, e.g. liquidations; `bucketSpan` writes the bucket for the tip), `DayBars` (one bar per UTC day, a day with no reading is a hatched slot, never a zero; one label a week, or one every two weeks or more when they would touch, `day-axis.ts`), **`useSlotCursor`** is the cursor of a chart made of slots side by side, shared by `StackedBars`, `DayBars` and `Bars` (Tab reaches the chart, left / right move from bar to bar, Home / End go to the ends, Escape leaves; the words of the tip are read aloud when the keyboard moves): a section that draws its own bars uses it rather than its own pointer code, `FlowBars` (a row per market with a sold bar to the left and a bought bar to the right of one axis, then the net; `words`, `tones` and `end` turn the same mirror into any two measures of a row that share one unit, e.g. bids and asks; `figure` writes the two sides for a screen reader when they are not dollars), `Bars` (one bar per slot in any unit, a day, a month, an hour or a rank, stacked `parts`, dated `marks`, a slot with no reading hatched), `DotRows` (a lane per group, one dot per observation on one scale and a tick at the group's summary: habit or exception; a dot past the scale is an open dot on the edge, counted by the caller's legend). The marks of a vertical scale have their own column on the left, as wide as the longest of them (`scaleGutter`, `scale-gutter.ts`; the `gutter` of `LineChart` is a least width, for charts that must line up): no bar and no line runs under a figure. Axis ticks come from `formatUsdAxis`, times from `formatUtcClock` / `formatUtcDay` (`dateFormatting.ts`). `StackedBars` also takes `axisLabel(startMs)` (which bars carry a time mark: `sixHourMarks` by default, a day or Monday mark for 7 and 30 days) and a bucket flagged `partial` is drawn at half opacity (a bar cut by the start of the window or still running: the Liquidations timeline). `HeatGrid` (a grid of rows by hours or days, one cell each, drawn on **one canvas with one pointer listener**, never one node per cell: 60 markets x 336 hours is 20,160 cells and the panel stays near 225 DOM nodes; a cell is `{ tone: "ink" | "series", strength: 0..1 }` or `null` for no value, painted at `0.14 + 0.86 x strength` of the `--text-primary` or `--series-2` token, read with `getComputedStyle` so a theme change repaints; the row labels are DOM in a column that stays in view, the cells scroll sideways inside their own box at 3 px a column at least, so a phone never scrolls the page; the grid is one `role=group` with `tabIndex=0` and an `aria-live` line: arrows move a cell, Home / End the first / last hour, PageUp / PageDown a day, Escape closes the tip; `rowHeight` is the row's own height and a button in a row label must be no taller than it, or it covers its neighbour's; a day label that would run past the right edge is left out). `LineChart` (one series with gaps: a `null` is a hole, never joined across and never a zero, runs of two or more hours are paths, a lone hour is a dot, zero is always inside the scale and drawn dotted unless `scale="fit"`, which fits the scale to the series for a level that never comes near zero (open interest of the largest markets: the line would be flat on a zero-based scale; the legend then says "Scale fitted to the window"), pointer and keyboard cursor with a tip; `events` draws a dashed line over chosen slots, with a word above it when given: a step of the series, the legend saying what it marks; `gutter` keeps room on the left so the line does not run through the labels of the scale). Four more take their axes or their classes from the page, all in the colours of `ink.ts`: `DotChart` (one dot per observation on two measured scales, with straight marks, `lines` and `range` bars; a value past an end is held there and drawn open), `CurveChart` (one to four curves on a measured axis that is not a run of days: a rank, a distance; names at the right end; `step`), `SignedColumns` (one column a slot, up or down from one zero, any unit; a slot with no reading is hatched), `ShareGrid` (a share per row and column, written in its cell and tinted by its distance from the half). `measured-axis.ts` holds the axis type and the place of a value on it. `SocleDialog` takes `size="wide"` (760 px instead of 460) for a window that holds a chart.
- **Faq** (`socle/Faq.tsx`): the folded FAQ at the foot of a rebuilt page, native `<details>` so every answer is in the first HTML, with the FAQPage JSON-LD built from the same strings. It is not a data panel (no source line).
- **`DoorLink off`**: a door to a tab that is not built yet is drawn as disabled text (`aria-disabled`, hidden from a Capture), never as a dead link. A panel gets a door only to a place that exists or is listed in `v2Tabs`.
- **`DataTable rowHeight`**: 28 compact, 30 / 32 ranked, 38 when a cell has two lines (a name and its sub-line, e.g. the By DEX panel), 22 in a Capture.
- **Registry state `preview`** (`sidebar-config.ts`): the page of a section exists at its decided address but is not announced (not in the menu, sitemap, `llms.txt` or other pages; `noindex`; its tutorial is already available). One word switches it on: `preview` to `v2` in `section-status.json`; the old addresses of `moved-pages.json` then redirect (307).
- **Page pattern of a rebuilt tab** (see `components/sections/perpetuals/overview/`): the server page reads `?view=` and `?show=`; one client component owns the hooks and renders `SectionHeader`, then `ScreenOnly` (a `PanelStack` with one `PanelBoard`, one component per panel that spreads `useBlockPanel(...)` into `<Panel>`) and `ReportOnly` (`ReportSheet` with chapters written by a pure function of the data). A panel never reads on its own.
- **What the tabs of a section share** (`components/sections/perpetuals/shared/`): `labels.ts` (category names, market text, links to the market pages), `read.ts` (`useReadState`: one hook result handed to every panel and to the Report), `cells.tsx` (signed change cell, At cap tag), `MarketTip.tsx` (the row tip of a market, `tab: "overview" | "markets"` picks which lines it carries), `market-columns.tsx` (`marketColumns({ measure, rows, spark?, cap?, showAtCap? })`: the column set of a market table), `report-parts.tsx` (`ReportFigure`, `ReportTable`, `ReportRanking`, `ReportWaiting`, `createSourceList`, `ChapterText`). A second tab reuses these instead of copying: change one and both tabs change.
- **Liquidations tab** (`components/sections/perpetuals/liquidations/`, `/perpetuals/liquidations`): the window is chosen by two `PanelSegment`s in the ribbon's head (1h / 24h / 7d / 30d and All / Native / HIP-3), kept in the address (`?period=`, `?scope=`, defaults leave no trace) and read once per pair; a pair the back has no copy of yet (503 `PERPS_LIQUIDATIONS_UNAVAILABLE`) shows every panel `empty` with "Preparing this period" and is asked again every 30 s. Two lists share the same blocks as the timeline (`BusiestPanel` ranks complete periods only, the first bar is cut and the last still running) and the sizes panel takes its class bounds from the answer. A block the answer marks `unavailable` becomes that panel's `error` with a Retry; a ribbon with `totals` partial leaves out the number of markets. The long, forced-sale side (long liquidated) takes the down colour and the short, forced-buy side the up colour, in every bar and cell. Shares that round to nothing read `<0.1%` (`smallShare`), never `0.0%`.
- **Funding tab** (`components/sections/perpetuals/funding/`, `/perpetuals/funding`): funding is a side, not a direction, so no up/down colour: longs pay is the `native` tone (ink), shorts pay the `muted` one. Rates are `+11.0%` a year (`formatFundingYear`) and per hour; a difference of two rates is `formatPoints` (`45.4`, `+2.1`, in points). A history block (sign changes, averages) holds a figure only for the markets the hourly table reaches: an empty cell is left empty, never zero, and its foot says whether the rates were paid or sampled. While the table is being built the block is `unavailable` with FUNDING_HISTORY_WARMING and its panel is an empty one saying "Building the history", with no Retry. Panel toggles (DEX / Category, 24h / 7d) are the panel's own state, not the address. **Hourly grid** (`panels/HeatPanel.tsx`): one cell per market and hour of the 60 markets with the most open interest, 14 days with a 7d / 14d switch that cuts the same read; the side is the hue (longs pay = ink, shorts pay = the `--series-2` hue, no up/down colour) and the strength the **square root of the annual rate over 100 %**, floored at 0.14 opacity so the usual +11 % a year is a visible shade, a rate beyond 100 % a year drawn at full strength; the legend (`HeatScale`, tokens only) runs from shorts pay -100 % to longs pay +100 % a year with zero in the middle. A market with no rate in the window is a row that says "No data", never a row of zeros. The grid opens on 20 rows ("Show all 60"), a row is 20 px (28 px on a phone), and its Capture keeps the first rows that fit at the 14 px floor. **History window** (`history/`): the chart button at the end of a market row (in the heat grid, Average by market, Highest and lowest, Funding in dollars, Changed side) opens one `SocleDialog size="wide"` with a `LineChart` of that market's hourly rate (7 / 14 / 30 / 90 d, 30 by default), the basis (paid / sampled), the coverage ("719 of 720 hours") and the gaps in words; a market the table does not reach says "Building the history", an unknown one "This market is not in the list", and nothing is read until a button is clicked. The Report writes an "Hour by hour" chapter (share of market hours where longs paid, with the same grid) only when the grid has been read.
- **Open interest tab** (`components/sections/perpetuals/open-interest/`, `/perpetuals/open-interest`): same architecture as Funding. A change is signed and coloured by the rule of the Markets tab; a market with no hourly history has an empty change cell, never `0` (the changes, the moves and every series cover the 40 largest markets of 365), and every figure that comes from that history says so ("Change: 40 of 365 markets that have a history"). A group history line sums only the markets that have a row each hour: its title carries the count ("40 of 365 markets, hourly"), it is never called a total unless the count equals the ribbon's, it is not rescaled, and a Window switch (24h, 7d, 30d, 90d, 1y) and a Perimeter switch (All, Native, HIP-3) each read their series, the Measure switch (Open interest, Volume / OI) none. The history window of a market is the shared `shared/history/MarketHistory.tsx` (also Funding's). `formatRatio` writes a volume over open interest as `1.88x`, `formatShareFine` a share with one decimal (`<0.1%` under 0.05 %). A block unavailable for OI_HISTORY_WARMING / OI_SAMPLES_WARMING is an empty panel "Building the history", with no Retry; a block unavailable for any other reason is the standard failed state (the DEX caps block always is).
- **Positioning tab** (`components/sections/perpetuals/positioning/`, `/perpetuals/positioning`): same architecture as Open interest. Every figure is about the cohort of 80 wallets the back follows, never "the market": the ribbon title carries "of 80 top traders", every legend says "Cohort only, not the market", and a share of open interest is written "Long of OI" / "Short of OI" (the cohort's side over the market's whole open interest). Long and short are a side, not good or bad: long is the `native` tone, short the `muted` tone, and `up` / `down` are kept for results (a wallet's PnL). The net bias line plots the long share as its distance from an even book (the dotted line is 50 %) on a fitted scale, and a Window switch (24h, 7d, 30d) reads the whole answer again, so only that panel waits for its own window. A figure the answer does not carry (the cohort's churn and the per-hour cohort columns in the first days, a wallet with no 24h figure) is left out or a muted dash, never `0`. The rankings (leaderboard, HIP-3) have their own reads and states: a 503 on a first visit is "Preparing the ranking", never a failure. The Top traders table gives each wallet its 24 h figures (volume, result, win rate, trades) and what it holds now (exposure with a long over short bar in the native and muted tones, signed net, account value, and its three largest positions as a small side square plus the coin, a link to its market page, followed by "+N" with the title "N more positions" when the wallet holds more positions than the coins listed; the count itself is a column only in the Report's second table). The table fits its box on a desktop with no sideways scroll, which is why the two bars are narrow (32 px minimum), there is no Positions column, Win rate and Trades are left out below 1440 px and Picked by below 1280 px (the head's filter says it; the Report keeps every column); on a phone it scrolls inside its box like the other wide tables; the first bar still measures the 24 h volume and the table opens sorted by it; a figure the members block does not carry is an empty cell, and nothing is summed from the rows (the totals block is the only source of the cohort's book, so the table can never contradict the ribbon). `LegendItem` has a `captureHide` flag for a note about a column or a mark a Capture image does not show. An address is the shared `shared/Wallet.tsx` (truncated address, whole address in its title, a Tracker door to `/market/tracker/wallet/[address]` that a Capture hides); Liquidations' largest table uses it too. A Capture of a table panel keeps whole rows, so the images list fewer rows than the panel (the Net positions panel is sorted by size of net so the strongest of each side stays in the image).
- **Order flow tab** (`components/sections/perpetuals/order-flow/`, `/perpetuals/order-flow`): same architecture as Positioning, one read for the whole page. Large trades are "of the trades held": every panel that counts them says since when ("since 09:53 UTC", or "whole 24h" only when the back holds the whole window) in its legend or its figures, and the Report says it in a sentence and in its Method. A running TWAP's executed and left amounts carry one small `est.` tag per row, after Left (or `live, partial`), until they are counted from the live book, and an exact one has no tag; when every row is of the same kind the headings say it once (`Executed, est.`) and the cells carry none. The running list is perpetuals only: spot orders are counted apart in its legend. Buy and sell are a side: buy is the `native` tone, sell the `muted` tone, always with the word beside the square; green and red are kept for a result (closed trades, the daily result). A taker, direction or liquidation marker that is not known is a muted dash that says so. The daily result is off by default: while it is off, its two panels are not drawn at all. `DayBars` takes `signed`: negative days hang below a zero line in the `down` colour and gains stand in `up` (a result, never a side), the largest day in either direction carries its figure with 20 px of room under a deep loss, and a day in progress is a `partial` slot drawn at half opacity. `resultCell` (a result in its direction colour) lives in `shared/cells.tsx`.
- **Flush pages**: a page whose registry `status` is `v2` (or one of the demo pages, `isFlushPath` in `sidebar-config.ts`) is rendered by the shell with no padding of its own, the page lays its rows out with `PanelStack`. Every other page keeps `px-6 py-8`.
- Text: 12 px minimum, numbers `.mono`, a figure never wraps in the middle (`whitespace-nowrap`). No sentence in Screen mode other than the states above.

### Dashboard (`src/components/dashboard/`)
- `SectionHead` — section title (`title` + `subtitle` + optional link).
- `Sparkline` — inline SVG mini-curve (stat or hero cell).
- `OverviewModule` (+ `ModuleTable`, `ModuleTableRow`, `ModuleAsset`, `ModuleRow`, `ModuleSubhead`) — **THE** leaderboard card primitive (see §7.a).
- V4 dashboard cards:
  - `MoversCard` (spot/perp) — top tokens of a market.
  - `AuctionsPanel` (spot/perp) — deploy auction.
  - `LiquidationsPanel` — 24h stats + interactive histogram (bucket hover, Long/Short tooltip).
  - `TwapPanel` — HYPE buy pressure + paginated list of active TWAPs.
  - `Hip3MarketsPanel` — top HIP-3 markets + mini perp auction + top perp DEXs.
  - `Hip4OutcomesCard` — top active HIP-4 prediction markets (Yes/No mid_price + countdown).
  - `StablecoinsCard` — hero supply + sparkline + 4 stablecoins.
  - `BuildersConcentrationCard` — "Top 5 vs Rest" donut on 24h builder fees, donut ↔ legend hover sync.
- `chart/ChartSection` — 4-metric multi-series chart (Bridge TVL · Stablecoins · Liquidations · Fees) with period selector.
- `chart/MultiSeriesAreaChart` — dual-axis lightweight-charts primitive (reusable).
- `modules/VaultsModule`, `modules/ValidatorsModule`, `modules/BuildersModule` — top-5 leaderboards (all via `OverviewModule + ModuleTable + ModuleAsset`).

### Useful hooks (besides service hooks)
- `useHip4ActiveMarkets(limit)` — open HIP-4 questions (`status==="live"`) sorted by volume, with total volume and active count.
- `useLiquidationsData("24h")` — aggregated 24h stats from `/liquidations/data` (robust endpoint, see §11).
- `useRecentLiquidations({ limit: 1000, hours: 24 })` — raw stream for client-side bucketing (see §11 on corrupted `time_ms`).

### Shell (`src/components/`)
- `Sidebar`, `ExplorerSearchBar`; the top bar (`TopBar`) and the compact tab bar (`SectionBand`) are in `socle/`.

## 13. Liquid layer

> "We treat data like water." The brand line, made visual. It is a **decorative
> layer**, never an information one.

### The rule of one source

A page gets **at most one emitter**. The mark glows, currents leave it, and
everything downstream is the same water arriving somewhere. Two glowing marks
on one screen, or a flow field with no visible origin, both break the reading.

The landing is the reference implementation: the mark sits at the top of the
hero, the field is emitted from its centre, and the currents dive under the
KPI ribbon — which is exactly where the data surfaces as numbers.

### `<LiquidMark>` — the mark, inline

```tsx
<LiquidMark decorative />                                  // nav, 22px, two-tone
<LiquidMark size={16} decorative />                        // footer
<LiquidMark size={62} tone="current" className="liquid-emit text-brand" />  // source
```

- `tone="duo"` (default) — neutral peak over a cyan arc. The logo.
- `tone="current"` — monochrome, inherits `color`. Use for a source or on a
  colored surface.
- `decorative` — sets `aria-hidden` when a real label sits next to it.

Prefer it over `<Image src="/logo.svg">`: the exported file carries generic
`.cls-1/2/3` classes in a `<style>` block, which collide as soon as two copies
are inlined on one page, and a raster `<img>` cannot glow per shape.

### `<DataFlow>` — the flow field

Do not render `<DataFlow>` directly. Go through **`<LiquidSurface>`**, which
owns the z-index contract and tells anything rendering numbers that it is
standing in the water:

```tsx
<LiquidSurface
  field={{ origin: { x: 50, y: 0 }, lines: 38, animated: true, className: "text-brand" }}
  fieldClassName="inset-x-0 top-[95px] bottom-0"
  contentClassName="max-w-[1280px] mx-auto px-6"
>
  {children}
</LiquidSurface>
```

`fieldClassName` positions the field (default `inset-0`); use it to hang the
field off the source rather than off the box. Color with a token class on
`field.className` (the strokes are `currentColor`); never a hex.

| Prop | Default | Note |
|---|---|---|
| `origin` | `{x:50, y:1}` | percent of the box; put it on the mark centre |
| `lines` | `38` | above ~60 the field turns into a wash |
| `spread` | `190` | fan width at the far edge, in percent of box width |
| `intensity` | `0.22` | opacity of the brightest current |
| `focus` | `0.3` | distance from the axis where the light sits |
| `animated` | `false` | slow breathe; opt in |
| `fade` | `true` | dissolves both ends |

**z-index rule** — same as the page halo (§3): the field is `z-0`, content
**must** be `relative z-10`. `<LiquidSurface>` does this for you, which is the
point: it was prose for exactly one week and prose does not survive a second
contributor.

### Learned the hard way

- **Ease-out the opening, never ease-in.** `1 - (1-u)^2.2` opens fast then
  flattens, so the currents fall roughly parallel. A linear or ease-in profile
  draws a perspective star and reads as light rays, not water.
- **Two harmonics minimum.** One sine is too clean to pass for liquid.
- **Weight the light across the fan, not along the axis.** Brightness computed
  from distance-to-the-emission-line bunches every bright current on that line.
  `focus` puts the light in the body of the fan and keeps the middle channel
  dark, which is what makes centered copy survive on top.
- **Narrow viewports squeeze the fan into a curtain.** Under 640px the layer
  drops every second line and steps back to 55% opacity (`globals.css`).
- **Motion is opacity, not dash offset.** A moving `stroke-dashoffset` breaks
  the lines into particles; the field only reads as water while continuous.

### Helper classes (`globals.css`)

- `.liquid-bloom` — cyan halo. Put it on a sibling **behind** the mark so the
  mark itself stays crisp.
- `.liquid-emit` — drop-shadow glow carried by the mark, so the source reads
  as lit rather than as a sticker on a halo.
- `.liquid-current` — the breathe animation, applied by `<DataFlow animated>`;
  honours `prefers-reduced-motion`.

### Carrying the flow through a page

The rule of one source is about **emitters**, not about how far the water goes.
A page can keep the currents running as long as it does not open a second
spring. That is what `mode="stream"` is for: same two harmonics, no origin,
near-parallel currents crossing the box.

```tsx
// Landing footer — the other end of the hero. Same water, arrived.
<footer className="relative border-t border-border-subtle">
  <DataFlow mode="stream" lines={16} intensity={0.09} focus={0.34} className="text-brand" />
  <div className="relative z-10">{…}</div>
</footer>
```

Keep downstream intensity well under the source (`0.09` against `0.22`). The
eye should read one bright spring and a faint current, never two competing
fields. A stream that crosses body copy at readable strength is a bug.

### Where the layer does **not** go

**Decorative only, by decision.** The layer was briefly extended into a second
"plumbing" register (`FlowConfluence`: tributaries sized by a real share,
mounted over the HYPE revenue bars). It was reverted. The mark and its currents
are a decorative asset; they do not carry statistics. Do not re-derive it: if
the direction comes back it starts from that decision, not from the code, which
lives in git history at `0db02b2`.


Settled by an adversarial design review (5 designers, positions then
cross-examination). Every rule below is checkable without a judgement call.

**Scope is a path allowlist, not an intention.** `DataFlow` and `LiquidSurface`
are importable from exactly four places, enforced by `no-restricted-imports` in
`eslint.config.mjs`:

- `src/components/landing/**`
- `src/app/not-found.tsx`
- `src/app/funding/**`
- `src/components/onboarding/OnboardingVisual.tsx` (welcome step only)

Nothing under `src/app/(app)/**`, ever. The wiki will be argued as narrative;
the answer stays no, precisely because it renders in the same shell as
`/market`. `<LiquidMark>` stays free everywhere: the logo is not the layer.

The rule has to be written as `paths` + `importNames` on the barrel. A
`patterns` entry on `@/components/common/DataFlow` is a no-op, because the
`@/components/common/*` group is already banned: it would forbid a specifier
nobody is allowed to write and catch nothing.

**One field per rendered screen**, at most one in `mode="source"` per document.
Counting emitters alone made an unlimited number of streams conformant.

**Never behind a `<KpiRibbon>` or its wrapper**, except on the landing and
`/funding`, where the ribbon must render `variant="boxed"` with `bordered`.
`KpiRibbon` throws in dev when it finds itself transparent inside a
`<LiquidSurface>`: the dive under the ribbon only works because boxed cells
paint an opaque `bg-surface`, and that was an accident of a default until it
was written down.

**One `animated` instance in the codebase**, the landing hero. Forbidden on any
route that opens a WebSocket, mounts a chart, or polls on an interval.

**No `mode="source"` in a box narrower than ~0.6 of its height.** Under
`preserveAspectRatio="none"` a tall narrow box flattens the undulation into a
vertical comb, and the `max-width: 640px` de-densifier never fires on desktop.

**The layer never encodes state.** No binding to connection, freshness, volume,
volatility or loading. Review test: if a reviewer can finish "the water here
means…" with something factual, reject it.

**No text in `text-text-tertiary`, or under 12px, inside a field's box.**
Measured: tertiary is 3.95:1 on `bg-base`, already under AA before any field.

**Intensity caps: 0.22 source, 0.09 stream.** A stream readable over body copy
is a bug, not a setting.

**Every interactive element on a liquid surface carries `.focus-ring`.** A cyan
decoration behind a link makes the UA's default outline indistinguishable.

Legal pages were listed here as in scope. That was wrong and is removed:
`max-w-3xl` left-aligned prose read for minutes is the geometry `focus` does
not protect, and the sticky `backdrop-blur-xl` header re-rasterises a masked
field for the whole scroll. The 24px mark already there is enough.

### Shared links (Open Graph / Twitter cards)

`pnpm gen:og` regenerates every card from `scripts/gen-og.mjs`. One template,
five cards, output committed to `public/og/` plus `public/og-image.png` and
`public/twitter-image.png`. The streamline math in that script is a port of
`DataFlow.tsx`; changing one without the other makes shared links stop looking
like the site they point at.

Layout rules baked into the template, learned by rendering:

- **Copy left, source right.** A 1200x630 canvas only shows the first third of a
  fan aimed across it, and that stretch is where the currents are still straight.
  It read as light rays and it striped the headline. Giving the field its own
  half fixes both.
- **`scaleY` the field, don't shorten it.** The full fan is drawn into a tall box
  and squashed, so the card shows the drape rather than the emission. Shortening
  the box instead just crops back to the straight part.
- **The mark, its bloom, the field and the URL are always brand cyan.** Only the
  tag pill and the accented word in the title follow a section accent. A gold
  droplet on a shared wiki link reads as a different product.
- **The mark is large and it is the only one.** At feed thumbnail size it is the
  only element anyone resolves, so the top-left lockup is the wordmark alone and
  the card keeps one source.
