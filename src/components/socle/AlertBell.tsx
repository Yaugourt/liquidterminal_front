"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { alertSupport, rulesOnSubject, type AlertPreset } from "./alerts/registry";
import { useAlertSource } from "./alerts/alert-source";
import { BellIcon } from "./panel-icons";
import { PanelToolButton } from "./PanelToolButton";

// The window is only needed once a bell is pressed: a page with 20 bells loads none of it.
const AlertDialog = dynamic(() => import("./alerts/AlertDialog").then((m) => m.AlertDialog), { ssr: false });

interface AlertBellProps {
  /** What the page knows: the type, the market, a level. A type the backend cannot create yet draws no bell. */
  preset: AlertPreset;
  /** `md`: the head of a panel (28 px). `sm`: a row of a table (24 px). */
  size?: "sm" | "md";
}

/**
 * The alert bell of a panel head or a table row. Pressing it opens the window
 * that creates an alert on this subject and lists the ones the visitor already
 * has there. Outline when there is none, filled and pressed when there is one
 * (`aria-pressed`). It is drawn only for what the backend can alert on today
 * (`alertSupport`): never a dead control. Its accessible name is `preset.label`.
 */
export function AlertBell({ preset, size = "md" }: AlertBellProps) {
  const support = alertSupport(preset);
  const source = useAlertSource();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Mounted at the first press and kept: the window closes with its own exit and hands the focus back.
  const [mounted, setMounted] = useState(false);

  const { prepare } = source;
  useEffect(() => {
    if (support) prepare();
  }, [support, prepare]);

  if (!support) return null;
  const active = source.status === "ready" && rulesOnSubject(source.rules, preset).length > 0;

  return (
    <>
      <PanelToolButton
        ref={opener}
        label={preset.label}
        icon={<BellIcon filled={active} />}
        pressed={active}
        aria-haspopup="dialog"
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
        className={cn(size === "sm" && "relative h-6 min-w-6 w-6 border-transparent px-0 after:absolute after:-inset-2 max-[760px]:h-6 max-[760px]:w-6")}
      />
      {mounted && <AlertDialog preset={preset} type={support} open={open} onOpenChange={setOpen} returnFocusTo={opener} />}
    </>
  );
}
