import type { DoorTarget } from "@/components/socle/DoorLink";
import { HL_SECTIONS } from "@/lib/sidebar-config";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/**
 * The door to a tab of this section, by its exact name. An unbuilt tab gives a disabled door, so the page never links
 * to a 404; the registry says which tab is built, so a tab that gets built lights its doors.
 */
export function hip4Door(label: string): DoorTarget {
  const tab = HIP4?.v2Tabs?.find((candidate) => candidate.label === label);
  if (!tab) throw new Error(`The HIP-4 section has no tab named ${label}`);
  return { label, href: tab.href, off: tab.off };
}
