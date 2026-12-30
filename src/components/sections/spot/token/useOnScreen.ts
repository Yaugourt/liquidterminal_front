import { useEffect, useState } from "react";

/**
 * Whether an element is in the window: `ref` goes on it. Without `IntersectionObserver` it counts as on screen.
 * To move into the kit: the HIP-4 market page has the same hook.
 */
export function useOnScreen<E extends Element>(): [(node: E | null) => void, boolean] {
  const [node, setNode] = useState<E | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    if (!node) {
      setOnScreen(false);
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setOnScreen(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1]?.isIntersecting ?? false));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, onScreen];
}
