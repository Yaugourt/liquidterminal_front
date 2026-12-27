/**
 * The market cap column of a table is drawn while at least half of its rows have a verified cap; under that it folds, and
 * the page says why there is none in its own way.
 */
export const capColumnShown = (caps: ReadonlyArray<number | null>): boolean => caps.length > 0 && caps.filter((cap) => cap !== null).length * 2 >= caps.length;
