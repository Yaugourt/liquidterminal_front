"use client";

import Link from "next/link";
import { PanelStack } from "@/components/socle/PanelRow";
import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useOneValidator, useValidatorSet, type ValidatorDetails } from "@/services/validators";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { ENOUGH_DAYS } from "../shared/days";
import { besidesOwn, stakersFill } from "../shared/first-fill";
import { countText, hypeText, hypeWords, pctText, plural } from "../shared/format";
import { WITHHELD } from "../shared/labels";
import { daysSource, MIXED_SOURCE, panelOf } from "../shared/panel";
import { ValidatorsHeader, ValidatorsShell, type PanelEntry, type PanelRowEntry } from "../shared/ValidatorsShell";
import { VALIDATOR_FAQ } from "./faq";
import { isSplit, origin } from "./charts-model";
import { AboutPanel, DelegatorsPanel, EventsPanel, GlancePanel, GroupPanel, HistoryPanel, OwnPanel, StandingPanel } from "./panels";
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
  // The register of the Set tab places this validator among the others: same read, same interval as that tab.
  const setRead = useReadState(useValidatorSet());
  const view = usePanelView();
  if (hook.data?.kind === "unknown") return <NoValidator address={address} />;

  const d = details;
  const identity = d?.identity.data ?? null;
  const glance = d?.glance.data ?? null;
  const own = d?.own.data ?? null;
  const delegators = d?.delegators.data ?? null;
  const events = d?.events.data ?? null;
  const history = d?.history.data ?? null;
  const set = setRead.data;
  const fill = stakersFill(d?.delegators, ["delegators", "events"]);
  const validatorAddress = identity?.validator.address ?? null;
  const short = history !== null && history.points.length < ENOUGH_DAYS;
  const drawsOrigin = delegators !== null && glance !== null && validatorAddress !== null && isSplit(origin(delegators, own, glance.hype, validatorAddress));
  // The words of a validator whose name is withheld are withheld too: the panel is left out, and its neighbour takes the width.
  const withheld = d?.about.reasons.includes(WITHHELD) ?? false;
  const ownEntry: PanelEntry = { block: "own", kind: "table", size: "medium", title: "Own stake", summary: own ? hypeWords(own.hype) : WAIT, node: <OwnPanel {...panelOf(read, d?.own)} /> };
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "At a glance", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance, glance?.change ? MIXED_SOURCE : undefined)} status={identity?.status ?? null} /> }] },
    withheld
      ? { variant: "full", panels: [ownEntry] }
      : { variant: "halves", panels: [ownEntry, { block: "about", kind: "table", size: "medium", title: "About", summary: "Written by the validator", node: <AboutPanel {...panelOf(read, d?.about)} /> }] },
    { variant: "full", panels: [{ block: "set", key: "standing", kind: "mixed", size: "wide", title: "Where it stands", summary: glance ? `Rank ${countText(glance.rank)} of ${countText(glance.registered)} by stake` : WAIT, node: <StandingPanel {...panelOf(setRead, besidesOwn(set?.table))} address={validatorAddress} lastActiveRank={glance?.againstLastActive?.rank ?? null} /> }] },
    { variant: "full", panels: [{ block: "delegators", kind: delegators !== null && !drawsOrigin ? "table" : "mixed", size: "wide", isLine: delegators?.rows.length === 0 && !drawsOrigin, title: "Who is behind its stake?", summary: delegators ? `${countText(delegators.rows.length)} addresses, ${hypeText(delegators.hype)} HYPE` : WAIT, node: <DelegatorsPanel {...panelOf(read, d?.delegators)} own={own} stake={glance?.hype ?? null} address={validatorAddress} /> }] },
    { variant: "full", panels: [{ block: "events", kind: events?.total === 0 ? "table" : "mixed", size: "wide", isLine: events?.total === 0, title: "Delegation events", summary: events ? `${plural(events.total, "event")} over 30 days` : WAIT, node: <EventsPanel {...panelOf(read, d?.events)} address={validatorAddress} /> }] },
    { variant: "full", panels: [{ block: "set", key: "group", kind: "mixed", size: "wide", title: "Against the active group", summary: glance ? `Commission ${pctText(glance.commission)}` : WAIT, node: <GroupPanel {...panelOf(setRead, besidesOwn(set?.table))} address={validatorAddress} /> }] },
    { variant: "full", panels: [{ block: "history", kind: "mixed", size: "wide", isLine: short && view === "charts", title: "Its stake by day", summary: glance ? `${hypeText(glance.hype)}, ${pctText(glance.share) || "outside the active group"}` : WAIT, node: <HistoryPanel {...panelOf(read, d?.history, daysSource(history?.points.filter((point) => point.status === null).length))} /> }] },
  ];
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.set} subject="This validator" lead={<><ValidatorLead identity={identity} />{fill.lead}</>} silent={fill.silent} rows={rows} faq={VALIDATOR_FAQ} report={(data) => <ValidatorReport data={data} set={set} onRetry={read.refetch} />} />;
}

/** The page of one validator, by its address or its signer's, Screen and Report from one read. */
export function ValidatorPage({ address, initialView, initialShow }: { address: string; initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content key={address} address={address} />
    </ViewModeProvider>
  );
}
