"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TelegramLinkCard } from "@/components/profile/TelegramLinkCard";
import { useModalStatus } from "@/services/auth/privy";
import type { AlertRule } from "@/services/market/tracker/walletlist.service";
import { cn } from "@/lib/utils";
import {
  describeAlertRule,
  fieldProblem,
  initialFieldValues,
  presetCoin,
  rulesOnSubject,
  toRuleParams,
  type AlertField,
  type AlertPreset,
  type AvailableAlertType,
} from "./registry";
import { alertErrorText, useAlertSource, type AlertSource } from "./alert-source";

const field = "grid gap-1.5";
const fieldLabel = "text-[12px] leading-4 text-text-secondary";
const control =
  "focus-ring h-10 w-full rounded-control border border-border-strong bg-base px-3 text-[14px] text-text-primary max-[760px]:h-11";
const lockedRow = "flex h-10 items-center gap-2 rounded-control bg-surface-2 px-3 text-[14px] max-[760px]:h-11";
const buttonLine =
  "focus-ring inline-flex h-9 items-center justify-center rounded-control border border-border-strong px-4 text-[13px] font-medium text-text-secondary transition-colors hover:text-text-primary max-[760px]:h-11 max-[760px]:flex-1";
const buttonPrimary =
  "focus-ring inline-flex h-9 items-center justify-center rounded-control bg-primary-btn px-4 text-[13px] font-semibold text-primary-btn-fg transition-colors hover:bg-primary-btn-hover disabled:cursor-default disabled:opacity-45 max-[760px]:h-11 max-[760px]:flex-1";

/** A value the page decided, shown as text the visitor cannot edit. */
function LockedRow({ label, value, why }: { label: string; value: string; why: string }) {
  return (
    <div className={field}>
      <span className={fieldLabel}>{label}</span>
      <div className={lockedRow}>
        {value}
        <small className="ml-auto text-[12px] text-text-tertiary">{why}</small>
      </div>
    </div>
  );
}

function FieldInput({ def, value, onChange, autoFocus }: { def: AlertField; value: string; onChange: (value: string) => void; autoFocus: boolean }) {
  const id = useId();
  if (def.kind === "choice") {
    return (
      <label htmlFor={id} className={field}>
        <span className={fieldLabel}>{def.label}</span>
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} data-autofocus={autoFocus || undefined} className={control}>
          {def.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <label htmlFor={id} className={field}>
      <span className={fieldLabel}>{def.label}</span>
      <span className="relative">
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          inputMode="decimal"
          autoComplete="off"
          data-autofocus={autoFocus || undefined}
          className={cn(control, "mono pr-20")}
        />
        <em className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] not-italic text-text-secondary">{def.unit}</em>
      </span>
    </label>
  );
}

