import movedPages from "./moved-pages.json";
import sectionStatus from "./section-status.json";

/**
 * Where a page of today lives once its section is public.
 *
 * Two files hold the switch, and `next.config.js` reads them too:
 * - `section-status.json`: one word per section (`preview`, then `v2`). Opening a section, or closing it again, is that
 *   word and nothing else.
 * - `moved-pages.json`: each old address and its new one. A row counts only while its section is `v2`: the old address
 *   then answers with a temporary redirect (307), leaves the sitemap, and our own links skip it (`currentHref`).
 *
 * `from` is written as in the redirects of Next: `:name(pattern)` is one path segment, reused in `to`.
 */
interface MovedPage {
  section: string;
  from: string;
  to: string;
}

const PARAM = /:([A-Za-z]+)\(((?:[^()]|\([^()]*\))+)\)/g;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The regular expression of a `from`, with one named group per parameter. */
function matcher(from: string): RegExp {
  let source = "";
  let last = 0;
  for (const found of from.matchAll(PARAM)) {
    source += `${escape(from.slice(last, found.index))}(?<${found[1]}>${found[2]})`;
    last = found.index + found[0].length;
  }
  return new RegExp(`^${source}${escape(from.slice(last))}$`);
}

/** The rows that count now, ready to match. `status` is a parameter so the check script can open every section. */
export function activeMoves(rows: readonly MovedPage[] = movedPages, status: Readonly<Record<string, string>> = sectionStatus) {
  return rows.filter((row) => status[row.section] === "v2").map((row) => ({ ...row, match: matcher(row.from) }));
}

const ACTIVE = activeMoves();

/** The address to link to: the new page when the section of `href` is public, `href` itself otherwise. Keeps `?` and `#`. */
export function currentHref(href: string, moves: ReturnType<typeof activeMoves> = ACTIVE): string {
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const rest = cut === -1 ? "" : href.slice(cut);
  for (const move of moves) {
    const found = move.match.exec(path);
    if (!found) continue;
    const to = Object.entries(found.groups ?? {}).reduce((address, [name, value]) => address.replace(`:${name}`, value), move.to);
    return to.includes("?") && rest.startsWith("?") ? `${to}&${rest.slice(1)}` : `${to}${rest}`;
  }
  return href;
}

/** True for an address that redirects now: it leaves the sitemap. */
export const hasMoved = (path: string): boolean => currentHref(path) !== path;
