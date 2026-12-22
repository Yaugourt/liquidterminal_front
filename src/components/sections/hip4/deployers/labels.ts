import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4FeeScaleSummary } from "@/services/hip4";
import type { RightsGap } from "./model";

/** The words of the Deployers tab: the permissions in plain English, the fee scale written one way, the reasons of its dashes. */

/** `1 market`, `70 markets`. */
export const plural = (n: number, one: string, many: string): string => `${formatCount(n)} ${n === 1 ? one : many}`;

/* ------------------------------------------------------------------ */
/* Permissions                                                         */
/* ------------------------------------------------------------------ */

const PERMISSION_TEXT: Readonly<Record<string, string>> = {
  registerStandaloneOutcomeFromTemplate: "Register an isolated outcome",
  registerQuestionFromTemplate: "Register a question",
  registerAndAssociateNamedOutcomeFromTemplate: "Add an outcome to a question",
  settleOutcome: "Settle an outcome",
  settleQuestion: "Settle a question",
};

/** A permission in plain English. One this version does not know is written as the words of its name. */
export function permissionText(permission: string): string {
  const known = PERMISSION_TEXT[permission];
  if (known !== undefined) return known;
  const words = permission.replace(/([A-Z])/g, " $1").toLowerCase().trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** `Register a question, Add an outcome to a question: 2 of 3 addresses`. */
export const gapText = (gap: RightsGap, distinct: number): string => `${gap.permissions.map(permissionText).join(", ")}: ${formatCount(gap.held)} of ${plural(distinct, "address", "addresses")}`;

/* ------------------------------------------------------------------ */
/* Fee scales                                                          */
/* ------------------------------------------------------------------ */

/** A scale as the page writes it: `1.0`, `0.1111`. */
export const scaleNumber = (value: number): string => (Number.isInteger(value) ? value.toFixed(1) : String(+value.toFixed(4)));

/**
 * The fee scale of one deployer, the same words in every table: the scale or the range its open outcomes write and, under
 * it, how many write none. A deployer with no open outcome has no scale to show (null).
 */
export function deployerScale(scale: Hip4FeeScaleSummary | null, markets: number): { main: string; sub: string | null } | null {
  if (scale === null) return null;
  if (scale.min === null || scale.max === null) return { main: "Not written", sub: `its ${plural(markets, "market writes", "markets write")} none` };
  const written = scale.min === scale.max ? scaleNumber(scale.min) : `${scaleNumber(scale.min)} to ${scaleNumber(scale.max)}`;
  return { main: written, sub: scale.absent > 0 ? `and ${formatCount(scale.absent)} not written` : null };
}

/** What the fee scale of a deployer counts, for a tip: the scales are written on outcomes. */
export function scaleTip(scale: Hip4FeeScaleSummary): string {
  const written = scale.min === null || scale.max === null ? 0 : scale.atOne;
  const parts = [...(written > 0 ? [`1.0 on ${plural(written, "outcome", "outcomes")}`] : []), ...(scale.absent > 0 ? [`not written on ${plural(scale.absent, "outcome", "outcomes")}`] : [])];
  const range = scale.min !== null && scale.max !== null && scale.min !== scale.max ? [`from ${scaleNumber(scale.min)} to ${scaleNumber(scale.max)}`] : [];
  return `Fee scale of its open outcomes: ${[...range, ...parts].join(", ") || "as written"}`;
}

/* ------------------------------------------------------------------ */
/* The reasons of the dashes                                           */
/* ------------------------------------------------------------------ */

/** Each dash says why: the full sentence in its tip, two words under it. */
export const WHY = {
  fees: { reason: "Fees earned by deployers are not kept per deployer and per day yet", words: "Not kept per day yet" },
  noDelegation: { reason: "Protocol is not an entry of the registry: no address holds a permission for it", words: "no delegation" },
  delegations: { reason: "The delegations are not read in this answer", words: "not read" },
  noAddress: { reason: "No address holds a permission for this deployer", words: "no address" },
  noMarket: { reason: "No open market, and a registry entry holds no fee scale", words: "no market" },
  contracts: { reason: "The contracts are not read: the service has no copy of the 24 hour volumes", words: "not read" },
  collateral: { reason: "The collateral is not read: the service has no copy of the tokens in circulation", words: "not read" },
  writers: { reason: "The answer does not tell which deployers write this scale", words: "not read" },
  share: { reason: "The share is not computed: the total is 0 or not read", words: "not read" },
} as const;
