"use client";

import { useMemo } from "react";
import type { Hip4ByCategory, Hip4Category, Hip4Overview } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { categoryText } from "../../shared/labels";
import { ListedTradedPanel } from "../../shared/ListedTradedPanel";
import { listedByCategory } from "../charts-model";
import type { Hip4Read } from "../read";

const pick = (answer: Hip4Overview) => answer.byCategory;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4ByCategory) => data.rows.length === 0;
const text = (id: string) => categoryText(id as Hip4Category);
const name = (id: string) => (
  <span tabIndex={0} className="focus-ring rounded-[2px]">
    {text(id)}
  </span>
);

/** Is the trading where the markets are? Each category's part of the open markets against its part of the contracts. */
export function ListedPanel({ read }: { read: Hip4Read }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = read.data?.byCategory.data?.rows ?? null;
  const model = useMemo(() => (rows && rows.length > 0 ? listedByCategory(rows) : null), [rows]);
  return <ListedTradedPanel id="hip4-listed" suffix="by category" noun="Category" model={model} state={state} text={text} name={name} />;
}
