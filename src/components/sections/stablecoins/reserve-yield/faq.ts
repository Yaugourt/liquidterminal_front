import type { FaqEntry } from "@/components/socle/Faq";

export const YIELD_FAQ: readonly FaqEntry[] = [
  { q: "What is the reserve yield?", a: "The USDC that backs HyperCore sits on HyperEVM as a reserve, at a treasury address and at the linked contract, in a ratio the documentation sets at 9 to 1. The documentation on aligned quote assets says the reserve yield accrues in 30 day intervals and is sent to the Assistance Fund 8 days after each interval. This page shows what was read: the payments to the system interest address, and the transfer that followed each." },
  { q: "Where does the calendar come from?", a: "From the payments seen. Their dates fit intervals of 30 dates counted from 27 August 2026 and paid 8 days after the last one. That start is inferred, not published, and so is the next date." },
  { q: "What if the next payment is late?", a: "The page keeps the expected day and says that the payment is not received yet. It does not move the date by itself and gives no cause." },
  { q: "Who pays it?", a: "The ledger of the interest account names one address as the sender. The documentation names no role for it, so the page shows the address and no label, and does not say who controls it." },
  { q: "What is an implied rate?", a: "The payment of an interval over the average of the whole reserve in that interval, brought to 365 days without compounding. It is an estimate. It needs the reserve of nearly every day of the interval, which the public node does not keep: the reserve is recorded once a day from now on, and an interval with too few days has no rate." },
  { q: "What is the difference between received and sent?", a: "Each payment was sent on to the Assistance Fund for a little less than what was received. The page shows the two amounts and the difference, and gives no cause." },
  { q: "Why no forecast?", a: "A forecast would hold the reserve of today flat, which no one knows. The page projects no payment and no yearly income." },
  { q: "Do other stablecoins pay a reserve yield?", a: "The page reads the interest accounts of the other counted stablecoins too, and says under the ledger whether they hold a transfer." },
];
