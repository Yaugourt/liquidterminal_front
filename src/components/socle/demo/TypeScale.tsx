import { TYPE_SCALE } from "./tokens";

/** The type scale, each step in the UI font and in the numeric font. */
export function TypeScale() {
  return (
    <div className="divide-y divide-border-subtle rounded-panel border border-border-subtle">
      {TYPE_SCALE.map(({ px, className }) => (
        <div key={px} className="flex flex-wrap items-baseline gap-x-6 gap-y-1 px-4 py-2">
          <span className="mono w-14 shrink-0 text-[12px] text-text-secondary">{px} px</span>
          <span className={`${className} text-text-primary`}>Aa 0123456</span>
          <span className={`${className} mono text-text-primary`}>Aa 0123456</span>
        </div>
      ))}
    </div>
  );
}
