import { compactHype } from "@/lib/formatters/numberFormatting";
import type { Hip3DexRow, Hip3Role } from "@/services/hip3";

/**
 * HYPE as the tab writes it: `503.0K`, `2.01M`. A stake that is not zero but under 1 reads `<1`, never `0`: only a
 * real zero reads `0`. `decimals` sets the precision of a headline figure.
 */
export function hypeText(value: number, decimals?: number): string {
  if (value <= 0) return "0";
  if (value < 1) return "<1";
  return compactHype(value, decimals === undefined ? {} : { decimals });
}

/** A list of names in a sentence: `km`, `km and mkts`, `a, b and c`. */
export function joinNames(names: readonly string[]): string {
  return names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The month and year of an instant, in UTC: `Oct 2025`. */
export const monthYear = (ms: number): string => new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** A fee scale as the tab writes it: `1.0`, `0.1111`. */
const scaleNumber = (value: number): string => (Number.isInteger(value) ? value.toFixed(1) : String(+value.toFixed(4)));

/** The fee scale of a DEX over its listed markets: one number, or `0.5 to 1.0` when its markets differ. Null when the metas copy gave none. */
export function feeScaleText(feeScale: Hip3DexRow["feeScale"]): string | null {
  if (feeScale === null || feeScale.min === null || feeScale.max === null) return null;
  return feeScale.min === feeScale.max ? scaleNumber(feeScale.min) : `${scaleNumber(feeScale.min)} to ${scaleNumber(feeScale.max)}`;
}

/** A sub-deployer permission as a phrase: `setOracle` is `Set oracle`. */
export function permissionText(permission: string): string {
  const words = permission.replace(/([A-Z])/g, " $1").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The names of the roles, in the order the tab lists them. */
export const ROLE_TEXT: Record<Hip3Role, string> = { deployer: "Deployer", feeRecipient: "Fee recipient", oracleUpdater: "Oracle updater", subDeployer: "Sub-deployer" };

/** The roles an address holds, `Oracle updater, sub-deployer`: each role once, in the order of `ROLE_TEXT`. */
export function rolesText(roles: readonly Hip3Role[]): string {
  const held = (Object.keys(ROLE_TEXT) as Hip3Role[]).filter((role) => roles.includes(role));
  return held.map((role, index) => (index === 0 ? ROLE_TEXT[role] : ROLE_TEXT[role].toLowerCase())).join(", ");
}
