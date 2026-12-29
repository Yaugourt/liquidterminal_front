import {
  Hip4ChapterShell,
  Hip4DocLead,
  Hip4DocList,
  Hip4GlassPanel,
  Hip4SectionTitle,
  Hip4SubsectionTitle,
} from "@/components/hip4/Hip4ChapterShell";
import {
  Hip4PageHeader,
  Hip4SectionCardLink,
} from "@/components/hip4/Hip4PageHeader";
import { Hip4Callout } from "@/components/hip4/Hip4Callout";
import Link from "next/link";

export function Hip4HomeChapter() {
  return (
    <Hip4ChapterShell>
      <Hip4PageHeader variant="hub" />

      <div className="flex flex-col gap-3">
        <Hip4Callout variant="danger" title="Unofficial documentation">
          <p>
            Hyperliquid has published no HIP-4 spec; this site is reverse-engineered from bytecode,
            txs, and HyperCore API — not official content.
          </p>
        </Hip4Callout>
        <Hip4Callout variant="emphasis" title="Testnet & two tracks">
          <ul className="list-none space-y-2 pl-0">
            <li className="flex gap-2">
              <span className="text-gold" aria-hidden>
                ·
              </span>
              <span>
                <strong className="text-text-primary">Testnet only.</strong> Chain <strong>998</strong> for
                HyperEVM examples — mainnet addresses are not validated here.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-gold" aria-hidden>
                ·
              </span>
              <span>
                <strong className="text-text-primary">HyperCore L1</strong> = confirmed prediction flow.{" "}
                <strong className="text-text-primary">HyperEVM</strong> (V1/V2) = separate third-party
                parimutuel docs — see sidebar labels.
              </span>
            </li>
          </ul>
        </Hip4Callout>
      </div>

      <Hip4GlassPanel>
        <Hip4SectionTitle>Research & HyperCore</Hip4SectionTitle>
        <Hip4DocLead className="mb-3">
          Narrative, native lifecycle, API shapes, and market context — start with any item below.
        </Hip4DocLead>
        <Hip4SubsectionTitle>What to open first</Hip4SubsectionTitle>
        <Hip4DocList className="mb-4">
          <li>
            <strong className="text-text-primary">Timeline</strong> — how the research unfolded (X
            archive).
          </li>
          <li>
            <strong className="text-text-primary">HyperCore (L1)</strong> — architecture, lifecycle, pair
            minting.
          </li>
          <li>
            <strong className="text-text-primary">Trading fees (L1)</strong> — spot-like fees,{" "}
            <code className="font-mono text-[12px]">SetOutcomeFeeScale</code>, fill normalization.
          </li>
          <li>
            <strong className="text-gold">Info endpoint</strong> — full{" "}
            <code className="font-mono text-[12px]">POST /info</code> + WS blocks (GitBook-style).
          </li>
          <li>
            <strong className="text-text-primary">API & data</strong> — one-page tables (URLs, wallets,
            S3).
          </li>
          <li>
            <strong className="text-text-primary">Industry compare</strong> — HIP-4 vs Polymarket vs
            Kalshi.
          </li>
        </Hip4DocList>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Hip4SectionCardLink
            href="/hip4/docs/research"
            title="Timeline"
            description="3-day sprint + X archive (10 posts)"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/core"
            title="HyperCore (L1)"
            description="Architecture, lifecycle, pair minting, open questions"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/fees"
            title="Trading fees (L1)"
            description="Spot-like testnet evidence, userFees, feeToken normalization"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/info-api"
            title="Info endpoint"
            description="POST /info + WS — same layout as official Spot docs"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/reference"
            title="API & data (overview)"
            description="URLs, channels, L1 actions, wallets, S3 — quick tables"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/compare"
            title="Industry compare"
            description="HIP-4 vs Polymarket vs Kalshi"
          />
        </div>
      </Hip4GlassPanel>

      <Hip4GlassPanel>
        <Hip4SectionTitle>L1 ↔ HyperEVM</Hip4SectionTitle>
        <Hip4DocLead className="mb-4 text-[12px]/[1.4]">
          How HyperCore and the embedded EVM relate:{" "}
          <code className="font-mono text-[12px] text-brand">EvmRawTx</code>, bridge
          mechanics, precompiles.
        </Hip4DocLead>
        <Hip4SectionCardLink
          href="/hip4/docs/bridge"
          title="Bridge L1↔EVM"
          description="Architecture, CoreWriter, precompiles, asset indices"
        />
      </Hip4GlassPanel>

      <Hip4GlassPanel>
        <Hip4SectionTitle>Third-party EVM (unconfirmed)</Hip4SectionTitle>
        <Hip4DocLead className="mb-3 text-[12px]/[1.4]">
          <strong className="text-text-primary">V1</strong> from bytecode · <strong className="text-text-primary">V2</strong>{" "}
          aligned with Solidity in repo. Not the official L1 settlement path.
        </Hip4DocLead>
        <Hip4SubsectionTitle>Contract & mechanics</Hip4SubsectionTitle>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Hip4SectionCardLink
            href="/hip4/docs/overview"
            title="EVM overview"
            description="Addresses, owner, fees, access control"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/abi"
            title="Full ABI"
            description="V1 vs V2 table, tabs, JSON"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/events"
            title="Events"
            description="topic0, DepositReceived vs Deposit"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/reverts"
            title="Revert strings"
            description="Messages from bytecode / source"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/markets"
            title="Active markets"
            description="HyperCore samples + on-chain EVM scan"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/mechanics"
            title="Mechanics"
            description="Contest lifecycle, deposit flow"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/txexamples"
            title="Real txs"
            description="Decoded calldata examples"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/storage"
            title="Storage"
            description="Slots and struct layout"
          />
          <Hip4SectionCardLink
            href="/hip4/docs/sources"
            title="Docs & code"
            description="JS/Python examples, file paths"
          />
        </div>
      </Hip4GlassPanel>

      <p className="text-center text-[12px] text-text-tertiary">
        Full narrative:{" "}
        <Link href="/hip4/docs/research" className="text-brand underline hover:text-gold">
          Research timeline
        </Link>
      </p>
    </Hip4ChapterShell>
  );
}
