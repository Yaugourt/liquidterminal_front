"use client";

import { useCallback, useId, useState, type ReactNode } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { cn } from "@/lib/utils";
import { HIP4_MARKET_REASON, type Hip4MarketPage, type Hip4MarketRules } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DeployerAddress } from "../../deployers/cells";
import { fullDate, keyWords, marketNumber, WHY } from "../labels";

const pick = (page: Hip4MarketPage) => page.rules;
const EXPECTED = ["hyperliquid"] as const;

/** The values of a market written as `key:value|key:value`; null when they are written some other way (prose). */
export function writtenValues(rules: Pick<Hip4MarketRules, "raw" | "times">): Array<{ label: string; value: string }> | null {
  const parts = rules.raw.split("|").map((part) => /^([A-Za-z][A-Za-z0-9_]*):(.*)$/.exec(part));
  if (parts.some((part) => part === null)) return null;
  const timed = new Set(rules.times.map((time) => time.key));
  // `class` names the template's family, and a time is already written below as a date.
  return parts.flatMap((part) => (part && part[1] !== "class" && !timed.has(part[1]) ? [{ label: keyWords(part[1]), value: part[2] }] : []));
}

/** A long text, cut to eight lines until asked whole. The whole text is in the page all along. */
function Folded({ children }: { children: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const [observer] = useState(() => ({ current: null as ResizeObserver | null }));
  const ref = useCallback(
    (element: HTMLParagraphElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!element) return;
      const read = () => setCut((held) => (element.classList.contains("line-clamp-[8]") ? element.scrollHeight > element.clientHeight + 1 : held));
      read();
      observer.current = new ResizeObserver(read);
      observer.current.observe(element);
    },
    [observer]
  );
  return (
    <>
      <p id={id} ref={ref} data-rules-text className={cn("max-w-[72ch] whitespace-pre-line break-words text-[13px] leading-5 [overflow-wrap:anywhere]", !open && "line-clamp-[8]")}>
        {children}
      </p>
      {cut && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          data-capture-hide
          onClick={() => setOpen((value) => !value)}
          className="focus-ring mt-2 inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 max-[760px]:h-11"
        >
          {open ? "Read less" : "Read all"}
        </button>
      )}
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[132px_minmax(0,1fr)] gap-x-3 border-t border-border-subtle py-2 first:border-t-0 first:pt-0 max-[760px]:grid-cols-1">
      <dt className="text-[12px] leading-5 text-text-secondary">{label}</dt>
      <dd className="min-w-0 break-words text-[13px] leading-5">{children}</dd>
    </div>
  );
}

/** The rules text, or what stands for it when the market has no template or its template could not be filled. */
function RulesText({ rules }: { rules: Hip4MarketRules }) {
  if (rules.text !== null) return <Folded>{rules.text}</Folded>;
  const values = writtenValues(rules);
  const why =
    rules.textReason === HIP4_MARKET_REASON.noTemplate
      ? "This market has no template: its rules are its values, as written."
      : "The rules of its template could not be filled. Its values, as written:";
  if (values === null) {
    return (
      <>
        <p className="mb-2 text-[13px] leading-5 text-text-secondary">{why}</p>
        {rules.raw !== "" && <Folded>{rules.raw}</Folded>}
      </>
    );
  }
  return (
    <>
      <p className="mb-2 text-[13px] leading-5 text-text-secondary">{why}</p>
      <dl>
        {values.map((entry) => (
          <Fact key={entry.label} label={entry.label}>
            <span className="mono">{entry.value}</span>
          </Fact>
        ))}
      </dl>
    </>
  );
}

/**
 * The rules of the market: the text of its template filled in, written by a third party and shown as plain text, and
 * beside it the template, the dates the rules write, the fee scale and the deployer's address.
 */
export function RulesPanel({ read }: { read: ReadState<Hip4MarketPage> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const rules = read.data?.rules.data ?? null;
  const head = read.data?.head.data ?? null;
  const deployer = head?.deployer ?? null;

  return (
    <Panel
      id="hip4-market-rules"
      title="Rules"
      suffix={deployer?.name === "protocol" ? "of the protocol's market" : "as the deployer wrote them"}
      capture={{ filename: "hip4-market-rules", claim: head ? `${marketNumber(head)} · its rules, as written.` : undefined }}
      legend={<Legend items={[{ label: "Third-party text, shown as written" }, { label: "The fee scale's meaning is not documented" }]} />}
      skeletonSize={6}
      reserveHeight={240}
      {...state}
    >
      {rules && (
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start gap-x-8 gap-y-4 max-[1180px]:grid-cols-1">
          <div className="min-w-0">
            <RulesText rules={rules} />
          </div>
          <dl data-rules-facts className="min-w-0">
            <Fact label="Template">{rules.template ? <span title={rules.template.id}>{rules.template.label}</span> : "None"}</Fact>
            {rules.templatesReadAt != null && (
              <Fact label="Template read">
                <span className="mono">{fullDate(rules.templatesReadAt)}</span>
              </Fact>
            )}
            {rules.times.map((time) => (
              <Fact key={time.key} label={time.label}>
                <span className="mono" title={time.key}>
                  {fullDate(time.at)}
                </span>
              </Fact>
            ))}
            <Fact label="Fee scale">
              {rules.feeScale === null ? (
                <>
                  <NoData reason={WHY.feeScale.reason} />
                  {` ${WHY.feeScale.words}`}
                </>
              ) : (
                <span className="mono">{rules.feeScale}</span>
              )}
            </Fact>
            {deployer && (
              <Fact label="Deployer address">
                {deployer.address !== null ? <DeployerAddress row={{ address: deployer.address, inRegistry: true }} /> : deployer.name === "protocol" ? "The protocol has none" : "Not in the registry"}
              </Fact>
            )}
          </dl>
        </div>
      )}
    </Panel>
  );
}
