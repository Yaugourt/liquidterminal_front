/** The page's address with some parameters changed and the others kept: a new window never drops `?show=` or `?view=`. For a click, in the browser. */
export function addressWith(pathname: string, changes: Record<string, string>): string {
  const params = new URLSearchParams(window.location.search);
  for (const [name, value] of Object.entries(changes)) params.set(name, value);
  return `${pathname}?${params}`;
}
