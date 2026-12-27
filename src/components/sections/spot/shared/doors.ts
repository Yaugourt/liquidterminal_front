import type { DoorTarget } from "@/components/socle/DoorLink";
import { HL_SECTIONS } from "@/lib/sidebar-config";
import { hip3Door } from "../../hip3/shared/doors";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");

/**
 * The door to a tab of this section, by its exact name, or none while the tab is not built: a grey word at the foot of a
 * panel reads as a broken link. The registry says which tab is built, so a tab that gets built brings its doors.
 */
export function spotDoor(label: string): DoorTarget | undefined {
  const tab = SPOT?.v2Tabs?.find((candidate) => candidate.label === label);
  if (!tab) throw new Error(`The Spot section has no tab named ${label}`);
  return tab.off ? undefined : { label, href: tab.href };
}

/** The door to the auctions of the HIP-3 tickers, named with its section; none while that tab is not built. */
export function hip3AuctionsDoor(): DoorTarget | undefined {
  const door = hip3Door("Auctions");
  return door.off ? undefined : { label: "HIP-3 auctions", href: door.href };
}
