import type { SpotAuction } from "@/services/spot";

/** What the slot of the auction says about its price: sold, at the floor, still falling, or not read. */
export function auctionPrice(auction: SpotAuction): { state: "sold" | "floor" | "falling" | "unread"; value: number | null; label: string; sub: string; claim: string } {
  if (auction.soldHype !== null) return { state: "sold", value: auction.soldHype, label: "Sold for", sub: "slot taken", claim: "The slot of the spot deploy auction was sold for" };
  if (auction.priceHype === null) return { state: "unread", value: null, label: "Price at the read", sub: "not read", claim: "" };
  const atFloor = auction.priceHype <= auction.floorHype;
  return { state: atFloor ? "floor" : "falling", value: auction.priceHype, label: "Price at the read", sub: atFloor ? "at the floor" : "falling", claim: "The spot deploy auction asked, at the read," };
}

/** The length of a slot in hours, one decimal only when it has one. */
export const slotHours = (ms: number): number => Math.round(ms / 360_000) / 10;
