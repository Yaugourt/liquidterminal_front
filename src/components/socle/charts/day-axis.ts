/** Room a day label takes ("29 Dec", 12 px mono) with the air around it. */
const LABEL_ROOM = 50;
/** Half a label: the first and the last one are pushed in by as much as they would run past the edge. */
export const LABEL_HALF = 22;

/** Weeks between two labels of a time axis of days `step` px wide: one, or as many as it takes for two never to touch. */
export function weeksBetweenLabels(step: number): number {
  if (!(step > 0)) return 1;
  return Math.max(1, Math.ceil((LABEL_ROOM + Math.max(0, LABEL_HALF - step / 2)) / (7 * step)));
}
