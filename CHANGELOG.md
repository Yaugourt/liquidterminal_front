# Changelog

What changed for the people who use Liquid Terminal, in plain words, newest first.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). There are no version numbers: `main` is deployed to production, so a section is the date a change reached `main`.

How to use it: every pull request whose change is visible to a user adds one line under `[Unreleased]`, in the right group (Added, Changed, Fixed, Removed, Security). While there, it moves the lines of pull requests already merged under the date of their merge.

## [Unreleased]

### Changed

- New colours and fonts across the whole site: Inter and JetBrains Mono, a lighter text palette, stronger borders, and a white main button.
- The data provider's name is written the same way on every screen: HypeDexer.
- The menu and the page tabs follow the 14 sections of the new structure (Perpetuals, HIP-3, Spot, HIP-4, Validators, Portfolio margin, Priority fees, HYPE, Builder codes, Vaults, Projects). Yields, .hl Names and Perks moved to the tools page.
- The side menu is redone: one line per section, then Tools (Explorer, Learn, Wallet tracker, Alerts, All tools), and a partners block that stays in view. The network switch and the search field moved into it from the top bar. It is 240 px wide, a 64 px icon rail on narrower screens, and a drawer on a phone.
- The top bar is redone: it names the section you are in, then the Donate, settings and account controls, with the white Connect button last. On a phone the menu button sits in it. The page tabs now look the same everywhere: 14 px, the current one in bold with a thin cyan line under it, scrolling sideways on a phone. A section with a single page no longer shows a tab bar, and the section switcher that sat before the tabs is gone (the side menu does that job).
- On a phone, the signed-in top bar fits a 360 px screen: the heart, display settings, daily tasks, Telegram and Log out moved into one "More" menu next to your XP and avatar.

### Added

