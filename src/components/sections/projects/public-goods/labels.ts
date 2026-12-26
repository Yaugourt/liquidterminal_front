import type { DevelopmentStage } from "@/services/projects";

export const STAGE_LABEL: Record<DevelopmentStage, string> = { IDEA: "Idea", DEVELOPMENT: "Development", BETA: "Beta", PRODUCTION: "Production" };

export const REVIEW_LABEL: Record<"PENDING" | "APPROVED" | "REJECTED", string> = { PENDING: "In review", APPROVED: "Approved", REJECTED: "Rejected" };

/** The host and path of a repository address, without the scheme: `github.com/team/tool`. */
export const repoText = (url: string) => url.replace(/^https?:\/\//i, "").replace(/\/$/, "");

/** The UTC day of an ISO instant with its year: `7 Dec 2026`. */
export function isoDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
