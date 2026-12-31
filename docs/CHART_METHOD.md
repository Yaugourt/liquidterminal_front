# Chart method

How to add a chart that teaches something, for almost no upstream cost. Written from a test on the Traders section (December 2026). Costs and limits come from `DATA_BUDGET.md`; when they disagree, that file wins.

## The seven steps

### 1. Write the reader's question first

One sentence, asked by a trader, that a figure cannot answer. "Active traders over time" is a title. "Is Friday busy by habit, or because of one Friday?" is a question. Write next to it what the reader does with the answer. No question, no chart.

### 2. List what the page already receives

Open the recorded answers (`scripts/fixtures/<section>/`) and list every field with its count of values. Mark those the page shows only as text, as a sum, or not at all. That list is where the free charts are.

Then write what ONE value means: its unit, its window, whether it counts one side or both, whether it is final. Most wrong charts are made here, not in the drawing.

### 3. Take the cheapest source that answers

| Order | Source | Upstream cost |
|---|---|---|
| 1 | A field already in the page's answer | 0 |
| 2 | A copy the backend already keeps for another page | 0, one small backend change |
| 3 | A history our database already stores (hourly samples) | 0, one bounded query |
| 4 | One POST `/info` type that returns a whole history (`portfolio`, `candleSnapshot`, `fundingHistory`) | weight 20 or more a call |
| 5 | One bulk provider call that covers every row | 2 + ceil(rows / 10) credits |
| 6 | A new hourly sample, stored | one call an hour, and weeks before there is a chart |
| 7 | One call per row, or a stream | last resort |

Any new backend loop asks the provider's relay first and Hyperliquid second (`DATA_BUDGET.md` section 1). A read made by the visitor's browser costs the backend nothing, but spends the visitor's own limit: keep it on demand, small, without a timer.

### 4. Choose the number of points and the pace

- Points: no more than the box has pixels. A phone plot is about 200 px wide, a full panel about 1,100. Under about 5 points, write the figures.
- Pace: never faster than the source changes. An hourly sample read every minute is the same picture 60 times.
- Fetch every window in one answer when the source gives them together: changing window then costs nothing.

### 5. Compute the cost before coding

```
credits a day = (86,400 / period in s) x calls a tour x (2 + ceil(rows / 10))
weight a day  = (86,400 / period in s) x calls a tour x weight
worst minute  = calls that can fall in one minute x weight     (backend total: 900 or under, hard limit 1,200)
browser       = calls an opening x weight                      (per visitor, limit 1,200 a minute)
```

With a shared backend copy the number of visitors is not in the formula. If it is, the design is wrong, except for a browser read.

| Example | Computation | Result |
|---|---|---|
| Field already loaded | none | 0 |
| 100 rows every 5 min | 288 x 1 x 12 | 3,456 credits a day |
| The same every hour | 24 x 1 x 12 | 288 credits a day |
| One row every hour | 24 x 1 x 3 | 72 credits a day |
| `portfolio` of 20 accounts every hour | 24 x 20 x 20 | 9,600 weight a day, 400 in one minute unless spread |
| `portfolio` of 80 accounts in one go | 80 x 20 | 1,600 weight: over the hard limit |

### 6. Choose the form from the question

| Question | Form |
|---|---|
| How did it move? | `LineChart` for a level, `DayBars` for a daily sum |
| Habit or exception? Many or one? | One dot per observation with a median: `DotRows` (`socle/charts`) |
| Which side, how much each way? | Bars from a shared zero: `SignedColumns`, one column a slot |
| Do two measures go together? | One dot per observation on two scales: `DotChart` |
| How does it build up along a rank, a distance, uneven readings? | `CurveChart`, one to four curves on a measured axis |
| Which share, by two classes at once? | `ShareGrid`, the figure written in each cell |
| When in the week, on many rows? | `HeatGrid` |
| What is it made of, over time? | `StackedBars`, `FlowBars` |
| Who is largest? | `RankBar`, or a table |
| One number | A figure, no chart |

One vertical scale. Area follows the value, never the radius. Say when a scale does not start at zero.

### 7. Try to break it

- **Gap**: a missing hour stays empty and is counted in the legend. Never joined, never zero.
- **Current period**: lighter, or left out. Never compared with a full one.
- **Average**: draw the values behind it once. If one of them makes the average, show the values or the median, and name the largest.
- **Rolling window**: the value at 10:00 of a 24 h count is about yesterday as much as today. Take one value per window.
- **Outlier**: hold it at the edge as an open mark and count it. Do not let it crush the scale, do not drop it.
- **Selection**: say who is in. Accounts sorted by today's value hide those who lost everything.
- **Two sources**: each panel prints its own read time.
- **Phone, 390 px**: fewer rows, short labels, the summary visible without a tap, text 12 px or more.

