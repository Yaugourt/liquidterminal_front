import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseFlows, parseOverview, parseQueueHistory, parseSet, parseStakers, parseValidator } from "./parse";
import type { QueueHistory, ValidatorRead, ValidatorsBlock, ValidatorsFlows, ValidatorsOverview, ValidatorsSet, ValidatorsStakers } from "./types";

interface Envelope {
  data: unknown;
}

/** Prefix of the message of a "not ready" failure: the seconds the service asks to wait follow it. */
const NOT_READY = "VALIDATORS_NOT_READY:";
const DEFAULT_WAIT_S = 5;
/** The message of a section that is switched off: asking again at once is of no use. */
const SWITCHED_OFF = "VALIDATORS_SWITCHED_OFF";

/** The seconds to wait when a failure says the service has no reading yet (503 with `Retry-After`), else null. */
export function notReadySeconds(error: Error | null): number | null {
  if (!error?.message.startsWith(NOT_READY)) return null;
  return Number(error.message.slice(NOT_READY.length)) || DEFAULT_WAIT_S;
}
export const isSwitchedOff = (error: Error | null): boolean => error?.message === SWITCHED_OFF;

interface HttpFailure {
  response?: { status?: number; data?: { code?: string }; headers?: Record<string, unknown> };
}

/**
 * A 503 `VALIDATORS_UNAVAILABLE` is "ask again in N seconds" and a 503 `VALIDATORS_DISABLED` is "off", not a breakdown: each
 * is thrown under a message the pages read. `Retry-After` is only readable when the API exposes it across origins; without
 * it, five seconds.
 */
function asStatus(error: unknown): unknown {
  const response = (error as HttpFailure).response;
  if (response?.status !== 503) return error;
  if (response.data?.code === "VALIDATORS_DISABLED") return new Error(SWITCHED_OFF);
  if (response.data?.code !== "VALIDATORS_UNAVAILABLE") return error;
  const seconds = Number(response.headers?.["retry-after"]);
  return new Error(`${NOT_READY}${Number.isFinite(seconds) && seconds > 0 ? Math.min(60, seconds) : DEFAULT_WAIT_S}`);
}

const read = <T>(url: string, parse: (raw: unknown) => T, context: string, signal?: AbortSignal): Promise<T> =>
  withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(url, undefined, { signal, retryOnError: false });
      return parse(response.data);
    } catch (error) {
      throw asStatus(error);
    }
  }, context);

/** The five routes of the Validators section; every block is checked against the contract. */
export const fetchOverview = (signal?: AbortSignal): Promise<ValidatorsOverview> => read(ENDPOINTS.VALIDATORS_OVERVIEW, parseOverview, "fetching the validators overview", signal);
export const fetchSet = (signal?: AbortSignal): Promise<ValidatorsSet> => read(ENDPOINTS.VALIDATORS_SET, parseSet, "fetching the validator set", signal);
export const fetchStakers = (signal?: AbortSignal): Promise<ValidatorsStakers> => read(ENDPOINTS.VALIDATORS_STAKERS, parseStakers, "fetching the stakers", signal);
export const fetchFlows = (signal?: AbortSignal): Promise<ValidatorsFlows> => read(ENDPOINTS.VALIDATORS_FLOWS, parseFlows, "fetching the staking flows", signal);

/** The unstaking queue, one reading a day, from our own record. */
export const fetchQueueHistory = (signal?: AbortSignal): Promise<ValidatorsBlock<QueueHistory>> => read(ENDPOINTS.VALIDATORS_QUEUE_HISTORY, parseQueueHistory, "fetching the unstaking queue by day", signal);

/** One validator, by its address or its signer's; no address, the largest one. An address no validator has (404) and a text that is not an address (400) come back as an answer. */
export const fetchValidator = (address: string, signal?: AbortSignal): Promise<ValidatorRead> =>
  withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.VALIDATORS_VALIDATOR}${address === "" ? "" : `?address=${encodeURIComponent(address)}`}`, undefined, { signal, retryOnError: false });
      return { kind: "validator", validator: parseValidator(response.data) } as const;
    } catch (error) {
      const response = (error as HttpFailure).response;
      if (response?.status === 400 || (response?.status === 404 && response.data?.code === "VALIDATORS_VALIDATOR_UNKNOWN")) return { kind: "unknown" } as const;
      throw asStatus(error);
    }
  }, "fetching the validator");
