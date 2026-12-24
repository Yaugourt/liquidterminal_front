import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Public goods tab: how an entry is read and what stays private. */
export const PUBLIC_GOODS_FAQ: readonly FaqEntry[] = [
  { q: "What is a public good here?", a: "An open code repository an independent team built for the Hyperliquid ecosystem. Listing is not an endorsement: we do not audit the code." },
  { q: "Who can submit?", a: "Anyone signed in. The entry is read by a moderator before it is listed." },
  { q: "What stays private?", a: "The email, Discord and Telegram of the developer, and the account that submitted the entry. They are seen by moderators only and never sent in a public answer." },
  { q: "Why is my entry not listed?", a: "It is in review, or it was rejected. My submissions shows where it stands and, after a refusal, the reason the moderator wrote for you." },
  { q: "Why are entries in review not counted?", a: "In review and rejected entries are not public, so the page counts approved entries only." },
  { q: "Which repositories are accepted?", a: "A github.com repository address. Other hosts are refused by the form and by the service." },
  { q: "Can I edit an approved entry?", a: "Yes. The edited entry goes back to review and is listed again once approved." },
];
