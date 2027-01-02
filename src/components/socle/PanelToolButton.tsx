import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelToolButtonProps extends Omit<ComponentPropsWithRef<"button">, "children"> {
  /** Accessible name. Required: on a phone the label is hidden and only the icon is left. */
  label: string;
  icon: ReactNode;
  /** The visible word next to the icon ("Capture"). Hidden under 761 px, where the button is icon only. */
  text?: string;
  /** Toggle state, for a bell that is on. */
  pressed?: boolean;
}

/** The look of a panel tool, for the one that has to be a link (the Tracked state of a track button). */
export const panelToolClasses = cn(
  "focus-ring inline-flex h-7 min-w-7 shrink-0 items-center justify-center gap-1.5 rounded-control border border-border-subtle px-2 text-[12px] leading-4 text-text-secondary transition-colors",
  "hover:border-border-strong hover:text-text-primary disabled:cursor-default disabled:opacity-45 disabled:hover:border-border-subtle disabled:hover:text-text-secondary",
  "aria-pressed:border-brand/35 aria-pressed:text-brand",
  "max-[760px]:h-11 max-[760px]:w-11 max-[760px]:border-transparent max-[760px]:px-0 max-[760px]:aria-pressed:border-brand/35"
);

/**
 * A tool of a panel head: a 28 px outlined button (44 px square on a phone, for
 * the thumb). The Capture and the alert bell are two of them. The outline is
 * quiet until hover, and cyan when the tool is on.
 */
export function PanelToolButton({ label, icon, text, pressed, className, type = "button", ...rest }: PanelToolButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn(panelToolClasses, className)}
      {...rest}
    >
      {icon}
      {text && <span className="max-[760px]:hidden">{text}</span>}
    </button>
  );
}
