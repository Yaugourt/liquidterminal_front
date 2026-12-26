import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";

const STEPS = [
  { name: "Submitted", who: "a connected account", text: "The entry is saved and nobody else sees it." },
  { name: "In review", who: "a moderator", text: "A person reads the entry and its code repository." },
  { name: "Approved or rejected", who: "a moderator", text: "Approved, it is listed here. Rejected, the submitter sees the reason written for them." },
];

/** How an entry goes from the form to the list: fixed rules, not data. */
export function ReviewPanel() {
  return (
    <Panel id="public-goods-review" title="How review works" suffix="from submission to the list" capture={false} source="liquidterminal" readAt={null} status="ready" legend={<Legend items={[{ label: "A person reads every entry" }, { label: "Editing an approved entry sends it back to review" }]} />}>
      <ol className="grid grid-cols-3 gap-4 max-[760px]:grid-cols-1">
        {STEPS.map((step, k) => (
          <li key={step.name} className="border-t border-border-subtle pt-3">
            <span className="mono text-[12px] text-text-tertiary">{`${k + 1}`}</span>
            <p className="text-[14px] font-medium leading-5">{step.name}</p>
            <p className="text-[12px] leading-4 text-text-secondary">{`By ${step.who}`}</p>
            <p className="mt-1 text-[13px] leading-5 text-text-secondary">{step.text}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