/** The alerts the visitor already has on this subject, each with its delete button. */
function ExistingAlerts({ rules, source }: { rules: readonly AlertRule[]; source: AlertSource }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (rules.length === 0) return null;
  const remove = async (rule: AlertRule) => {
    setBusy(rule.id);
    try {
      await source.remove(rule.id);
    } catch (error) {
      toast.error(alertErrorText(error));
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-label="Your alerts here" className={field}>
      <span className={fieldLabel}>Your alerts here</span>
      <ul className="divide-y divide-border-subtle rounded-control border border-border-subtle">
        {rules.map((rule) => (
          <li key={rule.id} className={cn("flex items-center gap-2 py-1 pl-3 pr-1", !rule.isActive && "opacity-60")}>
            <span className="min-w-0 flex-1 truncate text-[13px] leading-5 text-text-primary">{describeAlertRule(rule)}</span>
            <button
              type="button"
              onClick={() => remove(rule)}
              disabled={busy === rule.id}
              aria-label={`Delete the alert: ${describeAlertRule(rule)}`}
              title="Delete"
              className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-text-tertiary hover:bg-surface-2 hover:text-text-primary disabled:opacity-45 max-[760px]:h-11 max-[760px]:w-11"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface FormProps {
  /** The locked type row, above the locked market row. */
  lead: ReactNode;
  /** The alerts the visitor already has here, between the locked rows and the fields. */
  existing: ReactNode;
  preset: AlertPreset;
  type: AvailableAlertType;
  source: AlertSource;
  count: number;
  onDone: () => void;
  onCancel: () => void;
}

/** The form of a new alert: the type and the market are locked, the thresholds are the visitor's. */
function AlertForm({ lead, existing, preset, type, source, count, onDone, onCancel }: FormProps) {
  const coin = presetCoin(preset);
  const [values, setValues] = useState(() => initialFieldValues(type, preset));
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const problem = fieldProblem(type, values);
  const telegram = source.telegram;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (problem) {
      setAttempted(true);
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      const rule = await source.create(type.id, toRuleParams(type, values, coin));
      toast.success(`Alert on: ${rule.name}`, { description: "Sent to Telegram" });
      onDone();
    } catch (error) {
      setFailure(alertErrorText(error));
    } finally {
      setSaving(false);
    }
  };

  const firstField = type.fields[0]?.key;
  return (
    <form onSubmit={submit} noValidate className="contents">
      <div className="grid gap-4 px-5 max-[760px]:px-4">
        {lead}
        {coin ? <LockedRow label="Market" value={coin} why="Set by this panel" /> : type.coin === "optional" ? <LockedRow label="Market" value="All markets" why="Set by this panel" /> : null}
        {existing}
        {type.fields.map((def) => (
          <FieldInput
            key={def.key}
            def={def}
            value={values[def.key] ?? ""}
            onChange={(value) => setValues((current) => ({ ...current, [def.key]: value }))}
            autoFocus={def.key === firstField}
          />
        ))}
        {preset.reference && (
          <p className="-mt-2 flex justify-between gap-3 text-[12px] leading-4 text-text-secondary">
            <span>{preset.reference.label}</span>
            <b className="mono font-medium text-text-primary">{preset.reference.value}</b>
          </p>
        )}
        <div className="flex items-center gap-3 rounded-control border border-border-subtle p-3 text-[13px] leading-[18px] text-text-secondary">
          <Send className="h-4 w-4 shrink-0 text-brand" aria-hidden />
          <span>
            Sent to <b className="font-medium text-text-primary">Telegram</b>
            {telegram?.username ? ` as @${telegram.username}` : " · linked"}
          </span>
        </div>
        {((attempted && problem) || failure) && (
          <p role="alert" className="text-[13px] leading-5 text-down">
            {failure ?? problem}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 px-5 pb-5 pt-4 max-[760px]:px-4">
        <span className="text-[13px] leading-5 text-text-secondary max-[760px]:basis-full">
          <span className="mono">
            {count}/{source.limit}
          </span>{" "}
          alerts
        </span>
        <span className="flex-1 max-[760px]:hidden" />
        <button type="button" onClick={onCancel} className={buttonLine}>
          Cancel
        </button>
        <button type="submit" disabled={saving} data-autofocus={type.fields.length === 0 || undefined} className={buttonPrimary}>
          {saving ? "Saving" : "Create alert"}
        </button>
      </div>
    </form>
  );
}

function Skeleton() {
  return (
    <div aria-busy className="grid gap-4" role="status">
      <span className="sr-only">Loading your alerts</span>
      {[0, 1, 2].map((k) => (
        <div key={k} className="h-10 animate-pulse rounded-control bg-surface-2 motion-reduce:animate-none" />
      ))}
    </div>
  );
}

/** What the window holds for the state of the visitor's account, in the order of the design. */
function DialogBody({ preset, type, source, onClose }: { preset: AlertPreset; type: AvailableAlertType; source: AlertSource; onClose: () => void }) {
  const here = rulesOnSubject(source.rules, preset);
  const typeRow = <LockedRow label="Alert" value={type.label} why="Set by this panel" />;
  const footer = (children: ReactNode) => <div className="flex flex-wrap items-center justify-end gap-2 px-5 pb-5 pt-4 max-[760px]:px-4">{children}</div>;

  if (source.status === "signed-out") {
    return (
      <>
        <div className="grid gap-4 px-5 max-[760px]:px-4">
          {typeRow}
          <p className="text-[13px] leading-5 text-text-secondary">Alerts need an account. Connect to create one.</p>
        </div>
        {footer(
          <>
            <button type="button" onClick={onClose} className={buttonLine}>
              Cancel
            </button>
            <button type="button" data-autofocus onClick={() => source.connect()} className={buttonPrimary}>
              Connect
            </button>
          </>
        )}
      </>
    );
  }

  if (source.status === "loading") return <div className="px-5 max-[760px]:px-4"><Skeleton /></div>;

  if (source.status === "error") {
    return (
      <>
        <div className="grid gap-4 px-5 max-[760px]:px-4">
          {typeRow}
          <p role="alert" className="text-[13px] leading-5 text-text-secondary">
            Could not load your alerts.
          </p>
        </div>
        {footer(
          <>
            <button type="button" onClick={onClose} className={buttonLine}>
              Close
            </button>
            <button type="button" data-autofocus onClick={source.reload} className={buttonPrimary}>
              Retry
            </button>
          </>
        )}
      </>
    );
  }

  const linked = source.telegram?.linked ?? false;
  const full = source.rules.length >= source.limit;
  const existing = <ExistingAlerts rules={here} source={source} />;
  if (linked && !full) return <AlertForm lead={typeRow} existing={existing} preset={preset} type={type} source={source} count={source.rules.length} onDone={onClose} onCancel={onClose} />;
  return (
    <>
      <div className="grid gap-4 px-5 max-[760px]:px-4">
        {typeRow}
        {existing}
        {!linked && <TelegramLinkCard onLinked={source.reload} />}
        {linked && (
          <p className="text-[13px] leading-5 text-text-secondary">
            <b className="mono font-medium text-text-primary">
              {source.rules.length}/{source.limit}
            </b>{" "}
            alerts. Delete one to create another.
          </p>
        )}
      </div>
      {linked &&
        footer(
          <>
            <button type="button" onClick={onClose} className={buttonLine}>
              Close
            </button>
            <Link href="/alerts" onClick={onClose} data-autofocus className={cn(buttonPrimary, "no-underline")}>
              Manage alerts
            </Link>
          </>
        )}
    </>
  );
}

interface AlertDialogProps {
  preset: AlertPreset;
  type: AvailableAlertType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The bell that opened the window: it gets the focus back on close. */
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}

/**
 * The window of an alert bell: create an alert on one subject, and see and
 * delete the visitor's alerts there. In order: signed out (one line and
 * Connect, no form), reading, failed (Retry), Telegram not linked (the link
 * card), plan full ("25/25", the way to `/alerts`), then the form. A centred
 * dialog, a sheet from the bottom on a phone. The site's `Dialog`: focus
 * trapped, Escape closes and the focus goes back to the bell. It steps aside
 * while Privy's sign-in window is open, then comes back.
 */
export function AlertDialog({ preset, type, open, onOpenChange, returnFocusTo }: AlertDialogProps) {
  const source = useAlertSource();
  const { isOpen: privyOpen } = useModalStatus();
  const content = useRef<HTMLDivElement>(null);
  const close = () => onOpenChange(false);

  // The window reads the rules when it opens, in case the page's bells did not (a stale list reads again).
  const { prepare } = source;
  useEffect(() => {
    if (open) prepare();
  }, [open, prepare]);

  return (
    <Dialog open={open && !privyOpen} onOpenChange={onOpenChange}>
      <DialogContent
        ref={content}
        hideClose
        overlayClassName="socle-dialog-veil bg-base/75 backdrop-blur-[3px]"
        className={cn(
          "socle-dialog flex max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] max-w-[460px] flex-col gap-0 overflow-y-auto rounded-panel border-border-subtle bg-surface p-0 text-text-primary backdrop-blur-none",
          // On a phone: a sheet from the bottom, full width.
          "max-[760px]:bottom-0 max-[760px]:left-0 max-[760px]:top-auto max-[760px]:max-h-[92dvh] max-[760px]:w-full max-[760px]:max-w-none max-[760px]:translate-x-0 max-[760px]:translate-y-0 max-[760px]:rounded-b-none",
          "max-[760px]:data-[state=open]:slide-in-from-left-0 max-[760px]:data-[state=open]:slide-in-from-top-0 max-[760px]:data-[state=open]:zoom-in-100 max-[760px]:data-[state=closed]:slide-out-to-left-0 max-[760px]:data-[state=closed]:slide-out-to-top-0 max-[760px]:data-[state=closed]:zoom-out-100"
        )}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (content.current?.querySelector<HTMLElement>("[data-autofocus]") ?? content.current)?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        <div className="flex shrink-0 items-center gap-3 pb-4 pl-5 pr-3 pt-4 max-[760px]:pl-4 max-[760px]:pr-2">
          <DialogTitle className="mr-auto text-[17px] font-semibold leading-6 tracking-normal">{preset.label}</DialogTitle>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-control text-text-secondary hover:bg-surface-2 hover:text-text-primary max-[760px]:h-11 max-[760px]:w-11"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <DialogDescription className="sr-only">Create an alert on this subject and manage the alerts you already have on it. Alerts are sent to Telegram.</DialogDescription>
        <DialogBody preset={preset} type={type} source={source} onClose={close} />
        {source.demoNote && <p className="border-t border-dashed border-border-subtle px-5 py-3 text-[12px] leading-4 text-text-tertiary max-[760px]:px-4">{source.demoNote}</p>}
      </DialogContent>
    </Dialog>
  );
}
