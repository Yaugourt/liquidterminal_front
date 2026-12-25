import { formatUsdFigure, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { Hip3DexEvent, Hip3EventKind, Hip3RegistrationCause } from "@/services/hip3";
import { hypeText } from "../dexs/labels";

/** The code as the page writes it in a sentence: what the registry gave, never the visitor's spelling. */
export const dexLabel = (dex: string, fullName: string | null) => (fullName !== null && fullName.toLowerCase() !== dex.toLowerCase() ? `${fullName} (${dex})` : fullName ?? dex);

/** The windows of the history of one DEX: the four the back answers. */
export const DEX_HISTORY_WINDOWS = [
  { value: "7d", label: "7d", words: "7 days" },
  { value: "30d", label: "30d", words: "30 days" },
  { value: "90d", label: "90d", words: "90 days" },
  { value: "all", label: "All", words: "all recorded days" },
] as const;
export const rangeWords = (range: string) => DEX_HISTORY_WINDOWS.find((window) => window.value === range)?.words ?? range;

/** Why a registration failed, in the page's plain words (the feed's own text stays in the row's title). */
export const CAUSE_TEXT: Record<Hip3RegistrationCause, string> = {
  below_auction_price: "Offer below the auction price",
  price_above_max: "Price above the maximum set",
  auction_completed: "Auction already completed",
  invalid_deployer: "Deployer not valid",
  invalid_dex: "DEX not valid",
  stake_too_low: "Stake too low",
  unified_account: "Unified account active",
  abstractions_enabled: "Abstractions enabled",
  name_charset: "Name: capitals and digits only",
  name_length: "Name: 1 to 9 characters",
  other: "Other reason",
};

/** What each kind of change is called in the journal. */
export const EVENT_KIND_TEXT: Record<Hip3EventKind, string> = {
  dex_listed: "DEX listed",
  dex_halted: "DEX halted",
  dex_resumed: "DEX resumed",
  fee_scale: "Fee scale changed",
  growth_mode: "Growth mode changed",
  deployer_changed: "Deployer changed",
  oracle_updater_changed: "Oracle updater changed",
  fee_recipient_changed: "Fee recipient changed",
  sub_deployers_changed: "Sub-deployers changed",
  cap_changed: "DEX cap changed",
  stake_low: "Stake below the rule",
  stake_withdrawal: "Stake withdrawal",
  listed: "Market listed",
  delisted: "Market delisted",
  leverage: "Max leverage changed",
  cap_hit: "Market cap reached",
  cap_exit: "Market left its cap",
  isolated_only: "Isolated-only changed",
};

const isAddress = (value: string) => /^0x[0-9a-fA-F]{40}$/.test(value);

/** A `from` or `to` of the journal as a reader wants it: dollars for a cap, `10x` for a leverage, a short address for a role. */
export function eventValue(kind: Hip3EventKind, value: string | null): string | null {
  if (value === null) return null;
  const number = Number(value);
  if ((kind === "cap_changed" || kind === "cap_hit" || kind === "cap_exit") && Number.isFinite(number)) return formatUsdFigure(number);
  if (kind === "leverage" && Number.isFinite(number)) return `${number}x`;
  if ((kind === "stake_low" || kind === "stake_withdrawal") && Number.isFinite(number)) return `${hypeText(number)} HYPE`;
  if (kind === "isolated_only") return value === "true" ? "Yes" : value === "false" ? "No" : value;
  if (kind === "growth_mode") return value === "true" ? "Growth" : value === "false" ? "Standard" : value;
  return isAddress(value) ? truncateAddress(value) : value;
}

/** The change of a row: `from` to `to`, or just the new value, or nothing (a listing has no value). */
export function eventChange(event: Hip3DexEvent): string | null {
  const from = eventValue(event.kind, event.from);
  const to = eventValue(event.kind, event.to);
  if (from !== null && to !== null) return `${from} to ${to}`;
  return to ?? from;
}

/** The permissions of a sub-deployer in plain words, as `permissionText` writes one. */
export const permissionNames = (permissions: readonly string[], write: (permission: string) => string) => permissions.map(write).join(", ");
