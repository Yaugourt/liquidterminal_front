"use client";

import { memo, useMemo } from "react";
import {
  OverviewModule,
  ModuleTable,
  ModuleTableRow,
  ModuleAsset,
  DataStatus,
} from "@/components/common";
import { useValidators } from "@/services/explorer/validator";
import { formatStakeValue } from "@/lib/formatters/numberFormatting";
import { useNumberFormat } from "@/store/number-format.store";
import { currentHref } from "@/lib/moved-pages";

/** Normalise une valeur en pourcentage : fraction (0-1) → ×100. */
const asPercent = (value: number): number => (value <= 1 ? value * 100 : value);

/** ValidatorsModule — résumé de /explorer/validator sur le Dashboard (table "Validators"). */
export const ValidatorsModule = memo(function ValidatorsModule() {
  const { validators, stats, isLoading, isRefreshing, error, refetch, dataUpdatedAt } = useValidators();
  const { format } = useNumberFormat();

  const topValidators = useMemo(
    () => [...validators].sort((a, b) => b.stake - a.stake).slice(0, 6),
    [validators]
  );

  return (
    <OverviewModule
      title="Validators"
      tag={dataUpdatedAt ? `${formatStakeValue(stats.totalHypeStaked, format)} HYPE staked` : undefined}
      viewAllLabel="All validators"
      href={currentHref("/explorer/validator")}
      actions={
        <DataStatus
          variant="polled"
          updatedAt={dataUpdatedAt}
          isRefreshing={isRefreshing}
          onRefresh={refetch}
        />
      }
    >
      <ModuleTable
        // Declared widths make the table `table-fixed` so the validator name
        // truncates; without them five dense columns push past every card.
        columns={[
          { header: "Validator" },
          { header: "Stake", width: 72 },
          { header: "APR", width: 52, className: "hidden sm:table-cell lg:hidden xl:table-cell" },
          { header: "Comm.", width: 58, className: "hidden sm:table-cell lg:hidden xl:table-cell" },
          { header: "Uptime", width: 64 },
        ]}
      >
        {topValidators.length === 0 && (
          <tr>
            <td colSpan={3} className="px-4 py-2.5 text-[12px] text-text-tertiary">
              {isLoading ? "…" : error ? "Validators unavailable right now" : "No validator"}
            </td>
            <td className="hidden sm:table-cell lg:hidden xl:table-cell" />
            <td className="hidden sm:table-cell lg:hidden xl:table-cell" />
          </tr>
        )}
        {topValidators.map((v) => (
          <ModuleTableRow
            key={v.validator}
            // A validator is a Hyperliquid account: its address page (with the
            // Staking tab) is its detail view. There is no /explorer/validator/[id].
            href={`/explorer/address/${v.validator}`}
            prefetch={false}
            cells={[
              <ModuleAsset
                key="validator"
                logo={v.name.slice(0, 2).toUpperCase()}
                name={v.name}
              />,
              <span key="stake" className="mono text-text-primary">
                {formatStakeValue(v.stake, format)}
              </span>,
              <span key="apr" className="mono text-text-secondary">
                {`${asPercent(v.apr).toFixed(1)}%`}
              </span>,
              <span key="comm" className="mono text-text-secondary">
                {`${asPercent(v.commission).toFixed(1)}%`}
              </span>,
              <span
                key="uptime"
                className={`mono font-semibold ${
                  v.isActive ? "text-success" : "text-danger"
                }`}
              >
                {`${asPercent(v.uptime).toFixed(1)}%`}
              </span>,
            ]}
          />
        ))}
      </ModuleTable>
    </OverviewModule>
  );
});
