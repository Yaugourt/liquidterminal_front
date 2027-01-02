"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ElysiumMark, HypeMark } from "@/components/common";
import { NETWORKS, networkFromPath, type NetworkId } from "@/lib/networks";
import { cn } from "@/lib/utils";

function Mark({ id, size = 16 }: { id: NetworkId; size?: number }) {
  return id === "elysium" ? (
    <ElysiumMark size={size} className="text-text-primary" />
  ) : (
    // HypeMark bottoms out at 16px; scale its box so both marks match.
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <span style={{ transform: `scale(${size / 16})` }} className="inline-flex">
        <HypeMark logoOnly size="xs" />
      </span>
    </span>
  );
}

const segment = "flex h-8 flex-1 items-center justify-center gap-2 rounded-control text-[13px] font-medium transition-colors rail:flex-none";

/**
 * Network switch of the menu: one segment per network, the active one lit.
 * Each segment links to the network's home (the active network follows the
 * URL). On the 64 px rail the labels go and the segments stack, so both
 * networks stay one click away.
 */
export function NetworkSwitch({ onNavigate }: { onNavigate?: () => void }) {
  const active = networkFromPath(usePathname());

  return (
    <div
      role="group"
      aria-label="Network"
      className="flex shrink-0 rounded-panel bg-surface p-0.5 rail:flex-col"
    >
      {(Object.keys(NETWORKS) as NetworkId[]).map((id) => {
        const network = NETWORKS[id];
        const content = (
          <>
            <Mark id={id} />
            <span className="rail:hidden">{network.label}</span>
          </>
        );
        const label = `${network.label}, ${network.status}`;
        // The active network is the page you are on: lit, not a link.
        if (id === active) {
          return (
            <span key={id} aria-current="true" aria-label={label} title={label} className={cn(segment, "bg-surface-3 text-text-primary")}>
              {content}
            </span>
          );
        }
        return (
          <Link
            key={id}
            href={network.home}
            onClick={onNavigate}
            aria-label={label}
            title={label}
            className={cn(segment, "focus-ring text-text-secondary hover:text-text-primary")}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
}
