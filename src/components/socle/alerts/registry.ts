import type { AlertRule, AlertRuleType } from "@/services/market/tracker/walletlist.service";
import { splitMarketId } from "../DexTag";
import { spotNameText } from "./spot-names";

/**
 * The one registry of alert types: what each one is about, which fields it
 * takes, in what unit and within which limits, and whether the backend can
 * create it TODAY. The bell, the alert window and the `/alerts` page all read
 * it. The limits are the ones of the backend's zod schemas
 * (`alert-rule.types.ts` in the API repo): change both together.
 */

/** A type the backend creates today: its id is the backend's `type`. */
export type AvailableAlertTypeId = AlertRuleType;

/** A type the designs ask for that the backend cannot create yet. Declared so that no section draws a dead bell for it. */
export type PlannedAlertTypeId =
  | "funding_direction"
  | "oi_cap"
  // Built since (the HIP-3 markets are covered by the types above): no entry below, the `/socle` demo still names it.
  | "hip3_price"
  | "hip3_halt"
  | "large_trade"
  | "twap_started"
  | "address_activity";

export type AlertTypeId = AvailableAlertTypeId | PlannedAlertTypeId;

/** A number the visitor types: a level, a percentage, an amount. */
export interface AlertNumberField {
  kind: "number";
  /** The backend param it fills. */
  key: string;
  label: string;
  /** Written after the input: "USD", "%", "% a year". */
  unit: string;
  /** The lowest value accepted (`min`; with `aboveMin` the value must be strictly above it) and the highest (`max`): the backend's `positive().max()` or `min().max()`. */
  min: number;
  aboveMin?: boolean;
  max: number;
  /** Used when the page gave no value. */
  defaultValue?: number;
}

/** One of a few words: a direction, a window. */
export interface AlertChoiceField {
  kind: "choice";
  key: string;
  label: string;
  options: readonly { value: string; label: string }[];
  defaultValue: string;
}

export type AlertField = AlertNumberField | AlertChoiceField;

/** What the market of a rule may be: `required` a coin, `optional` a coin or the whole market, `none` neither. */
export type AlertCoinRule = "required" | "optional" | "none";

export interface AvailableAlertType {
  id: AvailableAlertTypeId;
  available: true;
  /** Name of the type, in the alert window and on `/alerts`. */
  label: string;
  /** One line that says what it does. */
  hint: string;
  coin: AlertCoinRule;
  /** The coin is a spot token, watched on its USDC pair; without it, a perp market. */
  spot?: boolean;
  /** Its bell is offered on a HIP-3 market (`dex:COIN`) too. */
  hip3?: boolean;
  fields: readonly AlertField[];
}

export interface PlannedAlertType {
  id: PlannedAlertTypeId;
  available: false;
  label: string;
  /** What the backend would need before this type can exist (shown on `/socle`, written in the report). */
  needs: string;
}

export type AlertType = AvailableAlertType | PlannedAlertType;

const direction = (above: string, below: string): AlertChoiceField => ({
  kind: "choice",
  key: "direction",
  label: "When the price",
  options: [
    { value: "above", label: above },
    { value: "below", label: below },
  ],
  defaultValue: "above",
});

const moveFields: readonly AlertField[] = [
  {
    kind: "choice",
    key: "direction",
    label: "Direction",
    options: [
      { value: "both", label: "up or down" },
      { value: "up", label: "up" },
      { value: "down", label: "down" },
    ],
    defaultValue: "both",
  },
  { kind: "number", key: "pct", label: "Move of at least", unit: "%", min: 0, aboveMin: true, max: 1000, defaultValue: 5 },
  {
    kind: "choice",
    key: "window",
    label: "Within",
    options: [
      { value: "1h", label: "1 hour" },
      { value: "24h", label: "24 hours" },
    ],
    defaultValue: "1h",
  },
];