- Perpetuals, the page of one market at `/perpetuals/<market>` (still a preview, not linked from the tabs yet): price, funding and open interest hour by hour, what it costs to trade it, its liquidations, the large trades and TWAP orders, the top traders of a native market and the changes seen on it, with a switch to another market and the same page as a Report.
- HIP-3, Overview tab at `/hip3` (still a preview, not linked from the menu): how much of Hyperliquid's perpetual volume and open interest the HIP-3 DEXs carry, the daily volume and open interest by DEX over 7, 30 or 90 days, the active DEXs, the gap between mark and oracle price, the deploy auction and its price at the time of the read, the halted DEXs and the latest registered markets, as a Screen and as a Report. A figure the service could not read shows an en dash with its reason, never 0.
- HIP-3, DEXs tab at `/hip3/dexs` (still a preview): every HIP-3 DEX in one table (volume, open interest, how much of its open interest cap it has used, growth mode, fee scale, stake, since when, who deploys it), growth mode and fee scale by DEX, the HYPE each deployer has delegated against the 500K needed, and the addresses that serve more than one DEX, as a Screen and as a Report. The halted DEXs are one switch away. A figure the service could not read shows an en dash with its reason, never 0.
- HIP-3, the page of one DEX at `/hip3/dexs/<dex>` (still a preview): its volume, open interest, fees and stake, the daily volume and open interest over 7, 30 or 90 days, the markets nearest their cap, every market with its leverage and fee scale, the gap between mark and oracle price, its top traders, its settings and roles, the changes seen on it, every attempt to register a market on it, and the same page as a Report. A halted DEX opens with its real zeros. The DEX names of the DEXs tab and of the Overview now link to it.
- HIP-3, Auctions tab at `/hip3/auctions` (still a preview): the deploy auction at the time of the read (price, time left, floor of 500 HYPE), the last 20 auctions drawn as they fell, the past auctions with the winner and market where the source gives them, the registered markets by DEX and the causes of failed attempts over 30 days, 90 days or all time, every attempt to register a market with its result, and the same page as a Report. A figure the service could not read shows an en dash with its reason, never 0.
- HIP-4, Overview tab at `/hip4` (still a preview): the outcome markets open now, the contracts traded in 24 hours and the collateral locked, the ten most traded markets by contracts or by collateral, where the markets sit by category or by deployer, the next closing times, and the same page as a Report. Contracts are never dollars, and a figure the service could not read shows an en dash with its reason, never 0. The HIP-4 documentation stays at `/hip4/home` and its chapters.
- HIP-4, Deployers tab at `/hip4/deployers` (still a preview): every deployer of the outcome market registry and the protocol, with their open markets, contracts traded in 24 hours, collateral locked, the addresses that may act for them and the fee scales their markets write, the share of the section each one holds, and the same page as a Report. Fees earned by deployers are not shown yet: an en dash says why.
- HIP-4, one page per deployer at `/hip4/deployers/<name>` (still a preview): what a deployer of outcome markets runs now, its open markets with their contracts, collateral, closing time and the last price traded when one was seen, the addresses that may act for it and what each may do, the fee scale its markets write, and the same page as a Report. Deployer names are now links to it. Settled results and fees earned are not shown yet.
- HIP-4, Activity tab at `/hip4/activity` (still a preview): fills, buy notional, fees and users of the last full day and of the last 30 days, their history day by day with a mark where the fills jump without the amounts following, where the contracts of the last 24 hours are by category or deployer, the most traded markets, the mean of each hour of the day, how big a fill is, the latest fills, and the same page as a Report. A figure the service could not read says so, never 0.
- HIP-4, Settled tab at `/hip4/settled` (still a preview): what each outcome market settled to and how long after its closing time, the markets still awaiting their result, results by day and by category or deployer, and every result held in a list you can search, filter, sort and page through, with the same page as a Report. An instant the service only detected is written to the minute, with how much earlier it may be, and is in no median. A figure the service could not read says so, never 0.
- Spot, Overview tab at `/spot` (still a preview, not linked from the menu): the spot market over 24 hours (volume, fees, pairs that traded, tokens), the volume by day over 7 or 30 days, the largest rises and falls, the volume by token with a market cap only where it is verified, the quote assets, the bridged assets, the latest deploys and the deploy auction, with the same page as a Report. A figure that is not read says so, never 0.
- Spot, Markets tab at `/spot/markets` (still a preview): every spot pair with its 24 hour volume, price and change, searched by name and filtered by quote token, volume, idle and bridged pairs; the volume by day of the largest pairs, the pairs by size of volume, and the spread, depth and cost of a $10,000 order on the books of the 30 most traded pairs; the same page as a Report.
- Spot, Tokens tab at `/spot/tokens` (still a preview): every spot token with its 24 hour volume, price, supply, what its market cap stands on and its deployer, searched by name, number or token id and filtered by supply basis, pair, trade and bridge; who holds the bridged assets, the ten largest deployers, the volume by supply basis, and the same page as a Report. A market cap is given only where the holders of the token were read; a figure that is not read says so, never 0.
- Spot, the page of one token at `/spot/token/<number>` (still a preview): its price, volume, spread, depth, cost and market cap now, candles over 14 or 90 days, its pairs, the live order book and latest trades of a pair, supply, largest holders, the perpetual beside it and where it came from, with the same page as a Report. Every token name of the Spot tabs opens it. A figure that is not read says why, never 0.
- Spot, Launches tab at `/spot/launches` (still a preview): the deploy auction, with the price of the open slot as read and the start expected for the next one, the latest slots drawn one by one, what every past sale paid by date, by month and by price band, what became of the tokens sold, the refused purchases by cause, the tokens sold that have no pair yet, and the list of every sale with search, filters and sort.
- Spot, Order flow tab at `/spot/order-flow` (still a preview): the spot TWAP orders running now and what is left to buy and to sell on each pair (an estimate from the time elapsed, run down on the page), every running order in a list you can search, filter and sort, what became of the orders started in the last 24 hours, the orders that ended in error with their reason, the large trades of $10K, $50K and $100K and more, the latest trades of the busiest pairs, and the same page as a Report.
- Perpetuals, Liquidity tab (still a preview): how tight and how deep the books of the Hyperliquid perpetual markets are, the cost of a $10K, $100K or $1M market order where it is read, the hourly history of one market, a ranking of the cheapest and costliest, and the same page as a Report.
- A "Skip to content" link at the start of every page, and the phone menu now closes with the Escape key.
- Perpetuals, Markets tab (still a preview, not in the menu): every tradable perpetual market in one table you can sort, search and filter by perimeter, DEX and category, with the day's price moves, the markets at their open interest cap, volume by category and by maximum leverage, and the same page as a Report.
- Perpetuals, Liquidations tab (still a preview, not in the menu): how much was liquidated over 1 hour to 30 days, native or HIP-3, with the timeline and its busiest periods, every market, the size classes, the largest liquidations with a link to the wallet, the busiest minutes, and the same page as a Report.
- Perpetuals, Positioning tab (still a preview): how the 80 top traders are placed, never the whole market: their long and short exposure, how their long share moved over 24 hours to 30 days, the coins they lean on most, who is in the group, and the leaderboards of all traders and of HIP-3 traders, with a link to each wallet, and the same page as a Report.
- Perpetuals, Order flow tab (still a preview, not in the menu): the TWAP orders still to execute and what is left of them (marked as an estimate until they are counted from the live book), what the finished orders bought and sold by market, the large trades of $100K, $500K or $1M with who took them and since when they are held, the closed trades, the daily result when it is on, and the same page as a Report.
- Perpetuals, Funding tab (still a preview, not in the menu): the typical funding rate and who pays, the highest and lowest markets, the dollars that move each day, funding by DEX and category, the average by market over 1, 7 and 30 days, the markets that changed side and the same asset on several DEXs, with the same page as a Report.
- Perpetuals, Funding tab: an hour by hour grid of the 60 largest markets over 7 or 14 days (one cell per market and hour, ink where longs pay and blue where shorts pay, with a legend and a tip on every cell), and, from any market row, a window with that market's hourly funding over 7 to 90 days where a missing hour stays a gap. The Report gets an hour by hour chapter when the grid has been read.
- Perpetuals, Open interest tab (still a preview, not in the menu): the open interest of all 365 markets with its share, a one-hour, 24-hour and 7-day change for the 40 largest (the others show nothing rather than a zero), the hourly line of all, native or HIP-3 markets over 24 hours to a year with its market count said, the biggest rises and falls, concentration, DEX and category splits, the markets at their cap, and the same page as a written Report.

