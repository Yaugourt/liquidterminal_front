"use client";

import {
  Hip4ChapterShell,
  Hip4GlassPanel,
  Hip4SectionTitle,
} from "@/components/hip4/Hip4ChapterShell";
import { Hip4PageHeader } from "@/components/hip4/Hip4PageHeader";
import { Badge } from "@/components/ui/badge";
import { HIP4_CONFIG } from "@/lib/hip4/config";
import { TypedDataTable, type Column } from "@/components/common";

interface EventParam {
  param: string;
  type: string;
  indexed: string;
  pos: string;
}

const PARAM_COLUMNS: Column<EventParam>[] = [
  { key: "param", header: "Parameter", type: "code", accessor: "param" },
  { key: "type", header: "Type", type: "code", accessor: "type" },
  { key: "indexed", header: "Indexed", accessor: "indexed" },
  { key: "pos", header: "Position", accessor: "pos" },
];

function ParamTable({ rows }: { rows: EventParam[] }) {
  return (
    <TypedDataTable<EventParam>
      data={rows}
      columns={PARAM_COLUMNS}
      getRowKey={(r) => r.param}
      density="compact"
    />
  );
}

export function Hip4EventsChapter() {
  return (
    <Hip4ChapterShell>
      <Hip4PageHeader />

      <Hip4GlassPanel>
        <p className="mb-4 text-[12px]/[1.4] text-text-secondary leading-relaxed">
          <strong className="text-brand">V1</strong> on{" "}
          <code className="text-[12px]">{HIP4_CONFIG.contracts.v1.address}</code>.{" "}
          <strong className="text-success">V2</strong> renames{" "}
          <code>DepositReceived</code> → <code>Deposit</code> (new topic0) and adds{" "}
          <code>FeesWithdrawn</code>. <code>Claimed</code> signature types align; layout may differ.
        </p>
      </Hip4GlassPanel>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Hip4SectionTitle className="!mb-0">V1 — DepositReceived</Hip4SectionTitle>
          <Badge className="bg-success/15 text-success">topic0 on-chain</Badge>
        </div>
        <p className="font-mono text-[12px] text-brand">
          DepositReceived(uint256 indexed contestId, uint256 indexed sideId, address depositor, uint256
          amount)
        </p>
        <p className="font-mono text-[12px] text-text-secondary break-all">
          topic0: 0xb3e6929bbc654f9c87cd601fc5a62d03406b85acbbb509c57e54ecf298eb8c41
        </p>
        <ParamTable
          rows={[
            { param: "contestId", type: "uint256", indexed: "yes — topic[1]", pos: "topic[1]" },
            { param: "sideId", type: "uint256", indexed: "yes — topic[2]", pos: "topic[2]" },
            { param: "depositor", type: "address", indexed: "no", pos: "data[0:32]" },
            { param: "amount", type: "uint256", indexed: "no", pos: "data[32:64]" },
          ]}
        />
      </section>

      <Hip4GlassPanel>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Hip4SectionTitle className="!mb-0">V2 — Deposit</Hip4SectionTitle>
          <Badge variant="outline">new topic0</Badge>
        </div>
        <p className="mb-3 text-[12px]/[1.4] text-text-secondary">
          Includes <code>deadline</code> in signature; see shipped ABI JSON for exact topic0.
        </p>
      </Hip4GlassPanel>
    </Hip4ChapterShell>
  );
}
