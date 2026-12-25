import type { DoorTarget } from "@/components/socle/DoorLink";
import { HL_SECTIONS } from "@/lib/sidebar-config";

const HIP3 = HL_SECTIONS.find((section) => section.id === "hip3");

/**
 * The door to a tab of this section, by its exact name. An unbuilt tab gives a disabled door, so the page never links
 * to a 404; the registry says which tab is built, so a tab that gets built lights its doors.
 */
export function hip3Door(label: string): DoorTarget {
  const tab = HIP3?.v2Tabs?.find((candidate) => candidate.label === label);
  if (!tab) throw new Error(`The HIP-3 section has no tab named ${label}`);
  return { label, href: tab.href, off: tab.off };
}

/**
 * The door to a tab of the Perpetuals section, by its exact name ("Open interest"). Same rule as `hip3Door`: a tab the
 * registry marks as not built gives a disabled door.
 */
export function perpetualsDoor(label: string): DoorTarget {
  const tab = HL_SECTIONS.find((section) => section.id === "perpetuals")?.v2Tabs?.find((candidate) => candidate.label === label);
  if (!tab) throw new Error(`The Perpetuals section has no tab named ${label}`);
  return { label, href: tab.href, off: tab.off };
}
