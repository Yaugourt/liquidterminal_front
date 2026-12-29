"use client";

import { memo, useMemo } from "react";
import { ExportButton } from "@/components/export/ExportButton";
import {
  OverviewModule,
  ModuleTable,
  ModuleTableRow,
  ModuleAsset,
  DataStatus,
  SourceBadge,
  combinedSourceStatus,
} from "@/components/common";
import { useBuildersStatsAllTimeframes } from "@/services/indexer/builders/hooks/useBuildersStatsAllTimeframes";
import { useBuildersTop } from "@/services/indexer/builders/hooks/useBuildersTop";
import { BuilderAvatar, resolveBuilderLabel } from "@/components/market/builders";
import { compactUsd, formatNumber } from "@/lib/formatters/numberFormatting";
import { useNumberFormat } from "@/store/number-format.store";
import { currentHref } from "@/lib/moved-pages";

/**
 * BuildersModule — top 5 builders du Dashboard.
 *
 * Aligné sur `VaultsModule` / `ValidatorsModule` : `OverviewModule` +
 * `ModuleTable` + `ModuleAsset` — même avatar `rounded-md bg-brand/10`
 * 2-initiales, même espacement, même card-head.
 */
export const BuildersModule = memo(function BuildersModule() {
  const allTf = useBuildersStatsAllTimeframes();
  const stats = allTf.stats;
  const top = useBuildersTop({
    timeframe: "24h",
    sort: "builder_fees",
    // Six rows: the vaults card beside it has two-line rows.
    limit: 6,
  });
  const { data, isLoading, isRefreshing, error, refetch, dataUpdatedAt } = top;
  const { format } = useNumberFormat();

  const current = stats?.["24h"]?.current ?? null;

  const topBuilders = useMemo(
    () =>
      [...(data?.builders ?? [])]
        .sort((a, b) => (b.totalBuilderFees ?? 0) - (a.totalBuilderFees ?? 0))
        .slice(0, 6),
    [data?.builders]
  );

  const intFmt = (v: number | null | undefined) =>
    v != null ? formatNumber(v, format, { maximumFractionDigits: 0 }) : "—";

  return (
    <OverviewModule
      title="Top Builders"
      tag={`${compactUsd(current?.totalBuilderFees)} fees 24h`}
      viewAllLabel="All builders"
      href={currentHref("/market/builders")}
      actions={
        <>
          <SourceBadge source="hypedexer" status={combinedSourceStatus(allTf, top)} />
          <DataStatus
            variant="polled"
            updatedAt={dataUpdatedAt}
            isRefreshing={isRefreshing}
            onRefresh={refetch}
          />
          <ExportButton datasetId="builders" />
        </>
      }
    >
      <ModuleTable
        columns={[
          { header: "Builder" },
          { header: "Fees 24h" },
          { header: "Volume", className: "hidden sm:table-cell" },
          { header: "Users", className: "hidden sm:table-cell lg:hidden xl:table-cell" },
        ]}
      >
        {topBuilders.length === 0 && (
          <tr>
            <td colSpan={2} className="px-4 py-2.5 text-[12px] text-text-tertiary">
              {isLoading ? "…" : error ? "Builders unavailable right now" : "No builder fees over 24h"}
            </td>
            <td className="hidden sm:table-cell" />
            <td className="hidden sm:table-cell lg:hidden xl:table-cell" />
          </tr>
        )}
        {topBuilders.map((b) => {
          const { label: displayName, isAnonymous } = resolveBuilderLabel(
            b.builder,
            b.builderName
          );
          return (
            <ModuleTableRow
              key={b.builder}
              href={currentHref(`/market/builders/${encodeURIComponent(b.builder)}`)}
              cells={[
                <ModuleAsset
                  key="builder"
                  logo={
                    <BuilderAvatar
                      address={b.builder}
                      label={isAnonymous ? "—" : displayName}
                      size={24}
                      className="w-full h-full rounded-none"
                    />
                  }
                  name={displayName}
                />,
                <span key="fees" className="mono font-semibold text-gold">
                  {compactUsd(b.totalBuilderFees)}
                </span>,
                <span key="volume" className="mono text-text-primary">
                  {compactUsd(b.totalVolume)}
                </span>,
                <span key="users" className="mono text-text-secondary">
                  {intFmt(b.uniqueUsers)}
                </span>,
              ]}
            />
          );
        })}
      </ModuleTable>
    </OverviewModule>
  );
});