const levelFields: readonly AlertField[] = [
  direction("rises above", "falls below"),
  { kind: "number", key: "level", label: "Level", unit: "USD", min: 0, aboveMin: true, max: 1e12 },
];

/**
 * Every type, available first. The bell is drawn on a HIP-3 market only for the
 * types marked `hip3`; there, a rule fires only when it names the market: a rule
 * on any market stays on the native perpetuals.
 */
export const ALERT_TYPES: readonly AlertType[] = [
  {
    id: "price_cross",
    available: true,
    label: "Price level",
    hint: "A perp crosses a price you set.",
    coin: "required",
    hip3: true,
    fields: levelFields,
  },
  {
    id: "price_move",
    available: true,
    label: "Price move",
    hint: "A big % move in 1h or 24h, on one coin or any.",
    coin: "optional",
    hip3: true,
    fields: moveFields,
  },
  {
    id: "liq_cascade",
    available: true,
    label: "Liquidation cascade",
    hint: "Liquidations piling up within 60 seconds.",
    coin: "optional",
    fields: [{ kind: "number", key: "minUsd", label: "Liquidated within 60 seconds, at least", unit: "USD", min: 10_000, max: 1e12, defaultValue: 1_000_000 }],
  },
  {
    id: "funding",
    available: true,
    label: "Extreme funding",
    hint: "Funding past an annualized rate, either side.",
    coin: "optional",
    hip3: true,
    fields: [{ kind: "number", key: "aprPct", label: "When the funding passes, either side", unit: "% a year", min: 0, aboveMin: true, max: 100_000, defaultValue: 100 }],
  },
  {
    id: "oi_surge",
    available: true,
    label: "Open interest surge",
    hint: "Fresh leverage piling in over the last hour.",
    coin: "optional",
    hip3: true,
    fields: [{ kind: "number", key: "pct", label: "Open interest up by at least, in 1 hour", unit: "%", min: 0, aboveMin: true, max: 10_000, defaultValue: 25 }],
  },
  { id: "listing", available: true, label: "New listings", hint: "A new perp market goes live.", coin: "none", fields: [] },
  { id: "leverage", available: true, label: "Leverage changes", hint: "A market's max leverage is raised or cut.", coin: "optional", fields: [] },
  {
    id: "reserve_yield",
    available: true,
    label: "Reserve yield",
    hint: "The USDC reserve yield reaches the protocol, then the Assistance Fund.",
    coin: "none",
    fields: [],
  },
  { id: "spot_price_cross", available: true, label: "Spot price level", hint: "A spot token crosses a price you set, on its USDC pair.", coin: "required", spot: true, fields: levelFields },
  { id: "spot_price_move", available: true, label: "Spot price move", hint: "A spot token makes a big % move in 1h or 24h, on its USDC pair.", coin: "required", spot: true, fields: moveFields },
  { id: "hip3_listing", available: true, label: "New HIP-3 markets", hint: "A new HIP-3 market goes live.", coin: "none", fields: [] },
  { id: "funding_flip", available: true, label: "Funding changes sign", hint: "Funding turns positive or negative and holds for 30 minutes.", coin: "required", hip3: true, fields: [] },
  {
    id: "funding_direction",
    available: false,
    label: "Funding above or below a level",
    needs: "A `direction` param (above | below, default both) on the `funding` schema and a signed comparison in the matcher (`compileMarketRules`, `Math.abs` today). The Funding mockup asks for it.",
  },
  {
    id: "oi_cap",
    available: false,
    label: "Open interest cap",
    needs: "A new schema and matcher fed by the `oi_cap_reached` / `oi_cap_cleared` events of the back design (section 2.4 of PERPS-OVERVIEW-BACK-DESIGN), checked every 5 minutes.",
  },
  {
    id: "hip3_halt",
    available: false,
    label: "HIP-3 market halted or resumed",
    needs: "A new type fed by the `hip3_halted` / `hip3_resumed` events of the back design (section 2.4).",
  },
  {
    id: "large_trade",
    available: false,
    label: "Large trade",
    needs: "A new type on the `allFills` stream already open and not billed (keep one side per `tid`); the CPU cost of 2.4 to 3.7 k messages a minute is to measure.",
  },
  {
    id: "twap_started",
    available: false,
    label: "Large TWAP started",
    needs: "A new type on the `allTwapStatusUpdates` stream the backend already receives (`twap-live.service.ts`).",
  },
  {
    id: "address_activity",
    available: false,
    label: "Activity of an address",
    needs: "A route authenticated by the site session: today `POST /telegram/wallet-subscriptions` needs the bot key (`telegram.routes.ts`), and a wallet list alert (`PUT /walletlists/:id/alert`) covers a list, not one address.",
  },
];

