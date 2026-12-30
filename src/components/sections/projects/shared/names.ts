/** A name cut to the room of a lane or a bar; the tip gives it whole. */
export const cutName = (title: string, max: number) => (title.length > max ? `${title.slice(0, max - 1)}\u2026` : title);
