"use client";

import type { ComponentProps } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SidebarToggleProps extends Pick<ComponentProps<"button">, "ref" | "aria-expanded" | "aria-controls"> {
  onClick: () => void;
  className?: string;
  label?: string;
}

/**
 * The burger button that opens the menu drawer on a phone. `ref` lets the
 * shell hand the focus back to it when the drawer closes.
 */
export function SidebarToggle({
  onClick,
  className,
  label = "Open the menu",
  ...aria
}: SidebarToggleProps) {
  return (
    <Button
      {...aria}
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "h-9 w-9 text-brand hover:bg-white/5 hover:text-brand",
        className
      )}
    >
      <Menu className="h-5 w-5" />
    </Button>
  );
}
