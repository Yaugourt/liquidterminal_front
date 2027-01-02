import Link from "next/link";
import { cn } from "@/lib/utils";
import { HIP4_PROTOCOL } from "@/services/hip4";

/** The address of a deployer's own page. */
export const deployerHref = (deployer: string): string => `/hip4/deployers/${encodeURIComponent(deployer)}`;

/** A deployer as the page writes it: the registry's name, or "Protocol" for the markets no deployer runs. */
export const deployerLabel = (deployer: string): string => (deployer === HIP4_PROTOCOL ? "Protocol" : deployer);

/**
 * A deployer's name, in mono when it is a registry name: the door to the deployer's page. A name the registry does not
 * list has no page (the back answers 404), so a caller that knows it passes `listed={false}` and the name stays text.
 */
export function DeployerName({ deployer, listed = true }: { deployer: string; listed?: boolean }) {
  const face = deployer === HIP4_PROTOCOL ? undefined : "mono";
  if (!listed && deployer !== HIP4_PROTOCOL) return <span className={face}>{deployerLabel(deployer)}</span>;
  return (
    <Link href={deployerHref(deployer)} className={cn(face, "focus-ring rounded-[2px] underline-offset-2 hover:underline")}>
      {deployerLabel(deployer)}
    </Link>
  );
}
