import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseUserVaults, parseVault, parseVaultsHlp, parseVaultsOverview } from "./parse";
import type { UserVaultsQuery, VaultRead, VaultsHlp, VaultsOverview, VaultsUserVaults } from "./types";

interface Envelope {
  data: unknown;
}

/** Prefix of the message of a "not ready" failure: the seconds the service asks to wait follow it. */
const NOT_READY = "VAULTS_NOT_READY:";
const DEFAULT_WAIT_S = 5;

/** The seconds to wait when a failure says the service has no reading yet (503 with `Retry-After`), else null. */
export function notReadySeconds(error: Error | null): number | null {
  if (!error?.message.startsWith(NOT_READY)) return null;
  return Number(error.message.slice(NOT_READY.length)) || DEFAULT_WAIT_S;
}

interface HttpFailure {
  response?: { status?: number; data?: { code?: string }; headers?: Record<string, unknown> };
}

/**
 * A 503 `VAULTS_UNAVAILABLE` is "ask again in N seconds", not a breakdown: it is thrown under a message the pages read with
 * `notReadySeconds`. `Retry-After` is only readable when the API exposes it across origins; without it, five seconds.
 */
function asNotReady(error: unknown): unknown {
  const response = (error as HttpFailure).response;
  if (response?.status !== 503 || response.data?.code !== "VAULTS_UNAVAILABLE") return error;
  const seconds = Number(response.headers?.["retry-after"]);
  return new Error(`${NOT_READY}${Number.isFinite(seconds) && seconds > 0 ? Math.min(60, seconds) : DEFAULT_WAIT_S}`);
}

const read = <T>(url: string, parse: (raw: unknown) => T, context: string, signal?: AbortSignal): Promise<T> =>
  withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(url, undefined, { signal, retryOnError: false });
      return parse(response.data);
    } catch (error) {
      throw asNotReady(error);
    }
  }, context);

/** The four routes of the Vaults section; every block is checked against the contract. */
export const fetchVaultsOverview = (signal?: AbortSignal): Promise<VaultsOverview> => read(ENDPOINTS.VAULTS_OVERVIEW, parseVaultsOverview, "fetching the vaults overview", signal);

/** @param allPositions Every position held, instead of the 50 largest. */
export const fetchVaultsHlp = (allPositions: boolean, signal?: AbortSignal): Promise<VaultsHlp> => read(`${ENDPOINTS.VAULTS_HLP}${allPositions ? "?positions=all" : ""}`, parseVaultsHlp, "fetching HLP", signal);

/** The query string of the table: what is at its default is left out (the service refuses an unknown value). */
export function userVaultsSearch(query: UserVaultsQuery): string {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit), window: query.window, sort: query.sort, order: query.order });
  const q = query.q.trim().slice(0, 64);
  if (q) params.set("q", q);
  if (query.size) params.set("size", query.size);
  if (query.age) params.set("age", query.age);
  if (query.deposits) params.set("deposits", query.deposits);
  if (query.read) params.set("read", "true");
  if (query.closed) params.set("closed", "true");
  if (query.leader) params.set("leader", query.leader);
  return params.toString();
}
export const fetchUserVaults = (query: UserVaultsQuery, signal?: AbortSignal): Promise<VaultsUserVaults> => read(`${ENDPOINTS.VAULTS_USER_VAULTS}?${userVaultsSearch(query)}`, parseUserVaults, "fetching the user vaults", signal);

/** One vault. An address no vault has (404) and a text that is not an address (400) come back as answers. */
export const fetchVault = (address: string, signal?: AbortSignal): Promise<VaultRead> =>
  withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.VAULTS_VAULT}?address=${encodeURIComponent(address)}`, undefined, { signal, retryOnError: false });
      return parseVault(response.data);
    } catch (error) {
      const response = (error as HttpFailure).response;
      if (response?.status === 404 && response.data?.code === "VAULTS_VAULT_UNKNOWN") return { kind: "unknown" } as const;
      if (response?.status === 400) return { kind: "invalid" } as const;
      throw asNotReady(error);
    }
  }, "fetching the vault");
