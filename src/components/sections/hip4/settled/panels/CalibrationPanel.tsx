"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_CALIBRATION_REASON, type CalibrationData, type CalibrationRead } from "@/services/hip4/calibration";
import type { Block } from "@/services/perps";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { askedBand, bandText, calibrationData, cameTrueShare, firm, leftOut, percentText, questionsText } from "../calibration";
import { CalibrationPlot } from "./CalibrationPlot";

const EXPECTED = ["hypedexer"] as const;
const NOT_THERE: Block<CalibrationData> = { status: "unavailable", readAt: null, source: [], reasons: [], data: null };
const pick = (answer: CalibrationRead) => (answer.route ? answer.block : NOT_THERE);
/** The switch of the paid read is off, or there is no figure yet: nothing a retry would change. */
const EMPTY: Readonly<Record<string, string>> = {
  [HIP4_CALIBRATION_REASON.OFF]: "Not collected yet",
  [HIP4_CALIBRATION_REASON.WAITING]: "The first reading is not made yet",
  [HIP4_CALIBRATION_REASON.UNREADABLE]: "The source's answers could not be read",
};

/** Does 70% happen 70% of the time? The odds of each settled question one hour before its close against its result. */
export function CalibrationPanel({ read }: { read: ReadState<CalibrationRead> }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = calibrationData(read.data);
  const reason = read.data?.route ? read.data.block.reasons[0] : undefined;
  // Under the floor in all, no band can be firm.
  const tooFew = data !== null && data.questions < data.minPerPoint;
  const nothing = data === null ? (reason ? EMPTY[reason] : undefined) : tooFew ? `Too few settled questions yet: ${formatCount(data.questions)} of ${formatCount(data.minPerPoint)}` : undefined;
  const drawn = data !== null && !tooFew;
  const asked = drawn ? askedBand(data) : null;
  const share = asked ? cameTrueShare(asked) : null;
  const sure = drawn && asked !== null && firm(asked, data);

  return (
    <Panel
      id="hip4-settled-calibration"
      title="Does 70% happen 70% of the time?"
      capture={{ filename: "hip4-odds-against-results", claim: sure && share !== null ? `HIP-4 odds of ${bandText(asked)}, 1 h before the close, came true ${percentText(share)} of the time (n = ${formatCount(asked.questions)}).` : undefined }}
      figures={
        drawn &&
        asked && (
          // The image has no room for them beside the chart: its sentence gives the figure.
          <div data-capture-hide>
            <Figures>
              <Figure
                label={`Came true, odds ${bandText(asked)}`}
                value={sure && share !== null ? percentText(share) : "Too few"}
                word={!sure}
                sub={sure ? `${formatCount(asked.cameTrue)} of ${questionsText(asked.questions)}` : `${questionsText(asked.questions)}, ${formatCount(data.minPerPoint)} needed`}
              />
              <Figure label="Questions counted" size="sm" value={formatCount(data.questions)} sub="one per outcome" />
              <Figure label="Left out" size="sm" value={formatCount(leftOut(data))} sub="no odds to compare" />
            </Figures>
          </div>
        )
      }
      legend={
        drawn && (
          <Legend>
            <span className="flex items-center gap-1.5">
              <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-series-1" />
              One point: a band of odds, 10 points wide
            </span>
            <span className="flex items-center gap-1.5">
              <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border-2 border-series-1" />
              {`Under ${questionsText(data.minPerPoint)}: not firm`}
            </span>
            <span>Dashed: came true as often as the odds said</span>
            <span>n: questions in the band</span>
            <span data-capture-hide>Odds: the last trade from 2 h to 1 h before the closing time (UTC)</span>
            {data.pending > 0 && <span data-capture-hide>{`${formatCount(data.pending)} still to be read`}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={phone ? 270 : 280}
      {...state}
      status={nothing ? "empty" : state.status}
      emptyLabel={nothing}
    >
      {drawn ? <CalibrationPlot data={data} height={phone ? 270 : 280} /> : null}
    </Panel>
  );
}
