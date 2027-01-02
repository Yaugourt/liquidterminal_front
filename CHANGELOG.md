# Changelog

What changed for the people who use Liquid Terminal, in plain words, newest first.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). There are no version numbers: `main` is deployed to production, so a section is the date a change reached `main`.

How to use it: every pull request whose change is visible to a user adds one line under `[Unreleased]`, in the right group (Added, Changed, Fixed, Removed, Security). While there, it moves the lines of pull requests already merged under the date of their merge.

## [Unreleased]

### Added

- Validators, every page: "All", "Charts" and "Tables" under the title show the page as a whole, its charts or its tables. The page fills the space each time, and what you sorted or searched stays.
- Validators, new charts. Overview: who holds the stake, and whether the largest stakers are undelegating. Validators: stake against commission, each validator's own stake against the 10,000 HYPE asked, and time away. Flows: which validators win stake from the others, how much of the queue the largest withdrawals hold, and the queue by day once our record holds seven days. Stakers: how many validators each address uses, whether the larger ones use more, how many addresses back each validator, and whether stakers stop just over a fee tier. One validator: where it stands, who is behind its stake, and how it compares with the active group.
- Stablecoins, every page: "All", "Charts" and "Tables" under the title show the page as a whole, its charts or its tables. The page fills the space each time, and what you sorted or searched stays.
- Stablecoins, new charts. Overview: how spot balances change from one day to the next, and the depth of the order books on both sides of $1. Supply: the ERC-20 supply held for HyperCore against the rest, and one balance chart per coin. Peg: what an order costs by size, both books, and hours by distance from $1. Flows: the running net, transfers per hour, each large credit, and the flows by day once our record holds seven days. Reserve yield: what each payment brought. One coin: its depth, its costs, its volume by day and the HIP-3 DEXs that use it.
- Bar charts of the new pages can be read with the keyboard: Tab reaches the chart, the arrow keys go from bar to bar, and a screen reader says each one.
- Traders: "All", "Charts" and "Tables" under the title work on the five pages, and each page now has charts to show.
- Traders Overview: how many wallets are liquidated each day, what an active trader pays a day in fees, the share of accounts in gain and in loss over four windows, and accounts against money by account size.
- Traders Activity: each day against a normal day of the same weekday, busy days against the move of BTC, fills against volume of the most active addresses, and how many markets they trade in.
- Traders Distribution: a curve of how much the largest accounts hold, a mirror of accounts and money by size, and the share of accounts in gain by size and window.
- Traders Leaderboard: the table as bars, the result against the volume and against the account value, and the largest losses beside the gains.
- Traders Exposure: what the top traders held long and short over 30 days, how much stands near liquidation, the markets that make or lose them money, and the positions by wallet.
- Priority fees and DAT: "All", "Charts" and "Tables" under the title show every panel, the charts only or the tables only. The page fills the space each time, and what you sorted or searched stays.
- Priority fees, new charts: what a fill that pays costs on average each day, in dollars or in HYPE, the burn by day of the week, how often the 100 largest payers pay against how much each time, and everything burned since 13 April 2026. "Burn over time" is also a table, with the fills, the addresses and the cost of a fill of each day. The Report has them too.
- Priority fees: "How much do the gossip auctions burn a day?" will show the burn of each slot day by day. The auctions are recorded one by one: until 14 whole days are there, a line says how many are.
- DAT, new charts from the figures already on the page: what each company states over time, what the declared HYPE is worth at each daily close, how fast the holdings change between two statements, and how late a figure is published. The stated costs and the changes between statements are also tables. Each says when the documents were last checked.
- HYPE, every page: "All", "Charts" and "Tables" under the title show every panel, the charts only or the tables only. The page fills the space each time, and what you sorted or opened stays.
- HYPE, new charts. Overview: how far HYPE is under its peak, its change month by month, whether it moves with BTC and how much wilder it is, how far it moves in a day, and the spot volume by day and by weekday. Supply: whether the fund buys more HYPE than staking creates, what the launch wallets hold now (with how many were checked and which two were left out), how much the largest addresses hold together, and where the circulating HYPE sits. Buybacks: what the fund paid within the range of each day, whether it buys more when HYPE falls, at what prices it bought, and its running total. Revenue: whether Hyperliquid earns more when BTC is wild, this year against the one before, the months, the weekdays, the newer sources and the best days.
- HYPE, new tables: every day and every month of the price, past falls of 20% and more, every day of the buybacks with the price paid, buys hour by hour, and every day and month of the income. The Report has a chapter for each new subject.
- Priority fees: "Who pays, day by day" shows the share of the HYPE paid by the ten largest payers and by the largest one, and how many of the 100 largest are new against the 30 days before. It says "Not collected yet" until the service keeps a ranking every day.
- Traders Leaderboard: "Winning often against earning" sets the share of trades won against the result over 24 hours, one dot per address, for the most active addresses.
- Validators: "Concentration by day" shows the share of the stake held by the Hyper Foundation validators and how few validators hold more than a third. It is drawn from seven daily readings on; the days before our first reading are said to be not collected.
- Perpetuals, every page: "All", "Charts" and "Tables" under the title show every panel, the charts only or the tables only. The page fills the space each time, the choice is kept in the link and from tab to tab, and what you sorted or searched stays.
- Perpetuals, sixteen new charts. Markets: 24h moves and funding rates of every market by category, and how few markets make most of the volume. Funding: the share of markets where longs pay hour by hour, today's rate against the longer averages. Liquidations: how many there were over time, and in "By size" events against dollars. Liquidity: bids against asks, and the hours when the book is thin. Order flow: the money running TWAP orders still have to spend, and in "Large trades by market" who hits, buyers against sellers. Positioning: what the top traders hold long and short, and the lean of each. Open interest: turnover by category, and the HIP-3 share. A market's page: open interest in coins under the dollars. Overview: the share of spot in the fees.
- HIP-3, every page: "All", "Charts" and "Tables" under the title show every panel, the charts only or the tables only. The page fills the space each time, and what you sorted or searched stays.
- HIP-3, new charts. Overview: how many times the open interest changes hands each day, the DEXs once the largest is taken out, and perp open interest by category. DEXs: the same turnover for each DEX, the gap between the mark and the oracle for every live market, the volume of every market, and the markets added by month. One DEX: the oracle gap and the funding of each market, and how much of it sits in its few largest markets. Auctions: the attempts by month, registered or failed, and which DEX registered in which month.
- Spot, every page: "All", "Charts" and "Tables" under the title show every panel, the charts only or the tables only. The page fills the space each time, and what you sorted or searched stays.
- Spot, new charts. Overview: the share of HYPE/USDC and the volume by weekday. Markets: the moves of every pair by size, and what a $10,000 order costs to buy against to sell. Launches: HYPE paid per month, and how long a sale waits in its slot. Tokens: how many tokens of each quarter still trade, the volume by age, and how few tokens make most of the volume. Order flow: what running TWAP orders have left to buy and sell by the time they end, their size by length, and the ten wallets with the most left. A token's page: the volume by hour of the day, and the average trade size.
- HIP-4, every page: "All", "Charts" and "Tables" under the title show every panel, the charts only or the tables only. The page fills the space each time, and what you sorted or searched stays.
- Vaults and Portfolio margin: "All", "Charts" and "Tables" under the title, as on Perpetuals. A panel that has a chart and a table of the same figures shows the chart in Charts and the table in Tables.
- Vaults, Overview: "Do bigger vaults do better?", one dot per vault worth $100K or more, with a line at the median vault instead of an average that the largest one decides.
- HLP: does it grow by earning or by deposits, how far it fell from its best, which part of it earned over 30 days, does it earn every day, and are withdrawals many or a few large ones. HLP's own account now has its 30-day gain.
- User vaults: how few vaults hold the money, and whether leaders with more of their own money, or older vaults, do better. Ages, leader shares, gains and leaders have a chart each.
- One vault: "Steady, or a few lucky days?", the gain of each day over 30 days and what is left without the three best; and what the vault is betting on.
- Portfolio margin: how high the borrow rate can go, what borrowers owe in interest each day, whether money comes in or leaves, and whether the largest borrowers are covered by a short. In Tables: the reserves one a column, the suppliers, the first accounts to pass if HYPE falls, and the history day by day.
- Builder codes, all four pages: "All", "Charts" and "Tables" under the title. New: how much of the money the largest apps make rank by rank, what users pay on each app (the app's fee and the exchange's), what most apps charge, the fees per user, the size of a fill, and whether apps still find new users. A builder's page adds its new users, its best month and every day in a table.
- Projects, Overview, Directory and a project's page: "All", "Charts" and "Tables" under the title. New: which projects earn the most on what they hold, how far each one is from its best day, which ones gained week after week once HYPE's own move is taken out, and, on a project's page, whether it has grown or HYPE went up. A page with nothing to draw keeps a single view.
- HIP-4, new charts. Overview and Deployers: the markets listed against those that traded. Overview: the activity day by day, and what closes in the next 14 days with the collateral locked in it. Deployers: contracts per USDC locked, and the open markets that traded. Activity: USDC bought per fill, fees per $10,000 bought, fills against contracts by size, and how much sits in the busiest markets. Markets: the odds of every price ladder side by side, the contracts traded at each strike, and the collateral by closing day; in tables, every price ladder and the closing days. A deployer: its closing calendar, its busiest markets, and contracts per USDC locked. A market: contracts per trade, hour by hour, and the hours of the day it trades. Settled: the share that ended on Yes, day by day and by deployer or category.
- Projects, a project's page: "Which months did it grow?" shows what the project gained or lost each month, counted in HYPE, over the last twelve months. In "Tables" it gives what it held at the end of each month.
- Builder codes, Builders: "Tables" now also gives the apps by the fee they charge, with their part of the volume, their fees and the one that earns most, and the smallest, median and largest average trade of three groups of apps.
- HLP: "HLP on liquidation days" sets HLP's result of each day against what was liquidated that day, and "HLP followers and value" sets the number of followers against the value, each from the first day. The first says how far back the stored liquidations go; the second says "Not collected" until the service collects the follower counts.
- Portfolio margin: "HYPE funding against the USDC loan" shows day by day whether the funding of a HYPE short pays the USDC loan, fees not counted. It says "Not collected yet" until the service collects its data.
- HIP-4 Markets: "Odds by strike" shows where the quotes put BTC, HYPE and other prices at a closing time: the odds of ending above each level, the price at even odds and the range that holds four chances in five.
- Perpetuals Open interest: "Positions or price" splits the change of open interest over 1 hour, 24 hours or 7 days between the positions opened or closed and the move of the price, for all markets and for the ten largest changes.
- Perpetuals Overview: "Hours of activity" shows at what time of the day a market trades the most, one dot a day for each UTC hour over 7 days, in estimated dollars.
- Spot, Markets: "Breadth by day" shows, for each of the last 60 days, how many pairs traded $10K or more and the share of the five largest.
- Spot, Launches: "Trading by price paid" shows, for each price band of the deploy auction, how many of the tokens sold traded in the last 24 hours.
- HIP-3, Overview: the share of HIP-3 in all perp volume and open interest day by day, and perp volume by category over the last five weeks, on screen and in the Report.
- HIP-4 Activity: the Users view of the history shows distinct users and fills per user one under the other, to see whether fills rise with more addresses or with more fills by each. The Report says it too.
- Search (Ctrl K): the HIP-3 markets still open and the HIP-3 DEXs can be found, by ticker ("TSLA"), full name ("xyz:TSLA") or DEX.
- Priority fees: "Burn when BTC moves" sets the HYPE burned each day against how far BTC moved that day.
- Priority fees: the payers show a longer bar, the first payer gives its share, and the median label no longer sits on the bars.
- Priority fees: "Gossip auction prices" shows what each gossip auction of the last 24 hours cost, slot by slot, also for those the data source keeps no price for: the next auction starts at 10 times it.
- Priority fees: "Fills and addresses that pay" gives, day by day, the share of all fills that paid for priority and how many addresses paid.
- Priority fees at `/priority-fees` (preview): HYPE burned by order priority over 24 hours or 7 days, the burn day by day, the addresses that paid most, the last fills that paid with their rate, the gossip auctions running now and the nodes that won them, with a Report.
- Portfolio margin: each borrower shows how much of its collateral it has borrowed, with a mark at its limit.
- Portfolio margin: "If HYPE falls" shows how much of the debt found would pass its liquidation line as the price of HYPE drops, up to 50%. It is an estimate, and the panel says what part of all the debt it covers. Where one large account crosses close to a round fall, it gives a range instead of one figure.
- Traders Exposure: "Paid or paying to hold" shows, by market, what the open positions of the top traders would pay or receive in funding in one hour at the current rate. It is not the funding they paid.
- Vaults, Overview: "Which vaults paid for their risk?", one dot per vault read, sets the return of 30 days against the deepest fall on the way.
- Portfolio margin: "HYPE supplied and its price" shows the HYPE posted as collateral, in units, under its price, with the days the price fell 5% or more shaded.
- A preview of the rebuilt Portfolio margin page at `/portfolio-margin`: what is borrowed, lent and posted as collateral, every reserve with its caps, rates and utilization over time, and the accounts found with their debt, collateral and hedges. Not in the menu yet.
- Portfolio margin, Report: the tables fit a phone. The reserve names ran into the next column; a phone now shows fewer columns, a computer shows them all.
- Traders Exposure: "In profit since entry", one dot for each open position of the top traders in the largest markets, by how far the price moved since they entered.
- Traders Leaderboard: "Where the result came from" splits the result of the first five accounts between perpetuals and the rest of the account, with its path over the window. It shows the result of the address alone beside the one of the table, which adds the sub-accounts of a main account: the two can have opposite signs. The FAQ of the Traders pages says how sub-accounts are counted.
- Traders Activity, By weekday: each UTC day is a dot with the median of its weekday, in place of one average bar. The averages mixed each day with the day before: a Monday carried half of its Sunday.
- Traders: the Leaderboard and the most active addresses show a bar of the measure they are ranked by, and the open positions of Exposure open on 20 rows instead of 50.
- Traders, Overview and Distribution: on a 1024 px screen the small lines of the top panel no longer run into each other; their labels are shorter.
- Traders, liquidated wallets: says the liquidations are not stored instead of "No liquidation in the window" when our table is empty.
- Traders Exposure at `/traders/exposure` (preview): what a group of top traders (up to 80 wallets from the 24 hour lists) holds on native perpetual markets, by leverage, margin type and distance to liquidation, every open position paged by 50, the exposure by market and the wallets liquidated in 24 hours, and a Report. Top traders, not the market: no signal. A position Hyperliquid gives no liquidation price for shows a dash, and a distance above 100% reads "> 100%" and is counted apart as indicative.
- Traders, Report of the Exposure and Distribution tabs: the tables fit a phone. They scrolled sideways or their first column ran into the next one; a phone now shows fewer columns, a computer shows them all.
- Traders, on a phone: the size, result, concentration and exposure tables of the Screen fit a 360 px screen without scrolling sideways.
- Traders Overview at `/traders` (preview, not in the menu, not indexed): the counts of addresses that traded, the results and sizes of the listed accounts, concentration, liquidated wallets, the Top 5 of the week and the largest positions of the top traders, with a Report.
- Traders Leaderboard at `/traders/leaderboard` (preview): the listed accounts of Hyperliquid's ranking file ranked by gains, losses, volume, account value or ROI over a day, a week, a month or all time, or every address the data source ranks, with a search by address, the accounts staying at the top across windows, and a Report.
- Traders Activity at `/traders/activity` (preview): how many addresses traded in 24 hours, 7 days, 30 days and all time, the 24 hour count hour by hour with its weekday means, the addresses with the most fills over 1 hour to 7 days, and a Report.
- Traders Distribution at `/traders/distribution` (preview): the listed accounts by size, how few of them hold the value, the volume, the gains and the losses, the results by size and their spread, for each window, and a Report. Listed accounts only, no address and no name.
- Builder codes, Builders: "Many users or a few large ones" places each builder by its users and its volume.
- Builder codes: the tables of builders, names and weeks show a bar of their measure, and a count of active builders that never changes is a sentence instead of a chart of equal bars.
- Builder codes, Overview and the page of one builder: on a 1024 px screen the small lines of the top panel no longer run into each other; their labels are shorter.
- Builder codes at `/builder-codes` (preview): builder fees, volume and users over 1 hour to 30 days, the top builders, the fee split and concentration, a Builders tab ranking every builder, and a page for each builder with its markets and largest users, with a Report on the Overview. Codes that belong to other trading tools show their address only.
- Builder codes, Trends tab at `/builder-codes/trends`: builder fees by day for the largest builders, builder-user pairs, active builders, the concentration of each day and the last 13 weeks, with the days that were not read shown as hatched gaps, and the recent 24 hour, 7 day and 30 day fees apart.
- Builder codes, Trends: "What does each app charge me?" gives the fee rate of the 12 largest builders, one dot a day over 30 days with the median, in basis points of the volume traded through them.
- Builder codes, page of one builder: "Is this app growing, or was it one good week?" draws its fees and users day by day over five weeks, with its best seven days in a row standing out and the same comparison for all the builders followed. Days whose file is still to come are hatched, and an address that is not followed says so.
- Builder codes, on a phone: the message of a panel that could not load no longer runs over its title.
- Builder codes, Trends: "Recent windows" keeps its height while it loads or when it has no figure, so its message no longer runs over the title.
- Builder codes: volume was labelled "buyer side" on every page of the section. It counts every fill that carries a builder code, buys and sells; the labels, the FAQ and the Reports now say so. No figure changed.
- Builder codes, Report view on the Builders tab (the ranking, how much the largest builders hold, where names come from) and on the page of one builder (its activity, markets and largest users). The Report button opened an empty page there.
- Builder codes, Reports of the four pages: the tables fit a phone. They scrolled sideways or their first column ran into the next one; a phone now shows fewer columns, a computer shows them all.
- Projects section, four pages: an Overview of the ecosystem directory, the Directory itself (search, one category at a time, sort, pages), a page for each project with the figures a third-party index gives it on Hyperliquid, and Public goods (approved entries, the submission form, your own submissions with the moderator's answer).
- Projects, Overview: "Did deposits move, or only HYPE's price?" sets the 30 day change of each project's value on Hyperliquid, from a third-party index, beside the change of HYPE over the same 30 days.
- Projects, Report of the Overview: the tables fit a phone. They scrolled sideways or their first column ran into the next one; a phone now shows fewer columns, a computer shows them all.
- Projects Directory, on a phone: the "Data attached" filter fits the screen; its last choice was cut off.

### Fixed

- Adding a project: a banner file is sent when the logo is a link, and a banner link when the logo is a file. The form said the project was created and left the banner out.
- Adding a project category: when it is refused, the message says why. It only said "Failed to create category".
- Adding a project with a logo file and a banner file works. The two together were always refused.
- Adding a project: when it is refused, the message says why: the project is already listed, a field is too long or not valid, the image is too large or not an image. It only said "Failed to create project".
- Adding a project: the form says how long a description may be, 10 to 255 characters, and how many yours has, before you send it. A longer one was refused only after sending, with no reason given.
- Projects: a project that was in the directory twice, under two spellings, is listed and counted once; its other number leads to the page of the one kept, and a search on either spelling finds it, on the old list and in the site search too. The figures of the third-party index carry the time the index was read, not the time of our copy. The old project pages give the same change over 7 days as the new ones.
- Portfolio margin, "Are the borrowers betting on HYPE, or covered?": a short now covers only what its own account posts. The part of a short above that was counted as cover for other accounts: on the accounts read on 18 December the share is 37.0%, not 39.0%.
- Portfolio margin, Capture of "Are the borrowers betting on HYPE, or covered?": the legend of the image states how many accounts are drawn in it. It said 10 even when the image had room for fewer, and an image made on a phone had no legend.
- Portfolio margin, day by day: 7D and 30D hold whole days, and the first one is compared with the day before it instead of saying "No reading the day before". Today stays lighter until midnight UTC and is never the "last whole day"; the days past 80% borrowed are counted on whole days only.
- Portfolio margin, who can use it: the questions, the Report and the page in the menu now say that Hyperliquid also lets in a small account with more than $5M of weighted volume, and that we do not check those. The other rules were read again in Hyperliquid's documentation; the page in the menu no longer says that an account is always liquidated whole.
- Portfolio margin: when the search for accounts is switched off, the page says so instead of announcing that it will be read by itself. A missing sample leaves a gap in the lines, and what is borrowed keeps one colour from chart to chart.
- Projects, after a check of every chart. The change over 7 days comes from the value we store each day: one project read -47.2% when it had lost 4.4%. Without the two days there is no figure, and the cell says why. The Directory counts every project that earns fees, as the Overview does. "Who is gaining value, week after week?" paints a gain or a loss only when dollars and HYPE agree, and says how many weeks the price of HYPE alone may explain. The three largest import days are looked for in the whole list, "Now" gives its date, and stored days that could not be read are an error with a Retry, no longer "not collected yet".
- Builder codes, after a check of every chart. By week: a week in progress says so; one that is over and waits for its last files is "not fully read yet"; one that lacks a day, or the files of some builders, has no figure and no rise or fall is told of it. The Report warns of what was not read in the words of the screen, and counts the builders behind once each. The daily figures say that they are those of the builders followed, not of every builder, and from which day the files of some are missing. Protocol fees are no longer said to go to Hyperliquid alone: the deployer of a HIP-3 or spot market can keep a part of them.
- Traders, after a check of every chart. Exposure: the liquidation curves say that each market is taken alone, and how many positions they are made of; in a fall of every market at once, cross margin positions would be liquidated sooner. Distribution and Overview: accounts that never traded hold most of the value listed; the panels say it, and "Have traded" leaves them out. Money deposited in vaults is said to count twice. Activity: the Report names the same busiest weekday as the Screen. Leaderboard: the order by account value says that it ranks accounts that traded. The Reports say when a figure is out of date or not stored yet, and a Report table gives every position. A count of liquidations with hours missing, and a record shorter than its window, say so. The shared images of the results by class keep their fifteen rows.
- HYPE, burn: the card no longer says that the order priority stops at 8 bp of the notional. Hyperliquid lets an order set a higher rate; for an order that executes at once it is then no faster, and only breaks ties.
- HYPE, after a check of every chart. Revenue: an empty panel gives the true reason (which origins were never read, or how many days it needs and has), and the Report no longer calls a quarter complete when its total lacks an origin. The new sources of income are ranked at the same age, the quarter the fees start in is drawn as a part quarter, and a day that lacks an origin has no "Total". Buybacks: the figures of the pace follow the unit chosen. Supply: each class of holders has its two ends. A price scale that does not start at zero says so. In the Capture image, full-width charts are no longer cut at the right, and the tiles and the rows of two lines no longer run into each other.
- Priority fees: a median of an even number of values is now between the two middle ones, where the page took the lower of the two. What the ten largest payers pay a fill was given about a tenth too low; the other medians move by less.
- Priority fees: the page said that Hyperliquid caps the rate of an order at 8 basis points. It does not: for an immediate order (IOC), above 8 a higher rate is no faster and only breaks ties between orders received at a similar time; for a resting order (ALO), the rate sets the place in the queue.
- Priority fees: the gossip burn adds every auction with a known price, so it agrees with "Gossip auction prices", and its tile says since when it counts: it does not follow the 7 days switch. Where the readings miss one of the three slots, the tile, the winners and the Report say so. The pages that spoke of two gossip auctions now say three.
- Priority fees and DAT: the bars of "Burn over time", of the rates paid and of "How fast do the holdings change?" give their figures on a tap and with the arrow keys, not only under a mouse. On "All", the small days of April and May are drawn too.
- Priority fees and DAT: the image a panel gives no longer cuts the right side of a wide chart, nor prints the lines of the DAT tables over one another.
- Spot token and HIP-4 market pages: candles the server has not read yet are asked for again every 15 seconds, no longer every 2 or 10 minutes, so the price, the hours and the order size appear as soon as it has them.
- Priority fees: "Payers" and "Do large payers pay more each time?" are one panel with one 24h / 7d switch, so the chart and the table can no longer show two different windows.
- HYPE, figures that said more or other than they held: the concentration now says which share counts the three special addresses; months up, best and worst count whole months only; a launch wallet counts as kept from 90% of its balance; partial months, estimates and the days the fund’s running total covers are said as such; and Supply no longer reads as a page of an earlier day while the launch wallets wait for their daily check.
- Traders: a figure that could not be read now says so, with a retry, instead of "not collected yet". The 24 hour liquidation figures carry their own read time, the median result of the Leaderboard shows losses as negative, the 0.01% line has its right name, "BTC moves" credits HypeDexer beside Hyperliquid, and the Activity Report compares busy and calm days only from 14 days, as the page does.
- Projects: when the third-party index or HYPE's price could not be read, the panels say so instead of showing 0; the figure per $1M is named per $1M of TVL; a month is "so far" only while it is the current one.
- Portfolio margin: "Are the borrowers betting on HYPE, or covered?" now says it counts only the largest borrowers by debt, and out of how many; "Days supply grew" leaves out today, which is not over.
- DAT: "Is each company adding HYPE?" and "Every statement" are one panel: the charts in Charts, the table in Tables, both in All.
- Builder codes, page of one builder: the users of each day are drawn once, in "Is it still finding new people?", new and returning together, instead of twice.
- Vaults, Overview and HLP: a panel with nothing to show is one line, and its neighbour takes the whole row. "Net flow" opens on 30 days when nothing moved over 7 days.
- HLP: under "Does HLP earn every day?" the table lists the same days as the title and its figures, and "Which part of HLP earned?" is now in one panel with the table of the parts.
- Portfolio margin, on a phone: "HYPE funding against the USDC loan" has its title once.
- Charts of the new pages: the figures of the scale have their own column on the left. They no longer sit on the first bars, or on the start of a line.
- A panel that could not be read stays short beside a tall neighbour, instead of an empty box of the same height.
- On a phone, an open panel no longer has an empty line above its figures: Capture and the alert bell sit beside its title.
- Daily bar charts: the dates under a long series no longer overlap.
- Dashboard: a TWAP order in the market of the stablecoin that is no longer issued reads "retired token", not a market number.
- DAT: the charts that need the daily closes of HYPE are there even when nobody opened a HYPE page before. While the closes are not read, one line says so in their place, on the page and in the Report.
- On a phone, a sorted table keeps its order when you go from "Tables" to "All" and back.
- A panel that has nothing to show or could not load takes a short height instead of leaving a large empty area.
- In the "Charts" view, the image made by Capture shows the whole chart, with its axis and its legend.
- Perpetuals Overview: "By category", "By DEX" and "Market order cost" end level, with no empty band under the shorter ones.
- A Report that fails to draw no longer takes the whole page: a short message stands in its place, with "Try again" and "Back to Screen".
- Every section: when one read fails, the message and its Retry button have their own place. They sat on the buttons or on the source line of the panel.
- On a tablet held upright, the Connect button is no longer cut at the right of the top bar. The donation card has no text under 12 px.
- Reports of DAT and of Vaults Overview: an answer with an empty list no longer breaks the page. The Report leaves out what it cannot write, or says there is nothing to report.
- HLP on liquidation days: the panel and the Report say that a day runs between two readings of HLP, with its number of hours, and that the liquidations are counted over the same hours.
- Projects: "Gained more than HYPE" now reads "Did better than HYPE". When HYPE falls, a project can do better and still lose value.
- Portfolio margin, HYPE supplied and its price: a day is counted as a fall only once it is over.
- HIP-4, Report of the Activity tab: the table of the most traded markets fits the sheet on a phone and on a small laptop. A long title now takes two lines instead of pushing the figures out.
- Dashboard and HYPE charts: the dollar scale names the real value of each line. Lines at $1.35M and $1.8M were labelled $1M and $2M.
- Dashboard, Explorer, Wallet tracker, HyperEVM, Elysium, Yields, Export and Learn: when a figure cannot be read, the page shows a dash and says it is unavailable, instead of "$0.00", "0 markets", "No recent deploys" or a loader that never ends. A real zero still shows as zero.
- Spot and perp deploy auctions: while the auction cannot be read, the price is a dash. The site showed 500 HYPE, and "MONEY, 526 HYPE" as the last sale when the past auctions were missing.
- Perpetuals Overview and Liquidations tab: when the recording of liquidations is late, the panels say "Feed late" and since when instead of showing a calm period, and with nothing recorded at all they say the liquidations are not read instead of showing zeros.
- Wallet pages: the net worth and the holdings value every spot token at Hyperliquid's mark price. Only the 100 most traded tokens were counted, the others silently for nothing: by that rule one wallet comes to $17.9M, and Hyperliquid gives it $30.05M. A token without a price shows a dash and is named in the total.
- Wallet pages: the net worth and the positions count every HIP-3 DEX, which were not read at all (one wallet holding $56M on a HIP-3 DEX came to $15). On a unified or portfolio margin account, the money behind the perps is no longer counted twice, and the margin and leverage figures use the balances that really back the positions.
- Wallet pages: a perp position shows its value at the mark price (it was its size at the entry price), and a dash when it has no liquidation price.
- Wallet pages: when an account or a part of it cannot be read, the page says so instead of showing $0.00 or "no open position". The total names what it leaves out, HyperEVM included. On a phone, the chart's tabs and periods no longer overlap.
- Spot, Launches and Order flow on a phone: an open panel no longer writes its title twice.
- Spot, Order flow: "Largest against volume" names a pair only if it traded $10K or more in 24 hours; a pair that traded a few dollars no longer leads with a ratio of thousands of percent.
- Spot, on a phone: the small lines under a figure no longer run into each other on a token's page (market cap) or in the deploy auction (slot times, "none at the read").
- Spot, the page of one token, and HIP-4, the page of one market: the notes under the first figures no longer touch the lines between them.
- Spot, Tokens: on a wide screen "Holder list not available for this token yet" stays on one line instead of touching the lines of the table.
- Spot: the texts on bridged assets say a bridged token is meant to follow an asset of another chain or market, and that the page does not check that a reserve covers it.
- HIP-4, the page of one market: beside the rules, when the template that words them was read.
- Live order books: when the feed behind a book cannot be reached, the page says so with a Retry instead of saying there is no book, and the book comes back by itself.
- Spot, right after a restart of the API: while the deployers of the tokens are being read, the bridged figures and the shares of the deployers show a dash that says so, instead of 0.0 %, "No bridged asset listed" or a top five of 100 %.
- Perpetuals, Positioning: the "Account" columns are gone (the figure covered the main perps account only and was often 0 or wrong), and "Unrealized" reads "Unrealized, main perps", with a dash when unknown: HIP-3 is not counted.
- User vaults, "Do most vaults gain?": it opens on every open vault instead of those worth $10K or more, which hid most of the vaults that lost. It says how many closed vaults are not counted, and what a higher choice leaves out. The Report does the same.
- HLP: "HLP followers and value" no longer says that fewer followers means many leave. The value of HLP also moves with its own result, and a follower can take out a part only.
- Vaults: a value drawn on a scale that does not start at zero says so, so that a move of 0.25% is not read as a climb.
- One vault, opened in "Charts" before its first reading: the page says how many charts are to come, instead of "No chart on this page".
- Vaults, smaller ones: "Which part of HLP earned?" counts the parts read only, the value beside the positions of HLP says which accounts it is about, a quarter without a vault says so in one line, and the median of the vaults is a line on "Do bigger vaults do better?" instead of a second chart of the same returns.

### Changed

- Priority fees: when the ranking of payers is switched off on the service, which is its default, the page and its Report say so in one line, and "Priority at a glance" gives what one address pays on average in place of the share of the ten largest.
- New pages: a panel or a Report that gets no answer says so after 15 seconds, with a button to try again, instead of staying empty for up to 50 seconds. It also says so while the site is still trying by itself. If the answer comes later, it is shown.
- Wallet tracker: the totals of the first row say what they add up (the top 50 traders, the 100 most active addresses). They read as totals of the whole market.
- New landing page: it presents the sections of the terminal, each with a link and most with a figure (30 full days of fees or income, HYPE staked, money held in vaults), three live figures with their source and read time, the tools and the related products. It replaces the summer page, its old screenshots and its sample alerts.
- Perpetuals pages, from the checkup: the Missions button moved into the top bar and no longer covers figures; panels side by side keep their own height instead of stretching into empty space; a value the source does not give shows a dash that says why, never a blank cell; Fees paid shows the 24-hour figure while the daily history is being kept; Order flow no longer shows the two daily result panels while that feature is off, lists perpetual TWAPs only and says "est." once per row; every ribbon tile of Order flow names its window; tables never scroll sideways any more: when one is wider than its panel, on a phone or a desktop, its last columns fold into each row and open with a chevron, and come back when there is room; TWAP orders refused at their start (an error with nothing executed) are counted apart, so the orders started and the error share speak of orders that traded; the Funding Report gives the second statistic of the native and HIP-3 rows instead of a dash; the Positioning cohort rule says that a wallet with no native volume over 24 hours is left out; the top bar's "updated" time is the page's latest read, never older than a time a panel shows; a panel title is never cut to make room for its filters; Top traders and Changed side fit their box on a desktop; an empty panel no longer keeps the height of its data; chart axes drop repeated or crowded labels; the open interest caps panel of HIP-3 DEXs is hidden while it is not read; a negative fee in the rankings is explained as a maker rebate; the History and Net bias charts take the height of the panel beside them; Moves says how many markets it compares in its title instead of a figure on its own row; a zero draws no bar; By segment shows the DEX and the category tables together; in the Reports, a table label never runs under the next column, two tables in one figure stand apart, gains and drops (and highest and lowest funding) are two tables, and Funding table 1 adds what each side pays a day; "Other" is explained as the HIP-3 markets Hyperliquid lists in no category; on a phone, the seven Perpetuals pages open on their summary panel, every other panel is folded on its title and one line until tapped, and a table shows 10 rows before "Show all".
- The Reports of the HIP-4 Overview and of a HIP-3 DEX open with a figure beside the findings: open markets by time left and by category, volume per day.
- New colours and fonts across the whole site: Inter and JetBrains Mono, a lighter text palette, stronger borders, and a white main button.
- The data provider's name is written the same way on every screen: HypeDexer.
- The menu and the page tabs follow the 14 sections of the new structure (Perpetuals, HIP-3, Spot, HIP-4, Validators, Portfolio margin, Priority fees, HYPE, Builder codes, Vaults, Projects). Yields, .hl Names and Perks moved to the tools page.
- The side menu is redone: one line per section, then Tools (Explorer, Learn, Wallet tracker, Alerts, All tools), and a partners block that stays in view. The network switch and the search field moved into it from the top bar. It is 240 px wide, a 64 px icon rail on narrower screens, and a drawer on a phone.
- The top bar is redone: it names the section you are in, then the Donate, settings and account controls, with the white Connect button last. On a phone the menu button sits in it. The page tabs now look the same everywhere: 14 px, the current one in bold with a thin cyan line under it, scrolling sideways on a phone. A section with a single page no longer shows a tab bar, and the section switcher that sat before the tabs is gone (the side menu does that job).
- Search (Ctrl K): what matches the text best comes first. "BTC" opened the address of a deployer on Enter; it now opens BTC.
- On a phone, the signed-in top bar fits a 360 px screen: the heart, display settings, daily tasks, Telegram and Log out moved into one "More" menu next to your XP and avatar.

### Security

- Priority fees: the IP of a node that won a gossip auction reaches your browser with its last part already hidden. The page used to receive it whole and hide it itself. Winners are still counted on the whole address, so two of them that look alike stay two lines.

### Added

- HYPE Revenue: "Income in HYPE" shows how much HYPE a day of protocol income buys at the close of that day, since November 2024.
- HYPE Buybacks: "Hour of the day" shows at which UTC hour the Assistance Fund buys, with the median of each hour and whether the busiest one holds.
- HYPE Overview: "HYPE when BTC falls" sets the daily change of HYPE against that of BTC, and counts how often HYPE fell more. Past days, not a forecast.
- HYPE Buybacks: "Share of the HYPE volume" shows the part of the HYPE/USDC spot volume the Assistance Fund bought each day.
- HYPE Supply: the largest holders show a bar of their balance.
- HYPE, four pages at `/hype/overview`, `/hype/supply`, `/hype/buybacks` and `/hype/revenue` (still a preview, not linked from the menu; the current HYPE pages do not change): price and supply, the walk from the maximum to the circulating supply, holders, what the Assistance Fund buys per day and per hour, the protocol income by origin with its estimated parts hatched, and the reserve yield with its next expected date, each as a Screen and as a Report. A day that was not read is hatched, never drawn as 0, and old figures say when they were read.
- Vaults, Overview: "Do deposits follow results?" sets the net flow of 30 days against the return, one dot per vault read; its second view shows, for each of the ten largest, whether its own result or the money of depositors moved it.
- Vaults: the depositors show a bar of their value.
- Vaults, User vaults: "What became of the vaults" shows, for the vaults opened each quarter, how many are closed, open with less than $1K or open with $1K or more.
- Vaults, four new pages (still a preview, not linked from the menu): Overview at `/vaults/overview`, HLP at `/vaults/hlp`, User vaults at `/vaults/user-vaults` and the page of one vault at `/vaults/vault?address=<address>`. They give value, net flow, gain and return as separate figures with their window, the positions, the depositors listed, the withdrawals, and every open user vault in one table you can search, sort and filter. Each page also reads as a Report. The current vaults pages do not change.
- Stablecoins: the spot balances are a line, so their changes can be seen, and the largest credits show a bar of their amount.
- Stablecoins, a section of its own (still a preview, not linked from the menu): how many dollars sit on Hyperliquid and how that is established, where the USDC reserve is held, the order books of USDT0 and USDE against USDC with their closes hour by hour, the USDC credited to HyperCore over the last 24 hours, the payments of the USDC reserve yield with the next expected day, and a page for each of the three stablecoins, as a Screen and as a Report.
- Stablecoins, Flows: "Is USDC entering or leaving HyperCore?" draws each of the last 24 hours in both directions from one zero, with the net of the hour. It covers the HyperEVM route only, and keeps the linked contract apart from the other accounts.
- Stablecoins, Peg: "When does USDT0 trade most?" sets the 90 days of hourly volume side by side by hour of the UTC day, one dot a day with the median. An hour without a trade counts as $0, and the panel says that volume is not depth.
- Stablecoins Overview, on a phone: the headers of the "What each is used for" table no longer touch.
- Validators Flows: the pending withdrawals show a bar of their amount.
- Validators, rebuilt as a section of its own at `/validators/overview` (still a preview, not linked from the menu; today's validator page is unchanged): how much HYPE is staked and what it pays net of commission, every validator with its share, commission, reward rate, uptime and own stake, what the 100 largest stakers delegate, undelegate and move, what is waiting to leave staking and when, how the stake is spread over every staker, and a page for each validator, as a Screen and as a Report. Histories start with the first daily reading kept and say since when.
- Validators, on a phone: addresses and tier labels no longer run into the amounts in the Flows, Stakers and validator pages.
- DAT: "Price and stated cost" sets the daily close of HYPE against the cost each company publishes, from the day it is stated for.
- DAT, a page of its own at `/dat` (still a preview, not linked from the menu): the public companies that declare HYPE holdings, what each one states with the day, the document and the sentence, what changed between two statements, the cost when the company publishes it, and an estimate of the value and of the share of the supply, as a Screen and as a Report. A figure the document rounds is marked "about", and the sum of the statements says what it mixes.
- DAT, Report: on a phone, the date of a published cost sits under the company's ticker. The company's name ran into the date.
- DAT, on a phone: the "latest" label no longer runs into the amount.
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
- HIP-4, one page per market at `/hip4/question/<number>` and `/hip4/outcome/<number>` (still a preview): the state of the market and the time left, its outcomes or two sides with their last trade, the order book of one outcome followed live, 14 days of trade prices, the latest trades and the rules as written; a settled market says what each side pays. The same page as a Report. A market's title in the HIP-4 tabs and on a deployer's page opens it.
- HIP-4, Markets tab at `/hip4/markets` (still a preview): every open outcome market in one list with its last price when a trade was seen, the contracts traded in 24 hours, the collateral locked and when it closes, filtered by category, deployer or state, searched and sorted; how many close on each of the next 14 days, and the same page as a Report. The address used to lead to the documentation chapter, which is at `/hip4/docs/markets`. Order books are not read: no spread is shown.
- The HIP-4 documentation is now at `/hip4/docs`, so that `/hip4` holds the pages of the section. Every former address leads to the new one.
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

### Fixed

- Page of one perpetual market: when the recording of liquidations is late, the panel and the Report say so and since when, instead of saying that the market had no liquidation.
- Terms and Privacy: they name the site by its real address, liquidterminal.xyz. On the legal pages, the text no longer shows through the top bar.
- HIP-3 page: "HIP-3 docs" opens the page of the Hyperliquid docs again; it answered "not found". Elysium: the credit no longer links to a site that is offline.

### Removed

- Profile: the referral link, its counter and the "Referral, +200 XP" line. The link did not open any page of the site, and an invitation was never recorded.
- "Customize sidebar" and its mission: the list of sections is now the same for everyone. The social links moved to the page footer.

### Fixed

- On a phone, a depth given as a range no longer prints over the cost beside it (Perpetuals, Liquidity), and the market titles of the HIP-4 Overview are written in full. Market names such as XYZ100 are no longer cut in the Liquidations table, and counts above a billion are written 20.00B instead of 20000.00M.
- HIP-3 and HIP-4 previews, after the checkup: the HIP-4 countdowns and the time in the top bar count from the read of the market list (they were up to an hour behind); the HIP-3 volume charts say since when the DEX has rows, not since when the table exists; the auction chart has a price line above its highest start and dates the highest price by its slot, and the last cleared price says its date is the slot's end; the auction figures of the HIP-3 Overview no longer spill out of their panel at 1024 px; the collateral of a DEX is never named when it is a stablecoin that is no longer issued; HIP-4 Where shows the markets by category and by deployer together instead of behind a switch; the registrations tables have one pager instead of two; a HIP-4 market names its deployer as "by fox"; the DEXs tab says which DEX each count of permissions belongs to; a DEX's size cap is written compact; the large trades of a market say for how many trades a liquidation is not said.

### Removed

- The stablecoin that is no longer issued: its swap page (old links land on the spot overview), its place in the stablecoin totals, charts and share images, its wiki sub-chapter (the chapter is now Stablecoins, old links follow), its name as a collateral, and the quote of the few spot pairs still quoted in it (they are written by their token name). A HIP-3 DEX whose collateral is not USDC no longer shows as USDC. The HIP-4 research notes, which quote testnet posts made in it, are no longer served by the site and stay in the repository.

### Fixed

- The spot table shows a dash, not $0, for a token whose market cap or supply is not known.

### Fixed

- HIP-4 price markets show their exact price condition ("ETH above 1,484.8"): above 1,000 it was rounded to the dollar, in the title, in the rules and in the threshold.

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
