"use client";

import { useMemo, useState } from "react";
import { PageSection } from "@/components/common";
import type { AlertRule, AlertRuleType } from "@/services/market/tracker/walletlist.service";
import { AlertBell } from "../AlertBell";
import { AlertSourceProvider, type AlertSource } from "../alerts/alert-source";
import { ALERT_TYPES, availableAlertTypes, type AlertPreset } from "../alerts/registry";
import { DemoGroup } from "./DemoGroup";

const noop = () => undefined;
const chip =
  "focus-ring inline-flex h-8 items-center rounded-control border border-border-strong px-3 text-[13px] font-medium text-text-secondary hover:text-text-primary aria-pressed:border-brand/50 aria-pressed:bg-brand/10 aria-pressed:text-text-primary";

const BTC_PRICE: AlertPreset = { type: "price_cross", params: { coin: "BTC", level: 58000 }, label: "Alert on the price of BTC", reference: { label: "Price now", value: "$57,214" } };
const FUNDING: AlertPreset = { type: "funding", label: "Alert on extreme funding on any market" };
const HIP3_PRICE: AlertPreset = { type: "price_cross", params: { coin: "xyz:NVDA", level: 140 }, label: "Alert on the price of xyz:NVDA" };
const HIP3_LEVERAGE: AlertPreset = { type: "leverage", params: { coin: "xyz:NVDA" }, label: "Alert on the leverage of xyz:NVDA" };
const PLANNED: AlertPreset = { type: "oi_cap", params: { coin: "BTC" }, label: "Alert on the open interest cap of BTC" };

const SIGNED_OUT: AlertSource = {
  status: "signed-out",
  telegram: null,
  limit: 25,
  rules: [],
  prepare: noop,
  reload: noop,
  create: () => Promise.reject(new Error("signed out")),
  remove: () => Promise.reject(new Error("signed out")),
  connect: noop,
};

type DemoState = "ready" | "empty" | "no-telegram" | "full" | "loading" | "error";
const STATES: { id: DemoState; label: string }[] = [
  { id: "ready", label: "One alert on BTC" },
  { id: "empty", label: "No alert yet" },
  { id: "no-telegram", label: "Telegram not linked" },
  { id: "full", label: "25 of 25" },
  { id: "loading", label: "Reading" },
  { id: "error", label: "Could not read" },
];

const demoRule = (id: string, type: AlertRuleType, name: string, params: Record<string, unknown>): AlertRule => ({ id, type, name, params, isActive: true, createdAt: "2026-12-01T00:00:00Z" });

/** The stand-in account: kept in memory only, nothing is sent anywhere. */
function seedRules(state: DemoState): AlertRule[] {
  if (state === "empty" || state === "no-telegram") return [];
  if (state === "full") return Array.from({ length: 25 }, (_, i) => demoRule(`d${i}`, "listing", "New perp listings", {}));
  return [demoRule("d-btc", "price_cross", "BTC above 60,000", { coin: "BTC", level: 60000, direction: "above" })];
}

/** Fake signed-in source: create and delete work on a list in memory, so the whole window can be tried. */
function useDemoSource(state: DemoState): AlertSource {
  const [rules, setRules] = useState(() => seedRules(state));
  const [serial, setSerial] = useState(0);
  return useMemo<AlertSource>(
    () => ({
      status: state === "loading" ? "loading" : state === "error" ? "error" : "ready",
      telegram: state === "no-telegram" ? { linked: false, username: null } : { linked: true, username: "demo_user" },
      limit: 25,
      rules,
      prepare: noop,
      reload: noop,
      create: async (type, params) => {
        const rule = demoRule(`new-${serial}`, type, `Demo alert ${serial + 1}`, params);
        setSerial((n) => n + 1);
        setRules((current) => [...current, rule]);
        return rule;
      },
      remove: async (id) => setRules((current) => current.filter((rule) => rule.id !== id)),
      connect: noop,
      demoNote: "Demo: stand-in account, in memory. Nothing is saved or sent.",
    }),
    [state, rules, serial]
  );
}

function SignedInDemo() {
  const [state, setState] = useState<DemoState>("ready");
  // Remount on a state change so the stand-in list starts again from that state's seed.
  return (
    <div className="space-y-3">
      <div role="group" aria-label="State of the stand-in account" className="flex flex-wrap gap-2">
        {STATES.map((option) => (
          <button key={option.id} type="button" aria-pressed={state === option.id} onClick={() => setState(option.id)} className={chip}>
            {option.label}
          </button>
        ))}
      </div>
      <SignedInRow key={state} state={state} />
    </div>
  );
}

function SignedInRow({ state }: { state: DemoState }) {
  const source = useDemoSource(state);
  return (
    <AlertSourceProvider source={source}>
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-text-secondary">
        <AlertBell preset={BTC_PRICE} />
        BTC price (demo account)
        <AlertBell preset={FUNDING} />
        Funding, any market
        <AlertBell preset={HIP3_PRICE} />
        xyz:NVDA price
      </div>
    </AlertSourceProvider>
  );
}

/**
 * Block of the demo page for the alert bell and its window: the signed-out
 * path, a stand-in signed-in account with every state of the window, the
 * bells that must NOT be drawn, and the registry of alert types.
 */
export function AlertsBlock() {
  const planned = ALERT_TYPES.filter((type) => !type.available);
  return (
    <PageSection title="Alerts" className="space-y-8">
      <DemoGroup title="Signed out (a real visitor with no account sees this): one line and Connect, no form">
        <AlertSourceProvider source={SIGNED_OUT}>
          <div className="flex items-center gap-3 text-[13px] text-text-secondary">
            <AlertBell preset={BTC_PRICE} />
            BTC price
          </div>
        </AlertSourceProvider>
      </DemoGroup>

      <DemoGroup title="Signed in, stand-in account (DEMO data kept in memory): pick a state, press a bell, create and delete">
        <SignedInDemo />
      </DemoGroup>

      <DemoGroup title="No bell is drawn for these (the cell below is empty on purpose)">
        <div data-demo="alert-undrawn" className="flex min-h-8 items-center gap-3 text-[13px] text-text-secondary">
          <AlertBell preset={HIP3_LEVERAGE} />
          <AlertBell preset={PLANNED} />
          <span>A type that does not cover HIP-3 markets, on one of them, and a type the backend cannot create yet.</span>
        </div>
      </DemoGroup>

      <DemoGroup title="Registry: what the backend creates today">
        <ul className="grid gap-1 text-[13px] leading-5 text-text-secondary">
          {availableAlertTypes().map((type) => (
            <li key={type.id}>
              <b className="font-medium text-text-primary">{type.label}</b> <span className="mono text-text-tertiary">{type.id}</span>: {type.hint}
            </li>
          ))}
        </ul>
      </DemoGroup>

      <DemoGroup title="Registry: asked for by the designs, not creatable yet (what the backend would need)">
        <ul className="grid gap-1 text-[13px] leading-5 text-text-secondary">
          {planned.map((type) => (
            <li key={type.id}>
              <b className="font-medium text-text-primary">{type.label}</b> <span className="mono text-text-tertiary">{type.id}</span>: {type.needs}
            </li>
          ))}
        </ul>
      </DemoGroup>
    </PageSection>
  );
}
