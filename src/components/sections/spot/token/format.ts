/** A column head with the unit of its figures; a long ticker is left to the head of the panel, so the column keeps its width. */
export const unitHead = (label: string, unit: string): string => (unit.length > 8 ? label : `${label}, ${unit}`);

/** The head of a panel about one pair: a long pair name is left to the strip above, where it wraps. */
export const pairSuffix = (pair: string, rest: string): string => (pair.length > 16 ? rest : `${pair}, ${rest}`);
