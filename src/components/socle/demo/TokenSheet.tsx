import { DemoGroup } from "./DemoGroup";
import { RadiusSamples } from "./RadiusSamples";
import { TokenSwatch } from "./TokenSwatch";
import { TypeScale } from "./TypeScale";
import { TOKEN_GROUPS } from "./tokens";

/** Every token, the type scale and the radii. Rendered once per register. */
export function TokenSheet() {
  return (
    <div className="space-y-8">
      {TOKEN_GROUPS.map((group) => (
        <DemoGroup key={group.title} title={group.title}>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {group.tokens.map((token) => (
              <TokenSwatch key={token.name} {...token} />
            ))}
          </div>
        </DemoGroup>
      ))}
      <DemoGroup title="Button">
        <button
          type="button"
          className="focus-ring h-9 rounded-control bg-primary-btn px-4 text-[14px] font-semibold text-primary-btn-fg transition-colors hover:bg-primary-btn-hover"
        >
          Connect
        </button>
      </DemoGroup>
      <DemoGroup title="Type (UI font, numeric font)">
        <TypeScale />
      </DemoGroup>
      <DemoGroup title="Radii">
        <RadiusSamples />
      </DemoGroup>
    </div>
  );
}
