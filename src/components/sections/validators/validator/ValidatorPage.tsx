"use client";

import Link from "next/link";
import { PanelStack } from "@/components/socle/PanelRow";
import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useOneValidator, type ValidatorDetails } from "@/services/validators";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { ENOUGH_DAYS } from "../shared/days";
import { countText, hypeText, hypeWords, pctText, plural } from "../shared/format";
import { WITHHELD } from "../shared/labels";
import { daysSource, MIXED_SOURCE, panelOf } from "../shared/panel";
import { ValidatorsHeader, ValidatorsShell, type PanelEntry, type PanelRowEntry } from "../shared/ValidatorsShell";
import { VALIDATOR_FAQ } from "./faq";
import { AboutPanel, DelegatorsPanel, EventsPanel, GlancePanel, HistoryPanel, OwnPanel } from "./panels";
import { ValidatorLead } from "./ValidatorLead";
import { ValidatorReport } from "./ValidatorReport";

const WAIT = "Loading";
const LOOKS_LIKE_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** An address no validator has: one line that says so and where to look. */
function NoValidator({ address }: { address: string }) {
  const search = (
    <Link href={PAGE.set} className="focus-ring rounded-[2px] font-medium text-text-primary underline decoration-text-tertiary underline-offset-[3px] hover:text-brand">
      Search the validators
    </Link>
  );
  return (
    <>
      <ValidatorsHeader href={PAGE.set} />
      <PanelStack>
        <ValidatorLead identity={null} />
        {LOOKS_LIKE_ADDRESS.test(address) ? (
          <StatusLine title="No validator at this address">
            <span className="mono text-[12px] [overflow-wrap:anywhere]">{address}</span> is neither a validator nor a signer in Hyperliquid’s register. {search}.
          </StatusLine>
        ) : (
          <StatusLine title="This is not an address">A validator is found by its address: 0x and 40 characters. {search}.</StatusLine>
        )}
      </PanelStack>
    </>
  );
}

function Content({ address }: { address: string }) {
  const hook = useOneValidator(address);
  const details = hook.data?.kind === "validator" ? hook.data.validator : null;
  const read = useReadState<ValidatorDetails>({ ...hook, data: details });
  if (hook.data?.kind === "unknown") return <NoValidator address={address} />;

  const d = details;
  const identity = d?.identity.data ?? null;
  const glance = d?.glance.data ?? null;
  const own = d?.own.data ?? null;
  const delegators = d?.delegators.data ?? null;
  const events = d?.events.data ?? null;
  const history = d?.history.data ?? null;
  // The words of a validator whose name is withheld are withheld too: the panel is left out, and its neighbour takes the width.
  const withheld = d?.about.reasons.includes(WITHHELD) ?? false;
  const ownEntry: PanelEntry = { block: "own", kind: "table", size: "medium", title: "Own stake", summary: own ? hypeWords(own.hype) : WAIT, node: <OwnPanel {...panelOf(read, d?.own)} /> };
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "At a glance", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance, glance?.change ? MIXED_SOURCE : undefined)} status={identity?.status ?? null} /> }] },
    withheld
      ? { variant: "full", panels: [ownEntry] }
      : { variant: "halves", panels: [ownEntry, { block: "about", kind: "table", size: "medium", title: "About", summary: "Written by the validator", node: <AboutPanel {...panelOf(read, d?.about)} /> }] },
    { variant: "full", panels: [{ block: "delegators", kind: "table", size: "wide", isLine: delegators?.rows.length === 0, title: "Known delegators", summary: delegators ? `${countText(delegators.rows.length)} addresses, ${hypeText(delegators.hype)} HYPE` : WAIT, node: <DelegatorsPanel {...panelOf(read, d?.delegators)} /> }] },
    { variant: "full", panels: [{ block: "events", kind: "table", size: "wide", isLine: events?.total === 0, title: "Delegation events", summary: events ? `${plural(events.total, "event")} over 30 days` : WAIT, node: <EventsPanel {...panelOf(read, d?.events)} /> }] },
    { variant: "full", panels: [{ block: "history", kind: "chart", size: "wide", isLine: history !== null && history.points.length < ENOUGH_DAYS, title: "Its stake by day", summary: glance ? `${hypeText(glance.hype)}, ${pctText(glance.share) || "outside the active group"}` : WAIT, node: <HistoryPanel {...panelOf(read, d?.history, daysSource(history?.points.filter((point) => point.status === null).length))} /> }] },
  ];
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.set} subject="This validator" lead={<ValidatorLead identity={identity} />} rows={rows} faq={VALIDATOR_FAQ} report={(data) => <ValidatorReport data={data} onRetry={read.refetch} />} />;
}

/** The page of one validator, by its address or its signer's, Screen and Report from one read. */
export function ValidatorPage({ address, initialView, initialShow }: { address: string; initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content key={address} address={address} />
    </ViewModeProvider>
  );
}
