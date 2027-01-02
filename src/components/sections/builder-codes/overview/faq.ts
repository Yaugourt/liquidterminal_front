import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Builder codes Overview. The answers say how the page reads the figures, nothing a panel does not do. */
export const BUILDER_CODES_FAQ: readonly FaqEntry[] = [
  {
    q: "What is a builder code?",
    a: "Builders are apps built on Hyperliquid: wallets, trading terminals, bots. An order they send can carry their builder code, and with it a small fee of their own, the builder fee, paid by the trader on top of Hyperliquid's fee.",
  },
  {
    q: "Where do the figures come from?",
    a: "From a data source that reads every fill of Hyperliquid and keeps the ones that carried a builder code. Liquid Terminal reads its totals and rankings once a minute, when someone has the page open.",
  },
  {
    q: "How is volume counted?",
    a: "Every fill that carries a builder code counts for its full value, price times size, whether the user bought or sold. A trade where both users came through a builder is therefore counted once for each of them.",
  },
  {
    q: "Why is the share of Hyperliquid volume a dash?",
    a: "To compare the builder volume with Hyperliquid's own, both must count the same side and the same markets. That is not confirmed yet, so the page gives no share rather than a wrong one.",
  },
  {
    q: "Why is there no change over 7 days?",
    a: "The figures of the previous week the data source returns are not verified yet. Until they are, the 7 day change is not shown.",
  },
  {
    q: "Why are users never added up?",
    a: "Users are counted per builder. A trader who used two builders is in both counts, so adding them would count people twice. The page never sums them.",
  },
  {
    q: "How is a builder ranked?",
    a: "The data source sorts its own ranking by the measure you pick: builder fees, volume or users, and the page keeps that order. The charts of the cost and of the fees per user take the builders listed and sort those alone by what they draw: their legends say so.",
  },
  {
    q: "Where does a builder's name come from?",
    a: "From the builder code the address registered, as the data source gives it. A builder with no code shows its address. A name is never inferred.",
  },
  {
    q: "What does the share of the top 10 compare?",
    a: "The sum of the ten builders against the total of all builders over the same window. Both are read in the same minute; when they are not, the share is a dash.",
  },
  {
    q: "What are protocol fees?",
    a: "Every fee paid on the fills that carried a builder code, minus the builder fees. They go to Hyperliquid and, on a HIP-3 market or a spot market whose deployer takes a share, in part to that deployer. The figures do not split the two.",
  },
];
