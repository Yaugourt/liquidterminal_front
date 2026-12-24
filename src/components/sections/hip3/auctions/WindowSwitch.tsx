import { PanelSegment } from "@/components/socle/PanelSegment";
import type { Hip3AuctionWindow } from "@/services/hip3";
import { AUCTION_WINDOWS } from "./labels";

const OPTIONS = AUCTION_WINDOWS.map(({ value, label }) => ({ value, label }));

/** The 30 days / 90 days / all time switch of the two panels that count registrations: one window for both. */
export function WindowSwitch({ value, onChange }: { value: Hip3AuctionWindow; onChange: (window: Hip3AuctionWindow) => void }) {
  return <PanelSegment label="Window" options={OPTIONS} value={value} onChange={onChange} />;
}