const BY_ID: ReadonlyMap<AlertTypeId, AlertType> = new Map(ALERT_TYPES.map((type) => [type.id, type]));

export const availableAlertTypes = (): AvailableAlertType[] => ALERT_TYPES.filter((type): type is AvailableAlertType => type.available);
export const plannedAlertTypes = (): PlannedAlertType[] => ALERT_TYPES.filter((type): type is PlannedAlertType => !type.available);

/** The available type of a backend rule type. */
export const availableAlertType = (id: AvailableAlertTypeId): AvailableAlertType => {
  const type = BY_ID.get(id);
  if (!type?.available) throw new Error(`Alert type ${id} is not available`);
  return type;
};

/**
 * What a page knows when it shows a bell: the type, and what is already
 * decided (the market, a level, a direction).
 */
export interface AlertPreset {
  type: AlertTypeId;
  /** What the page decided, by backend param name: `{ coin: "BTC" }`, `{ coin: "BTC", direction: "above", level: 58000 }`. */
  params?: Readonly<Record<string, string | number | null | undefined>>;
  /** Accessible name of the bell and title of its window: "Alert on the funding of BTC". */
  label: string;
  /** The live reading the threshold is compared with, when the page has it: `{ label: "Funding now", value: "+11.0% a year" }`. */
  reference?: { label: string; value: string };
}

/** The market (coin) a preset is about, upper case, or null for the whole market. */
export function presetCoin(preset: Pick<AlertPreset, "params">): string | null {
  const coin = preset.params?.coin;
  return typeof coin === "string" && coin.trim() ? coin.trim().toUpperCase() : null;
}

/** A HIP-3 market is written `dex:COIN`. */
export const isHip3Market = (coin: string) => coin.includes(":");

/** A rule's coin as it is read: a HIP-3 market is its name then its DEX ("TSLA xyz"), like in the tables. The API stores it upper case. */
export function coinText(coin: string): string {
  const { name, dex } = splitMarketId(coin);
  return dex ? `${name.toUpperCase()} ${dex.toLowerCase()}` : name;
}

/**
 * The type definition behind a preset when a bell may be drawn for it, else
 * null. A bell is drawn only for what the backend can create: an available
 * type, the market the type asks for, and a HIP-3 market only for the types
 * marked `hip3`.
 */
export function alertSupport(preset: AlertPreset): AvailableAlertType | null {
  const type = BY_ID.get(preset.type);
  if (!type?.available) return null;
  const coin = presetCoin(preset);
  if (type.coin === "required" && !coin) return null;
  if (type.coin === "none" && coin) return null;
  if (coin && isHip3Market(coin) && !type.hip3) return null;
  return type;
}

/** The rules of the visitor that are about this preset: same type, same market (none = the whole market). */
export function rulesOnSubject(rules: readonly AlertRule[], preset: AlertPreset): AlertRule[] {
  const coin = presetCoin(preset);
  return rules.filter((rule) => {
    if (rule.type !== preset.type) return false;
    const ruleCoin = typeof rule.params.coin === "string" ? rule.params.coin.toUpperCase() : null;
    return ruleCoin === coin;
  });
}

