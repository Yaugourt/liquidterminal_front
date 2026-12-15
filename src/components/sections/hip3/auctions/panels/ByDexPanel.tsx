"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3AuctionWindow, Hip3Auctions } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dexPath } from "../../dex/model";
import { hip3Door } from "../../shared/doors";
import { pctText } from "../../shared/labels";
import { AUCTION_WINDOWS, windowWords } from "../labels";
import type { Hip3AuctionsRead } from "../read";
import { WindowSwitch } from "../WindowSwitch";

const pick = (answer: Hip3Auctions) => answer.byDex;
const EXPECTED = ["liquidterminal"] as const;
/** The rows the panel lists; the DEXs under it are counted in the legend line of the figures. */
const MAX_ROWS = 12;

/**
 * The registered markets of a window, one bar per DEX: which DEX the markets bought in the deploy auction went to. A
 * registered market whose name does not carry its DEX is counted on its own line ("No DEX named"), never given to one.
 * The window is the page's (the same one as the failed causes). Read when the window is picked, never on a timer.
 */
export function ByDexPanel({ read, window, onWindow }: { read: Hip3AuctionsRead; window: Hip3AuctionWindow; onWindow: (window: Hip3AuctionWindow) => void }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.byDex.data ?? null;
  const rows = useMemo(() => (data ? data.rows.slice(0, MAX_ROWS) : []), [data]);
  const words = AUCTION_WINDOWS.find((entry) => entry.value === window)?.label ?? window;
  const control = <WindowSwitch value={window} onChange={onWindow} />;

  if (data !== null && data.total === 0) {
    return (
      <StatusLine title="No registration" control={control}>
        {`No market was registered in ${windowWords(window)}.`}
      </StatusLine>
    );
  }
  const top = data?.rows[0] ?? null;
  const named = data ? data.rows.filter((row) => row.dex !== null).length : 0;

  return (
    <Panel
      id="hip3-auctions-by-dex"
      title="Registrations by DEX"
      suffix={words}
      control={control}
      capture={{ filename: "hip3-registrations-by-dex", claim: top && top.dex !== null && data ? `${formatCount(data.total)} markets were registered in ${windowWords(window)}; ${top.dex} holds ${formatCount(top.registered)} of them.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Registered" value={formatCount(data.total)} sub="markets" />
            <Figure label="DEXs" size="sm" value={formatCount(named)} sub="named in the registrations" />
            <Figure label="Most" size="sm" value={top ? (top.dex ?? <NoData reason="The market name does not carry its DEX" />) : <NoData reason="No market was registered" />} sub={top ? `${formatCount(top.registered)}${top.share !== null ? `, ${pctText(top.share)}` : ""}` : undefined} />
          </Figures>
        )
      }
      door={hip3Door("DEXs")}
      emptyLabel="No registration"
      skeletonSize={6}
      reserveHeight={260}
      {...state}
    >
      <RankBar
        caption={`Registered markets by DEX, ${windowWords(window)}`}
        head={["DEX", "", "Registered", "Share"]}
        rows={rows.map((row) => ({
          id: row.dex ?? "none",
          label: row.dex === null ? <span className="text-text-secondary" title="A registered market whose name does not carry its DEX">No DEX named</span> : <Link href={dexPath(row.dex)} className="focus-ring mono rounded-[2px] hover:underline hover:decoration-text-tertiary hover:underline-offset-[3px]">{row.dex}</Link>,
          segments: [{ value: row.registered, tone: "hip3" as const }],
          value: formatCount(row.registered),
          share: row.share === null ? undefined : pctText(row.share),
        }))}
      />
    </Panel>
  );
}
