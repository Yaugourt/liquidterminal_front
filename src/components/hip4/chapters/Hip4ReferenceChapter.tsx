"use client";

import Link from "next/link";
import {
  Hip4ChapterShell,
  Hip4DocLead,
  Hip4DocList,
  Hip4GlassPanel,
  Hip4SectionTitle,
  Hip4SubsectionTitle,
} from "@/components/hip4/Hip4ChapterShell";
import { Hip4ChapterHubHeader } from "@/components/hip4/Hip4PageHeader";
import { Hip4GoldHighlight } from "@/components/hip4/Hip4GoldHighlight";
import {
  HIP4_COIN_ID_NOTE,
  HIP4_L1_ACTIONS,
  HIP4_S3_DATASETS,
  HIP4_SYSTEM_WALLETS,
  HIP4_TESTNET_INFO_URL,
  HIP4_TESTNET_WS_URL,
  HIP4_WS_CHANNELS,
  type Hip4WsChannelRow,
  type Hip4L1ActionRow,
  type Hip4SystemWalletRow,
  type Hip4S3DatasetRow,
} from "@/lib/hip4/core-reference-data";
import { HYPERLIQUID_INFO_SPOT_DOC_URL } from "@/lib/hip4/api-info-spec";
import { TypedDataTable, type Column } from "@/components/common";

const WS_COLUMNS: Column<Hip4WsChannelRow>[] = [
  { key: "channel", header: "Channel", type: "code", accessor: "channel" },
  { key: "purpose", header: "Purpose", accessor: "purpose" },
];

const L1_COLUMNS: Column<Hip4L1ActionRow>[] = [
  { key: "type", header: "type", type: "code", accessor: "type" },
  { key: "role", header: "Role", accessor: "role" },
];

