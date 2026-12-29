"use client";

import { AlertsWorkbench } from "@/components/alerts/AlertsWorkbench";
import { PageHeader } from "@/components/common";

export default function AlertsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts"
        titleQualifier="Hyperliquid, straight to Telegram"
        description="Perp and spot prices, HIP-3 markets, funding extremes and sign changes, open interest surges, liquidation cascades, new listings and USDC reserve yield payments. Free, delivered within seconds."
      />
      <AlertsWorkbench />
    </div>
  );
}
