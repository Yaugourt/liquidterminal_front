"use client";

import type { ReactNode } from "react";
import { Ellipsis } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface SignedInControlsProps {
  /** The heart that opens the donation card. */
  donate: ReactNode;
  /** The display settings (number and date formats). */
  settings: ReactNode;
  /** The level and streak chip. */
  xp: ReactNode;
  /** The daily tasks chip. */
  tasks: ReactNode;
  /** The Telegram link button. */
  telegram: ReactNode;
  /** The avatar, a link to the profile. */
  avatar: ReactNode;
  /** The logout button. */
  logout: ReactNode;
}

/**
 * The right end of the top bar for a signed-in visitor. From 761 px every
 * control sits in the bar. On a phone (390 px, even 360) there is no room for
 * eight controls beside the page name, so the bar keeps the two that are read
 * at a glance, the XP chip and the avatar, and the others (donate, display
 * settings, daily tasks, Telegram, logout) move into one "More" menu: no
 * function is lost, none is more than two taps away.
 *
 * Presentational: `UserAccountCompact` feeds it the real controls and the
 * /socle demo feeds it stand-ins of the same sizes.
 */
export function SignedInControls({ donate, settings, xp, tasks, telegram, avatar, logout }: SignedInControlsProps) {
  const secondary = (
    <>
      {donate}
      {settings}
      {tasks}
      {telegram}
      {logout}
    </>
  );
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 max-[760px]:hidden">
        {donate}
        {settings}
        {xp}
        {tasks}
        {telegram}
        {avatar}
        {logout}
      </div>
      <div className="flex items-center gap-2 min-[761px]:hidden">
        {xp}
        {avatar}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="More: donate, display settings, daily tasks, Telegram, log out"
              className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-border-strong text-text-secondary hover:text-text-primary"
            >
              <Ellipsis className="h-4 w-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="flex w-auto flex-wrap items-center justify-end gap-2 p-2">
            {secondary}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