const WALLET_COLUMNS: Column<Hip4SystemWalletRow>[] = [
  {
    key: "address",
    header: "Address",
    // Testnet-only wallets: full address as text, no link to our mainnet explorer.
    type: "code",
    accessor: "address",
  },
  {
    key: "role",
    header: "Role",
    className: "min-w-[200px]",
    accessor: "role",
  },
  {
    key: "proof",
    header: "Proof",
    className: "whitespace-nowrap",
    accessor: (r) =>
      r.evidenceUrl ? (
        <Link
          href={r.evidenceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand hover:text-brand-hover transition-colors"
        >
          Tx
        </Link>
      ) : (
        "—"
      ),
  },
];

const S3_COLUMNS: Column<Hip4S3DatasetRow>[] = [
  { key: "path", header: "Path / dataset", type: "code", accessor: "path" },
  { key: "notes", header: "Notes", accessor: "notes" },
];

export function Hip4ReferenceChapter() {
  return (
    <Hip4ChapterShell>
      <Hip4ChapterHubHeader
        title="API & data — overview"
        subtitle={
          <>
            <p>
              This page is a <strong className="text-text-primary">compact map</strong>: endpoints, channels,
              L1 action names, infra. It does not duplicate full request/response payloads.
            </p>
            <p>
              For GitBook-style tables and JSON tabs, use{" "}
              <Link href="/hip4/docs/info-api" className="font-medium text-gold underline-offset-2 hover:underline">
                Info endpoint
              </Link>
              .
            </p>
          </>
        }
      />

      <Hip4GlassPanel className="border-gold/25 bg-gold/[0.05]">
        <Hip4SectionTitle className="text-gold">Start here</Hip4SectionTitle>
        <Hip4DocList className="text-sm text-text-secondary marker:text-gold">
          <li>
            <Link
              href="/hip4/docs/info-api"
              className="font-semibold text-gold underline decoration-gold/50 underline-offset-2 hover:decoration-gold"
            >
              Info endpoint (GitBook-style)
            </Link>{" "}
            — <Hip4GoldHighlight>outcomeMeta</Hip4GoldHighlight>,{" "}
            <Hip4GoldHighlight>candleSnapshot</Hip4GoldHighlight>,{" "}
            <Hip4GoldHighlight>userFees</Hip4GoldHighlight>,{" "}
            <Hip4GoldHighlight>userFillsByTime</Hip4GoldHighlight>, WS examples, outcome types, coin
            mapping.
          </li>
          <li>
            <Link
              href="/hip4/docs/fees"
              className="font-semibold text-gold underline decoration-gold/50 underline-offset-2 hover:decoration-gold"
            >
              Trading fees (L1)
            </Link>{" "}
            — proof chain: <Hip4GoldHighlight>SetOutcomeFeeScale</Hip4GoldHighlight>, spot rails,
            normalized fills vs <code className="font-mono text-[12px]">userSpotCrossRate</code>.
          </li>
          <li>
            Official layout reference:{" "}
            <Link
              href={HYPERLIQUID_INFO_SPOT_DOC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand underline hover:text-gold"
            >
              Hyperliquid Spot — Info endpoint
            </Link>
            .
          </li>
        </Hip4DocList>
      </Hip4GlassPanel>

      <Hip4GlassPanel>
        <Hip4SectionTitle>Base URLs</Hip4SectionTitle>
        <Hip4SubsectionTitle>Mainnet</Hip4SubsectionTitle>
        <ul className="space-y-3 text-[12px]/[1.4]">
          <li>
            <span className="block text-text-tertiary">REST</span>
            <code className="mt-0.5 block font-mono text-brand">{HIP4_TESTNET_INFO_URL}</code>
          </li>
          <li>
            <span className="block text-text-tertiary">WebSocket</span>
            <code className="mt-0.5 block font-mono text-brand">{HIP4_TESTNET_WS_URL}</code>
          </li>
        </ul>
      </Hip4GlassPanel>

      <Hip4GlassPanel>
        <Hip4SectionTitle>Coin IDs</Hip4SectionTitle>
        <Hip4DocLead className="text-[12px]/[1.4]">
          <Hip4GoldHighlight>Critical</Hip4GoldHighlight> for <code className="font-mono text-[12px]">candleSnapshot</code>{" "}
          and book subscriptions:
        </Hip4DocLead>
        <p className="text-[12px]/[1.4] leading-relaxed text-text-secondary">{HIP4_COIN_ID_NOTE}</p>
      </Hip4GlassPanel>

      <section className="space-y-3">
        <Hip4SectionTitle className="!mb-0">WebSocket channels (summary)</Hip4SectionTitle>
        <Hip4DocLead className="text-[12px]/[1.4]">
          Channels we used for live HIP-4 book and mark research. Detail and subscribe examples on{" "}
          <Link href="/hip4/docs/info-api#hip4-ws-block" className="text-brand hover:underline">
            Info endpoint
          </Link>
          .
        </Hip4DocLead>
        <TypedDataTable<Hip4WsChannelRow>
          data={HIP4_WS_CHANNELS}
          columns={WS_COLUMNS}
          getRowKey={(r) => r.channel}
          density="compact"
        />
      </section>

      <section className="space-y-3">
        <Hip4SectionTitle className="!mb-0">L1 action types</Hip4SectionTitle>
        <Hip4DocLead className="text-[12px]/[1.4]">
          High-level <code className="font-mono text-[12px]">type</code> strings seen in explorer /
          research. Full JSON payloads:{" "}
          <code className="font-mono text-[12px] text-text-tertiary">HIP4-research-complete.md</code>.
        </Hip4DocLead>
        <TypedDataTable<Hip4L1ActionRow>
          data={HIP4_L1_ACTIONS}
          columns={L1_COLUMNS}
          getRowKey={(r) => r.type}
          density="compact"
        />
        <p className="text-[12px]/[1.4] text-text-tertiary">
          Examples for <Hip4GoldHighlight>registerTokensAndStandaloneOutcome</Hip4GoldHighlight> and{" "}
          <Hip4GoldHighlight>VoteGlobalAction</Hip4GoldHighlight> in the markdown file above.
        </p>
      </section>

      <section id="system-wallets" className="scroll-mt-28 space-y-3">
        <Hip4SectionTitle className="!mb-0">System wallets</Hip4SectionTitle>
        <Hip4DocLead className="text-[12px]/[1.4]">
          Eight linked Core addresses traced as one cluster; two roles mapped (HIP-4 operator + oracle),
          six unmapped. Testnet only — mainnet distribution unknown. None overlap the HyperEVM
          parimutuel deployer — see{" "}
          <Link href="/hip4/docs/core" className="text-brand hover:underline">
            HyperCore (L1)
          </Link>
          .
        </Hip4DocLead>
        <TypedDataTable<Hip4SystemWalletRow>
          data={HIP4_SYSTEM_WALLETS}
          columns={WALLET_COLUMNS}
          getRowKey={(r) => r.address}
          density="compact"
        />
      </section>

      <section className="space-y-3">
        <Hip4SectionTitle className="!mb-0">S3</Hip4SectionTitle>
        <Hip4DocLead className="text-[12px]/[1.4]">
          Datasets and paths referenced in research (fills, EVM blocks). Requester pays where noted.
        </Hip4DocLead>
        <TypedDataTable<Hip4S3DatasetRow>
          data={HIP4_S3_DATASETS}
          columns={S3_COLUMNS}
          getRowKey={(r) => r.path}
          density="compact"
        />
      </section>
    </Hip4ChapterShell>
  );
}
