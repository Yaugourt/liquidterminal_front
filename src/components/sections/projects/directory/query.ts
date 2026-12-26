import { DEFAULT_DIRECTORY_QUERY, DIRECTORY_DATA, DIRECTORY_LIMITS, DIRECTORY_SORTS, directoryParams, type DirectoryQuery } from "@/services/projects";

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const oneOf = <T extends string>(list: readonly T[], value: string | undefined, fallback: T): T => (value !== undefined && (list as readonly string[]).includes(value) ? (value as T) : fallback);

/** The Directory query an address asks for (`?q=&category=&data=&sort=&page=&limit=`); anything unknown falls back. */
export function parseDirectoryQuery(params: Params): DirectoryQuery {
  const page = Number(one(params.page));
  const limit = Number(one(params.limit));
  const q = (one(params.q) ?? "").slice(0, 80);
  const category = one(params.category)?.trim().slice(0, 100) || null;
  return {
    q,
    category,
    data: oneOf(DIRECTORY_DATA, one(params.data), DEFAULT_DIRECTORY_QUERY.data),
    sort: oneOf(DIRECTORY_SORTS, one(params.sort), DEFAULT_DIRECTORY_QUERY.sort),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    limit: (DIRECTORY_LIMITS as readonly number[]).includes(limit) ? (limit as DirectoryQuery["limit"]) : DEFAULT_DIRECTORY_QUERY.limit,
  };
}

/** The address of a Directory query, so a filtered list can be shared. */
export function directoryHref(query: DirectoryQuery): string {
  const search = new URLSearchParams(directoryParams(query)).toString();
  return search ? `/projects/directory?${search}` : "/projects/directory";
}