## When not to draw

- Fewer than about 5 points, or a range where every point is equal.
- The figure above already answers ("19 accounts make half of the volume").
- The answer would need data we do not have. Start storing it, draw later.
- The population is chosen by the result (survivors).
- Another page already draws it: link to it.
- The cost depends on the number of visitors.

## Worked example: Traders

**Why this section.** Five pages of tables and bars, with one series drawn over time (active traders, on two of them). `/traders/exposure` sends every open position (769 recorded, with entry and mark price) and the page showed them as a table of 50 rows.

| Candidate | Question | Source | Cost a day | Reliability | Decision |
|---|---|---|---|---|---|
| Entries of open positions | Are top traders in profit, on which side, or is it one wallet? | `positions` block, already loaded | 0 | Good. Result checked against Hyperliquid's own sign on 769 positions | **Built** |
| Day counts by weekday | Which weekday is busy by habit? | `series` block, already served; the view asks the longer window of our API | 0 upstream | Good. 92 days, 4 missing | **Built** |
| Perps or the rest | Did the top accounts gain by trading perpetuals, or by what they hold? | POST `portfolio`, 5 accounts, browser | 0 for us; 100 weight an opening for the visitor | Good. Read later than the ranking, said in the legend | **Built** |
| Traders by hour of the day | When are people trading? | Same hourly series | 0 | **Wrong**: each value covers 24 hours, so an hour cannot be read from it | Refused. Needs a new hourly sample: 72 credits a day |
| Value of the top accounts over time | Are they growing? | `portfolio` of 80 wallets | 38,400 weight hourly, 1,600 in one go | The group is picked again at each reading | Refused |
| Share in gain by account size over time | Do large accounts win more? | Ranking file, a new daily sample | 0 credits, one table | **Misleading**: sorted by value now, losers fall into the small class | Refused |

**What the test found.**

- *Know what one value means.* The weekday view averaged the 24 samples of a day. Each sample already covers the 24 hours before it, so every day was mixed with the day before. It said Friday (89,719) and gave Monday 70,241. Counted on the day itself, Monday averages 77,890 and the busiest is Thursday. The correct value is the 23:00 sample, rewritten until midnight.
- *An average hides a break.* Saturday averages 64,630 but its median is 55,363: four Saturdays out of 14 are above 69,000. Dots show it, a bar cannot.
- *Name the largest.* The positions read are at +$3.07M, of which +$1.74M is one BTC short.
- *A total hides its origin.* Over the 7 days to 26 December 17:51 UTC, the account ranked first on 18 December was at +$4.22M, with -$15.6K from perpetuals.

Figures from recorded answers: series read 7 December, positions 21 December (40 wallets), ranking 18 December; `portfolio` read from Hyperliquid on 26 December 2026.

**Code.** `socle/charts/DotRows.tsx` (the form), `activity/model.ts` (`dayCounts`, `weekdayHabits`), `exposure/model.ts` (`entryLanes`, `bookResult`), `src/services/traders/portfolio.ts`. Checks: `node scripts/check-traders-charts.mjs`.

### Backend proposals (not coded)

1. `/traders/activity`: a `days` block, one value per UTC day (at most 400). The `weekday` averages are already computed from those values. The front would stop asking about 24 times more points than it draws. No upstream cost.
2. A stored hourly count of addresses that traded in that hour (`/analytics/fills/stats?hours=1`): 24 x 3 = 72 credits a day if it is billed as one row. Opens the hour of the day chart after about four weeks. The answer must first be checked: it may not count unique addresses over the whole exchange.
3. A shared `portfolio` copy for the top 5 of the four windows, hourly, at most 5 reads a minute: up to 20 x 24 = 480 reads, 9,600 weight a day, 100 in the worst minute. Only useful if many visitors open the panel: the provider's relay has to be tested for this type first.

## Checklist

- [ ] The question is one sentence and a figure does not answer it.
- [ ] I listed the fields already received before looking for a new source.
- [ ] I can say what one value covers: unit, window, sides, final or not.
- [ ] Cost a day and worst minute are written, and do not depend on visitors.
- [ ] The pace is not faster than the source.
- [ ] Gaps, the current period, outliers and the population are said on the panel.
- [ ] I drew the values behind every average once.
- [ ] Source and read time are in the foot; no invented value.
- [ ] Keyboard, tip and screen reader text work; colour is not the only sign.
- [ ] Looked at 1440, 1024 and 390 px, Screen and Report, on recorded data.
- [ ] A script recomputes the figures another way.
- [ ] `DATA_BUDGET.md` (both repos) and `CHANGELOG.md` are updated.
