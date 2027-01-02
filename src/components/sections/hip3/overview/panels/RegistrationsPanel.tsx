"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3Overview, Hip3RegistrationLatest, Hip3Registrations } from "@/services/hip3";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { marketText } from "../../../perpetuals/shared/labels";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { hip3Door } from "../../shared/doors";
import { dateText, instantText } from "../../shared/labels";
import type { Hip3Read } from "../read";

const pick = (answer: Hip3Overview) => answer.registrations;
const EXPECTED = ["liquidterminal"] as const;
const isEmpty = (data: Hip3Registrations) => data.latest.length === 0;

/** The latest successful registrations of a market on a HIP-3 DEX: when, which market, who signed it. */
export function RegistrationsPanel({ read }: { read: Hip3Read }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.registrations.data ?? null;
  const rows = useMemo(() => data?.latest ?? [], [data]);
  const last = rows[0];
  const columns = useMemo<DataTableColumn<Hip3RegistrationLatest>[]>(
    () => [
      { id: "date", header: "Date", width: "minmax(92px,auto)", cell: (row) => dateText(row.time) },
      { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.market} /> },
      { id: "by", header: "Signed by", width: "minmax(150px,auto)", cell: (row) => <Wallet address={row.user} /> },
    ],
    []
  );
  const tip = (row: Hip3RegistrationLatest) => (
    <>
      <TipTitle>{marketText(row.market)}</TipTitle>
      <TipLine>
        <TipFigure label="Registered" value={instantText(row.time)} />
      </TipLine>
    </>
  );

  return (
    <Panel
      id="hip3-registrations"
      title="Latest registrations"
      suffix="markets"
      figures={
        data && (
          <Figures>
            <Figure label="Last 30 days" value={formatCount(data.counts.registered30d)} sub="registered" />
            <Figure label="Failed attempts" size="sm" value={formatCount(data.counts.failed30d)} sub="last 30 days" />
            {last && <Figure label="Last registered" size="sm" value={dateText(last.time)} sub={marketText(last.market)} />}
          </Figures>
        )
      }
      legend={data && data.counts.firstAt !== null ? <Legend items={[{ label: `Since ${dateText(data.counts.firstAt)}: ${formatCount(data.counts.registered)} registered, ${formatCount(data.counts.failed)} failed` }]} /> : undefined}
      door={hip3Door("Auctions")}
      capture={{ filename: "hip3-registrations", claim: data && last ? `${formatCount(data.counts.registered30d)} ${data.counts.registered30d === 1 ? "market was" : "markets were"} registered in the last 30 days and ${formatCount(data.counts.failed30d)} ${data.counts.failed30d === 1 ? "attempt" : "attempts"} failed; the last registration was ${marketText(last.market)} on ${dateText(last.time)}.` : undefined }}
      emptyLabel="No registration on record"
      skeletonSize={4}
      reserveHeight={180}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.hash}
          title="Latest registrations"
          description="The latest markets registered on a HIP-3 DEX."
          card={(row) => <PhoneCard head={<MarketName id={row.market} />} values={[<CardValue key="d" label="Date" value={dateText(row.time)} />, <CardValue key="w" label="Signed by" value={<Wallet address={row.user} />} words />]} />}
        />
      ) : (
        <DataTable caption="The latest registered HIP-3 markets" columns={columns} rows={rows} rowId={(row) => row.hash} rowHeight={32} rowTip={tip} captureRows={6} emptyLabel="No registration" />
      )}
    </Panel>
  );
}
