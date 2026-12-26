"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotOverview, SpotTokenRow } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { capColumnShown } from "../../shared/cap-column";
import { Missing } from "../../shared/cells";
import { spotDoor } from "../../shared/doors";
import { capReason, shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { TokenName } from "../../shared/TokenName";
import type { SpotRead } from "../read";

const pick = (answer: SpotOverview) => answer.tokens;
const EXPECTED = ["hyperliquid"] as const;

const NO_SHARE = "There is no volume to take a share of";
const share = (value: number | null) => (value === null ? <NoData reason={NO_SHARE} /> : shareText(value));

function capCell(row: SpotTokenRow) {
  const reason = capReason(row.marketCap);
  if (row.marketCap.usd !== null) return formatUsdFigure(row.marketCap.usd);
  return reason ? <Missing word={reason.short} reason={reason.long} /> : <NoData reason="The market cap is not computed" />;
}

/** Ten rows 2 px taller than the kit's: the panel ends with the two beside it, whose rows hold two lines. An image keeps the row of the kit. */
const EVEN_ROWS = "[&_[role=cell]]:!h-10 [[data-capture-frame]_&_[role=cell]]:!h-[var(--rh)]";

/**
 * The tokens with the most volume over all their pairs. A market cap is shown only when it is verified; while fewer than
 * half of the rows have one, the column is folded and one line says why, token by token, in its tip and to a screen
 * reader. When the column is drawn, a cell without a cap carries its short reason, and the name no longer carries the
 * same mark: a reason is written once per row.
 */
export function TokensPanel({ read }: { read: SpotRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.tokens ?? null;
  const data = block?.data ?? null;
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const withCap = capColumnShown(rows.map((row) => row.marketCap.usd));
  const max = Math.max(0, ...rows.map((row) => row.volume24h));
  const note = block ? blockNote(block) : null;

  const columns = useMemo(() => {
    const list: Array<FitColumn<SpotTokenRow> | false> = [
      { id: "token", header: "Token", width: track(132), need: 132, fold: 0, cell: (row) => <TokenName row={row} capColumn={withCap} /> },
      {
        id: "volume",
        header: "Volume, 24h",
        width: track(132, true),
        need: 132,
        fold: 0,
        numeric: true,
        cell: (row) => (
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <span className="min-w-0 flex-1">{row.volume24h > 0 && <BarCell segments={[{ value: row.volume24h, tone: "hip3" }]} max={max} />}</span>
            <span className="mono w-[60px] shrink-0 text-right">{formatUsdFigure(row.volume24h)}</span>
          </span>
        ),
      },
      { id: "share", header: "Share", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => share(row.share) },
      { id: "cumulative", header: "Cumulative", width: track(80), need: 80, fold: 1, numeric: true, cell: (row) => share(row.cumulativeShare) },
      withCap && { id: "cap", header: "Market cap", width: track(124), need: 124, fold: 0, numeric: true, cell: capCell },
    ];
    return fitColumns(list.filter((column): column is FitColumn<SpotTokenRow> => column !== false), phone ? 0 : boxWidth);
  }, [max, withCap, phone, boxWidth]);

  const tip = (row: SpotTokenRow) => {
    const reason = capReason(row.marketCap);
    return (
      <>
        <TipTitle>{row.token.name}</TipTitle>
        <TipLine>
          <TipFigure label="Volume, 24h" value={formatUsdFigure(row.volume24h)} />
          {row.cumulativeShare !== null && <TipFigure label="Cumulative share" value={pctText(row.cumulativeShare)} />}
          {row.marketCap.usd !== null && <TipFigure label="Market cap" value={formatUsdFigure(row.marketCap.usd)} />}
        </TipLine>
        {reason && <TipLine>{`No market cap: ${reason.long}`}</TipLine>}
      </>
    );
  };

  const reasons = rows.flatMap((row) => {
    const reason = capReason(row.marketCap);
    return reason ? [`${row.token.name}: ${reason.long}`] : [];
  });
  const capUnread = rows.every((row) => row.marketCap.reason === "details_unread");
  const capLine = data && !withCap && rows.length > 0 ? (capUnread ? "Market caps not read yet" : `Market cap verified for ${formatCount(data.verifiedCaps)} of ${formatCount(rows.length)}`) : null;
  const first = rows[0];
  const claim = first && first.share !== null ? `${first.token.name} carries ${pctText(first.share)} of the spot volume in 24 hours.` : undefined;
  const legend = [
    { label: "All the pairs of a token summed" },
    ...(withCap ? [{ label: "Cap: circulating supply x price" }] : []),
    ...(data && data.holdersReadAt !== null && data.verifiedCaps > 0 ? [{ label: `Holders read from ${formatReadTime(data.holdersReadAt, "stamp")}`, captureHide: true }] : []),
    ...(note ? [{ label: note }] : []),
  ];

  return (
    <Panel
      id="spot-tokens"
      title="Volume by token"
      suffix={data ? `top ${formatCount(rows.length)}, 24h` : "24h"}
      capture={{ filename: "spot-volume-by-token", claim }}
      figures={
        data && (
          <Figures>
            <Figure label={`Top ${formatCount(rows.length)} share`} value={share(data.share)} sub="of spot volume" />
            <Figure label={`Top ${formatCount(rows.length)} volume`} size="sm" value={formatUsdFigure(data.volume24h)} sub="in 24h" />
          </Figures>
        )
      }
      legend={<Legend items={legend} className="!whitespace-normal" />}
      door={spotDoor("Tokens")}
      skeletonSize={10}
      reserveHeight={420}
      emptyLabel="No token traded"
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => String(row.token.index)}
          title="Volume by token"
          description="The tokens with the most volume over all their pairs in 24 hours."
          card={(row) => (
            <PhoneCard
              head={<TokenName row={row} capColumn={withCap} />}
              values={[
                <CardValue key="v" label="Volume, 24h" value={formatUsdFigure(row.volume24h)} />,
                <CardValue key="s" label="Share" value={share(row.share)} />,
                withCap ? <CardValue key="m" label="Market cap" value={capCell(row)} /> : <CardValue key="c" label="Cumulative" value={share(row.cumulativeShare)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <div className={EVEN_ROWS}>
            <DataTable caption="The tokens with the most spot volume in 24 hours" columns={columns} rows={rows} rowId={(row) => String(row.token.index)} rowHeight={38} rowTip={tip} captureRows={10} emptyLabel="No token traded" />
          </div>
        </div>
      )}
      {capLine && (
        <p data-cap-line title={reasons.join("\n")} tabIndex={0} className="focus-ring mt-3 w-fit cursor-help rounded-[2px] text-[12px] leading-4 text-text-secondary underline decoration-dotted underline-offset-4">
          {capLine}
          <span className="sr-only">{`. No cap for: ${reasons.join(". ")}.`}</span>
        </p>
      )}
    </Panel>
  );
}
