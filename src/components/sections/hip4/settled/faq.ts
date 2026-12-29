import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the HIP-4 Settled tab. The answers say what the figures are made of; what the panels already write
 * (how an instant is read, what a delay spans) is not written a second time.
 */
export const HIP4_SETTLED_FAQ: readonly FaqEntry[] = [
  { q: "What is a result?", a: "What Hyperliquid settled an outcome to: Yes, No, or a fraction between the two, which pays that part to Yes and the rest to No. It is never the price of a last trade." },
  { q: "What is one row of the list?", a: "One outcome. A question with several named outcomes gives a row for each, under the question's title. The unnamed fallback of a question is never a row." },
  { q: "Which results are held?", a: "The protocol's recurring markets, from the history HypeDexer holds, and every market seen leaving Hyperliquid's list since the service began to follow it. A market of another kind that left before that is not here." },
  { q: "Why do some results have no delay?", a: "A delay needs a closing time and an instant given to the second. A result that was only detected, or of a market with no closing time, has none and is in no median." },
  { q: "What is the closing time?", a: "The one the market's own description writes: a time, an expiry, or a scheduled start or decision. A deadline to settle is not a closing time, and a market that writes none shows none." },
  { q: "Why is there no settlement price on some results?", a: "The source gives a price with a result settled against one. With the others it gives no detail, and none is guessed." },
  { q: "Why is a deployer sometimes not known?", a: "Nothing says who ran a market that was never seen listed. Such a result is counted apart, not as the protocol's." },
  { q: "Where do the figures come from?", a: "The open markets, the departures and the results of the markets seen leaving come from Hyperliquid. The older history of the recurring markets, the instants given to the second and their settlement prices come from HypeDexer, a data indexer. Where HypeDexer holds several records of one result, the instant shown is that of the last one." },
];

/** Asked only when the panel has figures. */
export const HIP4_CALIBRATION_FAQ: FaqEntry = {
  q: "How are the odds compared with the results?",
  a: "For each settled outcome we take the last trade of the hour that ends one hour before its closing time, read as the odds of Yes, and group the outcomes in bands of 10 points. The point of a band is the share of its outcomes that settled to Yes. Yes and No of one outcome are one question. The outcomes of a question with several names are counted each on its own, though only one of them can come true. Most results held are the protocol's recurring markets. The trades come from HypeDexer, a data indexer.",
};
