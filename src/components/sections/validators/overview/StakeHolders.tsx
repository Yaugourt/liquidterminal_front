"use client";

import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import type { Concentration, LargestRow } from "@/services/validators";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { Name } from "../shared/bits";
import { countText, hypeText, pctText, plural } from "../shared/format";
import { INK, Swatch, type InkId } from "../shared/ink";
import { stakeHolders, type Holders } from "./charts-model";

export const GROUP_INK: InkId = "violet";
export const SINGLE_INK: InkId = "blue";
const REST_INK: InkId = "grey";

/** The whole active stake on one bar: one block for each of the largest validators, then everyone else. */
function Strip({ of, group, others }: { of: Holders; group: string | null; others: number | null }) {
  const keys = [
    ...(group && of.grouped.validators > 0 ? [{ ink: GROUP_INK, label: `${group}, ${plural(of.grouped.validators, "validator")}`, share: of.grouped.share }] : []),
    { ink: SINGLE_INK, label: group && of.grouped.validators > 0 ? `${countText(of.single.validators)} others of the ${countText(of.rows.length)} largest` : `The ${countText(of.rows.length)} largest`, share: of.single.share },
    { ink: REST_INK, label: others === null ? "Every other active validator" : `The other ${countText(others)} active`, share: of.restShare },
  ];
  return (
    <>
      <span aria-hidden className="flex h-3 gap-0.5">
        {of.rows.map(({ row, grouped }) => (
          <i key={row.validator.address} style={{ flexGrow: row.share }} className={`block min-w-px basis-0 ${INK[grouped ? GROUP_INK : SINGLE_INK].bg}`} />
        ))}
        {of.restShare > 0 && <i style={{ flexGrow: of.restShare }} className={`block min-w-px basis-0 ${INK[REST_INK].bg}`} />}
      </span>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[12px] leading-4 text-text-secondary">
        {keys.map((key) => (
          <li key={key.label} className="flex items-center gap-1.5">
            <Swatch ink={key.ink} />
            <span>{key.label}</span>
            <b className="mono font-medium text-text-primary">{pctText(key.share)}</b>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The largest validators as bars from zero, largest first, the rows sharing the height given. */
function Ranked({ of, height }: { of: Holders; height: number }) {
  const rows = [...of.rows].sort((a, b) => b.row.share - a.row.share);
  const most = rows[0]?.row.share ?? 0;
  return (
    <ul data-chart="validators-holders" style={{ minHeight: height }} className="grid auto-rows-fr grid-cols-[fit-content(44%)_minmax(0,1fr)_max-content_max-content] gap-x-3 text-[13px] leading-[18px] max-[760px]:grid-cols-[fit-content(46%)_minmax(0,1fr)_max-content]">
      {rows.map(({ row, grouped }) => (
        <li key={row.validator.address} className="col-span-full grid min-h-8 grid-cols-subgrid items-center border-t border-border-subtle py-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className="mono w-5 shrink-0 text-right text-[12px] text-text-secondary">{row.rank}</span>
            <Name of={row.validator} wrap />
          </span>
          <span aria-hidden className="block">
            <i style={{ width: `${most > 0 ? (row.share / most) * 100 : 0}%` }} className={`block h-3 min-w-0.5 ${INK[grouped ? GROUP_INK : SINGLE_INK].bg}`} />
          </span>
          <span className="mono text-right text-text-secondary max-[760px]:hidden">{`${hypeText(row.hype)} HYPE`}</span>
          <span className="mono text-right">{pctText(row.share)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Who holds the active stake: the bar of the whole in every view that has charts, and in Charts, where the table is away,
 * the largest validators ranked under it. The validators of one name have a colour of their own.
 */
export function StakeHolders({ rows, concentration }: { rows: readonly LargestRow[]; concentration: Concentration | null }) {
  const view = usePanelView();
  const phone = useIsPhone();
  const groups = concentration?.groups ?? [];
  const of = stakeHolders(rows, groups);
  // Every active validator is in a name group or outside them.
  const others = concentration ? groups.reduce((sum, group) => sum + group.validators, concentration.outsideGroups.validators) - rows.length : null;
  return (
    <div className={view === "charts" ? "flex min-h-0 flex-1 flex-col gap-4" : "mb-4"}>
      <div>
        <Strip of={of} group={groups.map((group) => group.label).join(" and ") || null} others={others} />
      </div>
      {view === "charts" && (
        <div className="flex min-h-0 flex-1 flex-col">
          {phone ? <Ranked of={of} height={0} /> : <ChartFill height={340}>{(height) => <Ranked of={of} height={height} />}</ChartFill>}
        </div>
      )}
    </div>
  );
}
