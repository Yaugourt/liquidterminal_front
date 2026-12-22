import type { DoorTarget } from "@/components/socle/DoorLink";
import { HL_SECTIONS } from "@/lib/sidebar-config";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/**
 * The door to a tab of this section, by its exact name, or none while the tab is not built: a grey word at the foot of a
 * panel reads as a broken link. The registry says which tab is built, so a tab that gets built brings its doors.
 */
export function hip4Door(label: string): DoorTarget | undefined {
  const tab = HIP4?.v2Tabs?.find((candidate) => candidate.label === label);
  if (!tab) throw new Error(`The HIP-4 section has no tab named ${label}`);
  return tab.off ? undefined : { label, href: tab.href };
}
