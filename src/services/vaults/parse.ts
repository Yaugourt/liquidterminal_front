import type * as z from "@/lib/zod-mini";
import {
  hlpDoorSchema,
  VAULT_BLOCKS,
  VAULTS_HLP_BLOCKS,
  VAULTS_OVERVIEW_BLOCKS,
  VAULTS_USER_BLOCKS,
  vaultsPageSchema,
  type VaultRead,
  type VaultsAnswer,
  type VaultsBlock,
  type VaultsHlp,
  type VaultsOverview,
  type VaultsUserVaults,
} from "./types";

/** The reason of a block the back sent in a shape this version does not read: the panel says it cannot read it. */
export const CONTRACT_MISMATCH = "CONTRACT_MISMATCH";

const mismatch = (): VaultsBlock<never> => ({ status: "unavailable", readAt: null, readTo: null, reasons: [CONTRACT_MISMATCH], data: null });

/**
 * Each block is read on its own: one block in an unknown shape does not take the page down, it becomes unavailable and is
 * named among the unavailable blocks of the page. A body without `page` throws.
 */
function parseAnswer<S extends Record<string, z.ZodMiniType>>(schemas: S, raw: unknown): VaultsAnswer<S> {
  const body = raw as Record<string, unknown>;
  const page = vaultsPageSchema.parse(body?.page);
  const refused: string[] = [];
  const blocks = Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => {
      const parsed = schema.safeParse(body[name]);
      if (!parsed.success) refused.push(name);
      return [name, parsed.success ? parsed.data : mismatch()];
    })
  );
  const unavailableBlocks = [...new Set([...page.unavailableBlocks, ...refused])];
  return { page: { ...page, unavailableBlocks }, ...blocks } as VaultsAnswer<S>;
}

export const parseVaultsOverview = (raw: unknown): VaultsOverview => parseAnswer(VAULTS_OVERVIEW_BLOCKS, raw);
export const parseVaultsHlp = (raw: unknown): VaultsHlp => parseAnswer(VAULTS_HLP_BLOCKS, raw);
export const parseUserVaults = (raw: unknown): VaultsUserVaults => parseAnswer(VAULTS_USER_BLOCKS, raw);
/** The page of a user vault, or the door of HLP and its inner vaults. */
export function parseVault(raw: unknown): VaultRead {
  if ((raw as { kind?: unknown } | null)?.kind === "user") return { kind: "user", vault: parseAnswer(VAULT_BLOCKS, raw) };
  return hlpDoorSchema.parse(raw);
}
