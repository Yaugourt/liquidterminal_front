import type { ReactNode, SVGProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The small line icons of the data panels, drawn on a 16 px grid with a 1.5
 * stroke (the stroke follows `currentColor`). They are decorative: the button
 * or message that holds one carries the accessible name.
 */
function Icon({ size, children, className, ...rest }: { size: number; children: ReactNode } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      className={cn("block shrink-0", className)}
      {...rest}
    >
      {children}
    </svg>
  );
}

export const CameraIcon = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M2.5 5.5h2.2l1.1-1.6h4.4l1.1 1.6h2.2v7h-11z" />
    <circle cx="8" cy="9" r="2.1" />
  </Icon>
);

/** The bell: an outline, or filled (`filled`) when the visitor already has an alert on what it is about. */
export const BellIcon = ({ size = 14, filled = false }: { size?: number; filled?: boolean }) => (
  <Icon size={size}>
    <path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3z" fill={filled ? "currentColor" : "none"} />
    <path d="M6.8 14h2.4" />
  </Icon>
);

/** A bookmark: an outline for a wallet that is not tracked, filled once it is. */
export const TrackIcon = ({ size = 14, filled = false }: { size?: number; filled?: boolean }) => (
  <Icon size={size}>
    <path d="M4.5 2.5h7v11L8 11l-3.5 2.5z" fill={filled ? "currentColor" : "none"} />
  </Icon>
);

export const WarnIcon = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M8 2.5 14 13H2z" />
    <path d="M8 6.5v3M8 11.3v.2" />
  </Icon>
);

export const ErrorIcon = ({ size = 20 }: { size?: number }) => (
  <Icon size={size}>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 5v3.5M8 10.8v.2" />
  </Icon>
);

export const EmptyIcon = ({ size = 20 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M2.5 12.5h11" />
    <path d="M4.5 12.5v-2M8 12.5v-1M11.5 12.5v-3" />
  </Icon>
);

export const CloseIcon = ({ size = 16 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </Icon>
);

export const ArrowIcon = ({ size = 12, strokeWidth = 1.6, className }: { size?: number; strokeWidth?: number; className?: string }) => (
  <Icon size={size} strokeWidth={strokeWidth} className={className}>
    <path d="M3 8h10M9 4l4 4-4 4" />
  </Icon>
);

/** Two stacked triangles: the sort mark of a column header. `up` and `down` are the two halves. */
export function SortIcon({ direction }: { direction: "ascending" | "descending" | "none" }) {
  return (
    <svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true" className="shrink-0">
      <path d="M4 0 7.5 4h-7z" className={direction === "ascending" ? "fill-text-primary" : "fill-[var(--text-disabled)]"} />
      <path d="M4 10 .5 6h7z" className={direction === "descending" ? "fill-text-primary" : "fill-[var(--text-disabled)]"} />
    </svg>
  );
}

/** The magnifier of a search field. */
export const SearchIcon = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <circle cx="7" cy="7" r="4.5" />
    <path d="m10.5 10.5 3.5 3.5" />
  </Icon>
);