/** The values the form opens with: what the page decided, else the field's default. */
export function initialFieldValues(type: AvailableAlertType, preset: AlertPreset): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of type.fields) {
    const given = preset.params?.[field.key];
    if (given !== undefined && given !== null && given !== "") values[field.key] = String(given);
    else values[field.key] = field.defaultValue !== undefined ? String(field.defaultValue) : "";
  }
  return values;
}

/** A number as typed ("5,000,000", "58 000.5"), or NaN. */
export const parseTypedNumber = (text: string): number => Number(text.replace(/[,\s]/g, ""));

/** The first problem of the typed values, in a few words, or null when the form can be sent. */
export function fieldProblem(type: AvailableAlertType, values: Record<string, string>): string | null {
  for (const field of type.fields) {
    if (field.kind !== "number") continue;
    const value = parseTypedNumber(values[field.key] ?? "");
    const tooLow = field.aboveMin ? value <= field.min : value < field.min;
    if (!Number.isFinite(value) || tooLow) return `${field.label}: enter a number ${field.aboveMin ? "above" : "of at least"} ${field.min.toLocaleString("en-US")}`;
    if (value > field.max) return `${field.label}: at most ${field.max.toLocaleString("en-US")}`;
  }
  return null;
}

/** The params the backend expects for the typed values and the market of the preset. */
export function toRuleParams(type: AvailableAlertType, values: Record<string, string>, coin: string | null): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (type.coin !== "none") params.coin = coin;
  for (const field of type.fields) params[field.key] = field.kind === "number" ? parseTypedNumber(values[field.key]) : values[field.key];
  return params;
}

const usd = (v: number) => (v >= 1e6 ? `$${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(0)}K` : `$${v}`);
const price = (v: number) => `$${v.toLocaleString("en-US", { maximumSignificantDigits: 6 })}`;

/** The name of a rule's type, readable even for a type this version of the site does not know. */
export function alertTypeLabel(id: string): string {
  const type = BY_ID.get(id as AlertTypeId);
  if (type) return type.label;
  const words = id.replace(/_/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Alert";
}

/** One-line reading of a rule's settings, for a list of alerts. */
export function describeAlertRule(rule: AlertRule): string {
  const p = rule.params;
  const spot = rule.type === "spot_price_cross" || rule.type === "spot_price_move";
  const coin = typeof p.coin === "string" ? (spot ? spotNameText(p.coin.toUpperCase()) : coinText(p.coin)) : null;
  const where = coin ?? "Any coin";
  const move = `${p.direction === "up" ? "up" : p.direction === "down" ? "down" : "up or down"} ${p.pct}% in ${p.window}`;
  switch (rule.type) {
    case "price_cross":
      return `${where} crosses ${p.direction} ${price(p.level as number)}`;
    case "price_move":
      return `${where} ${move}`;
    case "funding":
      return `${where} funding beyond ${p.aprPct}% APR`;
    case "oi_surge":
      return `${where} open interest +${p.pct}% in 1h (min ${usd(p.minOiUsd as number)})`;
    case "listing":
      return "Every new perp market";
    case "leverage":
      return `${where} max leverage changes`;
    case "liq_cascade":
      return `${coin ?? "All markets"}: ${usd(p.minUsd as number)}+ liquidated within 60s`;
    case "reserve_yield":
      return "Each USDC reserve yield payment, and its transfer to the Assistance Fund";
    case "spot_price_cross":
      return `${where} spot crosses ${p.direction} ${price(p.level as number)}`;
    case "spot_price_move":
      return `${where} spot ${move}`;
    case "hip3_listing":
      return "Every new HIP-3 market";
    case "funding_flip":
      return `${where} funding changes sign`;
    default:
      // A type the API has and this version of the site does not.
      return coin ? `${coin}: ${alertTypeLabel(rule.type)}` : alertTypeLabel(rule.type);
  }
}
