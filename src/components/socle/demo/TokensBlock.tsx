import { PageSection } from "@/components/common";
import { TokenSheet } from "./TokenSheet";

/** Block 1 of the demo page: the design tokens, on the dark register then on paper. */
export function TokensBlock() {
  return (
    <PageSection title="Tokens" className="space-y-8">
      <TokenSheet />
      <div
        data-register="paper"
        className="space-y-6 rounded-panel border border-border-subtle p-6"
      >
        <h3 className="text-[16px] font-semibold text-text-primary">Paper</h3>
        <TokenSheet />
      </div>
    </PageSection>
  );
}
