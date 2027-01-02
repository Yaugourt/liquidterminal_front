/** Fired after the address bar changed by our own doing, so every reader looks at it again. */
export const VIEW_CHANGE_EVENT = "lt:viewmode";

/** For `useSyncExternalStore`: calls back when the address changed, by us or by the Back button. */
export function subscribeToAddress(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(VIEW_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(VIEW_CHANGE_EVENT, onChange);
  };
}

/** A parameter of the address bar, undefined when it is not there. */
export const readAddress = (param: string): string | undefined => new URLSearchParams(window.location.search).get(param) ?? undefined;

/**
 * Writes a parameter (null removes it) in a new history entry, without a navigation: the page stays mounted, so no
 * request goes out and the Back button undoes it. Next's router wraps `history.pushState`, so it stays in step.
 */
export function writeAddress(param: string, value: string | null): void {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(param);
  else url.searchParams.set(param, value);
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
}
