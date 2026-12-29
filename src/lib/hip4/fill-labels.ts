/** How the fills tape names a coin. `sideName` is only set when the market is
 * provably binary (two parsed sides), so no Yes/No chip is made up. */
export interface Hip4FillLabel {
  name: string;
  sideName: string | null;
  isBinary: boolean;
}
