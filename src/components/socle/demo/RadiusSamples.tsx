import { RADII } from "./tokens";

/** The two radii of the new folders, drawn on a surface. */
export function RadiusSamples() {
  return (
    <div className="flex flex-wrap gap-6">
      {RADII.map(({ name, px, className }) => (
        <div key={name} className="space-y-2">
          <div className={`${className} h-16 w-28 border border-border-strong bg-surface-2`} aria-hidden />
          <div className="text-[12px] leading-4">
            <div className="text-text-secondary">{name}</div>
            <div className="mono text-text-primary">{px} px</div>
          </div>
        </div>
      ))}
    </div>
  );
}
