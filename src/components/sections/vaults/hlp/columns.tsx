"use client";

import type { HlpPart } from "@/services/vaults";
import { Address, RowBar, Signed, Tag, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { shareText, usdText } from "../shared/format";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { reasonText } from "../shared/labels";
import { HOLDS, partKind } from "./labels";

/** The colour of a part in the drawings, by what it holds. */
export const PART_INK = { earn: "blue", inner: "indigo", own: "violet" } as const;

export function partColumns({ max, report }: { max: number; report: boolean }): FoldColumn<HlpPart>[] {
  return [
    { id: "vault", header: "Vault", width: "minmax(130px,1.4fr)", cell: (row) => row.name },
    ...(report ? [] : [{
      id: "holds",
      header: "Holds",
      width: "minmax(104px,auto)",
      cell: (row: HlpPart) => {
        const kind = partKind(row);
        if (kind === null) return <NoData reason={reasonText("VAULTS_EARN_NO_DATA")} />;
        return <Tag>{HOLDS[kind]}</Tag>;
      },
    }]),
    { id: "value", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.valueUsd) },
    ...(report ? [] : [{ id: "bar", header: "", width: "minmax(60px,1fr)", desktopOnly: true, captureHide: true, cell: (row: HlpPart) => <RowBar value={row.valueUsd} max={max} ink={PART_INK[partKind(row) ?? "inner"]} /> }]),
    { id: "share", header: "Share of HLP", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.shareOfHlp)} reason="The value of HLP is not read" /> },
    { id: "gain30", header: "Gain, 30d", width: "auto", numeric: true, cell: (row) => <Signed value={row.gain30dUsd} reason={row.kind === "own" ? "Not read" : reasonText(row.gainReason, "This vault is not read")} /> },
    { id: "gainAll", header: "Gain since creation", width: "auto", numeric: true, cell: (row) => <Signed value={row.gainSinceCreationUsd} reason={reasonText(row.gainReason, "This vault is not read")} /> },
    ...(report ? [] : [{ id: "address", header: "Address", width: "minmax(140px,auto)", cell: (row: HlpPart) => <Address address={row.address} /> }]),
  ];
}