### Removed

- "Customize sidebar" and its mission: the list of sections is now the same for everyone. The social links moved to the page footer.

### Fixed

- HIP-3 and HIP-4 previews, after the checkup: the HIP-4 countdowns and the time in the top bar count from the read of the market list (they were up to an hour behind); the HIP-3 volume charts say since when the DEX has rows, not since when the table exists; the auction chart has a price line above its highest start and dates the highest price by its slot, and the last cleared price says its date is the slot's end; the auction figures of the HIP-3 Overview no longer spill out of their panel at 1024 px; the collateral of a DEX is never named when it is a stablecoin that is no longer issued; HIP-4 Where shows the markets by category and by deployer together instead of behind a switch; the registrations tables have one pager instead of two; a HIP-4 market names its deployer as "by fox"; the DEXs tab says which DEX each count of permissions belongs to; a DEX's size cap is written compact; the large trades of a market say for how many trades a liquidation is not said.

## 2026-11-17

### Security

- Next.js updated to 16.4.6, which fixes a known information-disclosure flaw in the versions before 16.4.5.

## 2026-11-11

### Added

- Elysium analytics pages show the time their figures date from.

### Changed

- The Elysium launchpads page loads its list 200 rows at a time instead of all at once.

### Fixed

- The Elysium fees page counts every fee, and shows the two shares that were missing.

## 2026-11-10

### Added

- Elysium mainnet is public and is now the default network.
- The Elysium data pages follow the network switch (mainnet or testnet).
- The Elysium builder tools work on mainnet.
- The Elysium overview shows the live mainnet head and its latest blocks.

### Changed

- The Elysium launchpads page only asks for the rows it shows, so it opens faster.

## 2026-11-05

### Changed

- On the dashboard, the amount left on a running TWAP goes down continuously, to the cent, instead of by steps.

### Fixed

- A running TWAP keeps moving until its next fill instead of stopping just before it.
- The reserve yield figure answers right after a new deployment instead of failing on the first visits.

## 2026-11-03

### Fixed

- The progress of a TWAP shown as an estimate moves with the clock too.
